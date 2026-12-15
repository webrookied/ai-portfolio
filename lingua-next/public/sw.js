/*
 * LINGUA · 语灵纪元 — service worker（V4 · 手写，不引 next-pwa 等依赖）
 *
 * ── 版本与缓存名 ─────────────────────────────────────────────
 * 注册时带查询串：/sw.js?b=<BUILD_ID>
 *   BUILD_ID 由 next.config.ts 注入（git short sha + 构建时间戳），页面侧通过
 *   process.env.NEXT_PUBLIC_APP_BUILD_ID 读到后拼进注册 URL。
 * 本文件用 self.location.href 的 ?b= 还原同一个值 → CACHE_NAME 随构建变化：
 *   · 新构建 = 新的脚本 URL = 浏览器装出新的 SW（进入 waiting）
 *   · activate 时删掉所有非当前 BUILD_ID 的 cache
 * 因此「发版后能不能拿到新版本」不依赖手工改版本号。
 *
 * ── 缓存矩阵（V4 §1.6.2）────────────────────────────────────
 *   /offline.html、/icons/*、/favicon.ico、/_next/static/*  …… cache-first ✅
 *   fonts.gstatic.com/*                                     …… cache-first ✅
 *   fonts.googleapis.com/css2                               …… stale-while-revalidate ✅
 *   导航 HTML（request.mode === "navigate"）                 …… network-first ❌ 缓存，失败落离线页
 *   /api/*（含 /api/auth/*、/api/daily/*）                   …… network-only ❌
 *   ?_rsc= 或带 RSC: 1 头的请求                              …… network-only ❌
 *   其它同源 GET                                             …… 透传，不缓存 ❌
 *
 * ── 绝不缓存清单 ─────────────────────────────────────────────
 *   1. 登录态：/api/auth/*、/login 的 HTML、任何带 Set-Cookie 的响应
 *   2. 用户数据：/api/daily/*、?_rsc= 负载、所有应用页 HTML
 *   3. 任何 Cache-Control: no-store / private 的响应
 *   4. Supabase 域（*.supabase.co）的任何请求
 * 判据：DevTools → Application → Cache Storage 里只允许出现白名单条目；
 * 断网后 /api/* 必须失败，不能命中缓存。
 */

const CACHE_PREFIX = "lingua-next-v4-";

const SW_VERSION = (() => {
  try {
    return new URL(self.location.href).searchParams.get("b") || "dev";
  } catch (error) {
    return "dev";
  }
})();

const CACHE_NAME = `${CACHE_PREFIX}${SW_VERSION}`;
const OFFLINE_URL = "/offline.html";

/** 安装时预缓存：全部是自包含静态资源，无个人数据 */
const PRECACHE_URLS = [
  OFFLINE_URL,
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
  "/favicon.ico",
];

const STATIC_PREFIXES = ["/_next/static/", "/icons/"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      // 逐个 add：单个资源 404 不应让整次安装失败
      await Promise.all(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => undefined),
        ),
      );
      // 首次安装（没有旧 SW 在控页）直接接管；已有旧版本时留在 waiting，
      // 等页面上的「有新版本」纸卡被点击后由 SKIP_WAITING 消息唤醒。
      if (self.registration.active === null) {
        await self.skipWaiting();
      }
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data && data.type === "SKIP_WAITING") {
    void self.skipWaiting();
  }
});

/** 只有「可安全长期缓存」的响应才进 Cache Storage（兜底 token 检查） */
function isCacheable(response) {
  if (!response || !response.ok) return false;
  // opaque 响应读不到头，无法确认没有 Set-Cookie / no-store → 一律不缓存
  if (response.type === "opaque") return false;
  if (response.headers.has("set-cookie")) return false;
  const cacheControl = (response.headers.get("cache-control") || "").toLowerCase();
  if (cacheControl.includes("no-store") || cacheControl.includes("private")) {
    return false;
  }
  return true;
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const hit = await cache.match(request);
  if (hit) return hit;

  const response = await fetch(request);
  if (isCacheable(response)) {
    await cache.put(request, response.clone());
  }
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(CACHE_NAME);
  const hit = await cache.match(request);

  const network = fetch(request)
    .then(async (response) => {
      if (isCacheable(response)) {
        await cache.put(request, response.clone());
      }
      return response;
    })
    .catch(() => null);

  if (hit) {
    // 有旧副本先返回，后台静默更新，不阻塞渲染
    void network;
    return hit;
  }

  const response = await network;
  if (response) return response;
  return new Response("", { status: 504, statusText: "offline" });
}

function plainOfflineResponse() {
  return new Response(
    '<!doctype html><html lang="zh-CN"><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      "<title>当前离线</title>" +
      '<body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#f3ead8;color:#2b2620;font-family:system-ui,sans-serif">' +
      "<p>当前离线，请恢复网络后重试。</p></body></html>",
    { status: 503, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

/**
 * 导航请求：只走网络，绝不写缓存（HTML 含会话与个人数据）。
 * 断网时落到自包含的 /offline.html —— 不含任何用户内容。
 */
async function networkOnlyWithOffline(request) {
  try {
    return await fetch(request);
  } catch (error) {
    const cache = await caches.open(CACHE_NAME);
    const offline = await cache.match(OFFLINE_URL);
    return offline || plainOfflineResponse();
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }

  // 跨域：只处理字体；Supabase 等其它域一律透传，绝不缓存
  if (url.origin !== self.location.origin) {
    if (url.hostname === "fonts.gstatic.com") {
      event.respondWith(cacheFirst(request));
      return;
    }
    if (url.hostname === "fonts.googleapis.com" && url.pathname.startsWith("/css2")) {
      event.respondWith(staleWhileRevalidate(request));
      return;
    }
    return;
  }

  // 会话与用户数据：network-only（不 respondWith 即不加缓存）
  if (url.pathname.startsWith("/api/")) return;

  // 导航 HTML 与 App Router 的 RSC 负载：含个人数据，只走网络
  const isRscRequest =
    url.searchParams.has("_rsc") || request.headers.get("RSC") === "1";
  if (request.mode === "navigate" || isRscRequest) {
    event.respondWith(networkOnlyWithOffline(request));
    return;
  }

  // 白名单静态资源：cache-first
  if (
    url.pathname === OFFLINE_URL ||
    url.pathname === "/favicon.ico" ||
    STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))
  ) {
    event.respondWith(cacheFirst(request));
    return;
  }

  // 其它同源 GET：保守透传，不缓存
});
