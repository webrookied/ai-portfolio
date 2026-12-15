"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";

/**
 * 安装引导（V4 §1.7 / V4-P16 / V4-M9）。
 *
 * 规则：
 *   · 只在已登录页（今日页尾部）渲染，不弹模态、不遮挡答题；
 *   · Android/Chrome：捕获 beforeinstallprompt → 显示「把语灵装到桌面」纸卡，
 *     点「安装」调 prompt()；appinstalled 后永不再显示；
 *   · iOS Safari 且非 standalone：显示静态引导「分享 → 添加到主屏幕」；
 *   · 「以后再说」写 localStorage，冷却 7 天；
 *   · display-mode: standalone 下永不显示（已装好就不用再劝）。
 *
 * 平台判断只能运行时做（服务端没有 window），因此用外部 store +
 * useSyncExternalStore：服务端快照恒为 null，客户端首帧之后再纠正，
 * 既不闪一屏也不产生 hydration 不一致。
 */

const DISMISS_KEY = "lingua-install-dismissed-at";
const INSTALLED_KEY = "lingua-installed";
const COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

type Mode = "android" | "ios" | null;

function isStandalone(): boolean {
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  // iOS Safari 的旧式判断：navigator.standalone
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return standalone || iosStandalone;
}

function isIosSafari(): boolean {
  const ua = window.navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (window.navigator.platform === "MacIntel" && window.navigator.maxTouchPoints > 1);
  // CriOS / FxiOS / EdgiOS / OPiOS 都不是 Safari，引导文案不适用
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua);
  return isIos && isSafari;
}

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // 隐私模式下写不进去：只影响「不再提示」的记忆，不影响功能
  }
}

function inCooldown(): boolean {
  const raw = readStorage(DISMISS_KEY);
  if (raw === null) return false;
  const dismissedAt = Number(raw);
  if (!Number.isFinite(dismissedAt)) return false;
  return Date.now() - dismissedAt < COOLDOWN_MS;
}

let staticModeResolved = false;
let staticMode: Mode = null;

/** iOS 静态引导的形态：只在客户端算一次，服务端拿不到 */
function resolveStaticMode(): Mode {
  if (staticModeResolved) return staticMode;
  staticModeResolved = true;
  if (isStandalone()) return null;
  if (readStorage(INSTALLED_KEY) === "1") return null;
  if (inCooldown()) return null;
  staticMode = isIosSafari() ? "ios" : null;
  return staticMode;
}

function subscribeStatic(): () => void {
  // 形态一次性确定，不需要订阅外部变化
  return () => undefined;
}

function getServerMode(): Mode {
  return null;
}

export function InstallPrompt() {
  const baseMode = useSyncExternalStore(
    subscribeStatic,
    resolveStaticMode,
    getServerMode,
  );
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(
    null,
  );
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // 只有 Chromium 系会派发该事件，因此「事件出现」等价于「Android/Chrome 可装」
    const handleBeforeInstall = (event: Event): void => {
      event.preventDefault();
      setPromptEvent(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = (): void => {
      writeStorage(INSTALLED_KEY, "1");
      setPromptEvent(null);
      setHidden(true);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  const dismiss = useCallback((): void => {
    writeStorage(DISMISS_KEY, String(Date.now()));
    setHidden(true);
  }, []);

  const install = useCallback(async (): Promise<void> => {
    if (promptEvent === null) return;
    setBusy(true);
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch {
      // 用户取消或浏览器拒绝：不提示错误，只是本次不装
    } finally {
      setBusy(false);
      // 事件只能消费一次，无论结果如何都收起纸卡
      setPromptEvent(null);
      setHidden(true);
    }
  }, [promptEvent]);

  const handleInstallClick = useCallback((): void => {
    void install();
  }, [install]);

  const mode: Mode = hidden ? null : promptEvent !== null ? "android" : baseMode;
  if (mode === null) return null;

  return (
    <section className="journal-install" aria-labelledby="journal-install-title">
      <div className="journal-install__body">
        <b id="journal-install-title">把语灵装到桌面</b>
        {mode === "ios" ? (
          <p>在 Safari 里点底部「分享」，再选「添加到主屏幕」。</p>
        ) : (
          <p>装到桌面后点开就是今天的手账，断网时也不会白屏。</p>
        )}
      </div>
      <div className="journal-install__actions">
        {mode === "android" ? (
          <button
            type="button"
            className="journal-btn journal-btn--citrus journal-btn--sm"
            onClick={handleInstallClick}
            disabled={busy || promptEvent === null}
          >
            {busy ? "正在安装…" : "安装"}
          </button>
        ) : null}
        <button
          type="button"
          className="journal-btn journal-btn--ghost journal-btn--sm"
          onClick={dismiss}
        >
          以后再说
        </button>
      </div>
    </section>
  );
}

export default InstallPrompt;
