# V4「完整题型与 PWA」需求说明与验收清单

| 项 | 内容 |
| --- | --- |
| 产品 | LINGUA · 语灵纪元（`lingua-next`，Next 16 + React 19 + Supabase，手写 CSS） |
| 代码基线 | 分支 `feat/v3-growth-profile` @ `2fc0a38958a75cfa7c6e64f478cac41ed5e4edb7`（V3 验收 88/88 通过） |
| 版本 | V4.0.0（本轮只出需求与验收，不改代码） |
| 数据层依据 | `lingua-next/db/schema.sql`（唯一依据，本版原则上不改） |
| 状态 | **已定稿**：Q1 选方案 B（仅扩 `attempts.question_type`，3→4 值）、Q2 不做 `listen`（留 V4.1）；待开发排期 |

本版做两件事：**把「设计里已有、lingua-next 还没实现」的题型补齐到可交付范围**，以及**把已能用的 Web 应用变成可安装、可离线、发版可更新的 PWA**，并把移动端在 390px 宽度与安全区上收口。两者都不动 SRS 公式、不动鉴权、不动表结构（唯一例外是 Q1 已确认的枚举扩展）。

---

## 1. 需求说明

### 1.1 问题（现状缺口，均有代码证据）

**题型**

- `src/server/srs.ts:11` 只声明 `choice / reverse / usage` 三类，`buildQuiz()` 按 `index % 3` 轮转出题，每题固定 4 个选项。
- `src/components/daily/DailyBoard.tsx` 的作答区只有选项按钮（第 538–567 行），没有任何文本输入能力；判分写在第 226 行 `option === question.answer`。
- 旧版 `english-app` 的设计资料里有 9 类课堂 step：`choice / listen / build / match / speak / note / spell / dictation / read`（`assets/js/data.js:36-85` 的工厂函数 `C/LI/B/M/S/N/W/D/READ`），`manifest.json` 的描述也写着「记单词、练听力、做听写与阅读」。也就是说：**设计中 7 类题型（除 `choice` 与 `note`）从没在 lingua-next 实现**。
- 更直接的证据：旧版「今日任务」的题型标签表已经把 `spell: '拼写'`、`listen: '听音选词'` 写进去了（`assets/js/views.js:65` 的 `dailyTypeLabel`），但出题循环 `TYPE_CYCLE` 只有三类（`supa.js:183`）——**标签早就预留，题从来没出过**。其中「拼写」是最接近现有能力、也最不依赖外部资源的一类。
- 代价：现在一个词永远只被「再认」两次（看词选义、看义选词）加一次「例句填空」，从不要求**产出拼写**。词认识但写不出来的情况在现有闭环里测不出来。

**PWA**

- `lingua-next/public/` 只有 5 个占位 SVG 与 `favicon.ico`，没有 PNG 图标；整个仓库**没有 manifest、没有 service worker、没有注册代码**（`grep` 无命中）。
- 旧版 `english-app` 是可安装 PWA（`manifest.json` + `sw.js`，cache 名 `lingua-v5-20260812`，network-first 且**把 HTML 也写进缓存**）。新版不但丢了安装能力，也丢了离线兜底。
- 新版是「每次请求按会话取数」的 SSR 模型（各页 `export const dynamic = "force-dynamic"`，`src/proxy.ts` 做登录守卫），**HTML 天然带个人数据**，不能照抄旧版「缓存整个页面」的做法。这是本版 PWA 方案的核心约束。

**移动端**

- 底部导航已带 `env(safe-area-inset-bottom)`（`src/styles/journal.css:1903`），`.journal-view` 移动端留了 108px 下边距（第 1979 行），但**顶部没有任何安全区处理**；装成 standalone 后状态栏会盖住 `.journal-topbar`。
- 没有安装引导，没有离线提示：用户断网后点选项只会看到「提交失败」，不知道是网络问题还是数据问题。

### 1.2 场景（用户故事）

| 编号 | 用户故事 | 对应需求 |
| --- | --- | --- |
| US1 | 作为备考用户，我希望同一个词有时要我**写出拼写**，因为只做选择题时「认得但写不对」。 | 新增 `spell` 题型 |
| US2 | 作为手机用户，我希望把语灵**装到桌面**，点开就是今天的手账，而不是先开浏览器找网址。 | manifest + 图标 + 安装引导 |
| US3 | 作为通勤用户，我在地铁里打开应用，希望看到**明确的离线提示**，而不是白屏或「点了没反应」。 | 离线页 + 离线提示条 |
| US4 | 作为维护者，我发版后希望用户能**拿到新版本**，并且缓存里**不残留任何个人数据**。 | 更新策略 + 缓存白名单 |
| US5 | 作为产品，我希望「题库更全」不等于「每天题更多」。 | 题量不变式 |

### 1.3 范围

**做**

1. 新增 1 类题型：`spell`（看义拼写）。题型总数 3 → 4。
2. 题型身份与落库枚举解耦，保证历史流水与当天已答记录完全兼容（见 §1.5、V4-C1/C2）。
3. PWA：manifest、4 个图标、service worker（应用壳静态资源 + 离线页）、更新提示、离线提示、安装引导。
4. 390px 收口：横向溢出、安全区（上/下/左右）、点击区 ≥44px、辅助文字 ≥12px、输入框 16px。
5. 文档：题型与判分规则、缓存与更新策略、页面/交互结构、验收清单。

**不做（明确排除）**

| 项 | 原因 |
| --- | --- |
| `listen`（听音选义） | 无音频资产，只能依赖浏览器 `SpeechSynthesis`（旧版 `ui.js:278`）；设备/离线可用性不可保证，音频内容无法做确定性验收。Q2 已定：留 V4.1。 |
| `dictation`（听写句子） | 整句答案与「一个词一条 SRS」无法对应；且同样依赖 TTS。 |
| `build`（词块连句） | 需要词块切分数据，`vocab` 表没有；多 token 判分规则要新定一套。 |
| `match`（配对） | 一步覆盖 N 个词，破坏「一词一日一题一记录」不变式。 |
| `speak`（口语） | 需录音权限与评分服务，属于新依赖。 |
| `read`（阅读理解） | 需要篇章内容表，`vocab` 表没有。 |
| 离线答题 / 离线队列 | 会引入「本地暂存 + 补传」的完整新链路，且与 `record_attempt` 幂等语义交叉，风险大于收益。见 Q8。 |
| 推送通知、后台同步、File Handling | 与本版目标无关。 |
| 冒险 / 课堂 / 社区等旧页面迁移 | 不在本版。 |
| 改 SRS 公式、改 `record_attempt` 逻辑、改鉴权（`proxy.ts` / RLS） | 硬约束。 |
| 修改 `db/schema.sql` | 仅允许 Q1 已定的一处扩展：`attempts.question_type` 的 CHECK 与 `record_attempt` 白名单各加 `spell`（3→4 值）。不改列、不改索引、不改唯一约束、不改 SRS 分支；其它表结构改动一律不做。 |

### 1.4 题型清单与判分规则

#### 1.4.1 全量盘点（设计中 vs 已实现）

| 设计中的题型 | 出处 | lingua-next 现状 | V4 决策 |
| --- | --- | --- | --- |
| `choice` 看词选义 | `data.js:36` `C()` | 已实现（`srs.ts:132`） | 保留，判分不变 |
| `reverse` 看义选词 | 设计资料无独立工厂，V1 新增 | 已实现（`srs.ts:147`） | 保留，判分不变 |
| `usage` 例句填空 | 设计资料无独立工厂，V1 新增 | 已实现（`srs.ts:162`） | 保留，判分不变 |
| `spell` 拼写 | `data.js:78` `W()`；`lesson.js:165-179` 拼写页 | **未实现** | **本版新增** |
| `listen` 听音选义 | `data.js:50` `LI()`；`lesson.js:120-127` | 未实现 | 不做（Q2 已定：留 V4.1） |
| `dictation` 听写句子 | `data.js:81` `D()` | 未实现 | 不做 |
| `build` 词块连句 | `data.js:60` `B()` | 未实现 | 不做 |
| `match` 配对 | `data.js:69` `M()` | 未实现 | 不做 |
| `speak` 口语 | `data.js:72` `S()` | 未实现 | 不做 |
| `read` 阅读理解 | `data.js:85` | 未实现 | 不做 |
| `note` 讲解页 | `data.js:75` `N()` | 已有等价物：题目解析 `explain` | 不做（非题目） |

#### 1.4.2 四类题型的出题、作答、判分与落库

| 项 | `choice` 看词选义 | `reverse` 看义选词 | `usage` 例句填空 | `spell` 看义拼写（新增） |
| --- | --- | --- | --- | --- |
| 题面 | `{word} 的意思是？` | `"{meaning}" 对应的英文单词是？` | 例句中目标词替换为 `____`（整词边界匹配） | `"{meaning}" 的英文拼写是？` + 提示行 `{pos} · {n} 个字母` |
| 是否展示答案 | 否 | 否 | 否（只展示挖空句） | 否：**不得**展示 `word`、`example`、`ipa`；提示行只给词性与字母数 |
| 选项/输入 | 4 个中文释义选项（不足用兜底池补齐） | 4 个英文单词选项 | 4 个英文单词选项 | 单行文本框，`mode=text`，`maxLength = 字母数 + 10`，placeholder「输入英文单词」 |
| 辅助操作 | 无 | 无 | 无 | 「首字母提示」按钮：点击后展示首字母；每词限一次；**不影响判分与墨点** |
| 判分口径 | 选项文本 === `answer` | 选项文本 === `answer` | 选项文本 === `answer` | 归一化后全等，见 §1.4.3 |
| 反馈 | 正确项高亮 + 你的选择 + `explain` | 同左 | 同左 | 输入框标对/错 + 「正确写法：`{word}`」+ `explain`；输入框随即禁用 |
| 墨点 | 对 +10 / 错 +3（`DailyBoard.tsx:29-30`） | 同左 | 同左 | 同左 |
| 落库 `question_type` | `choice` | `reverse` | `usage` | `spell`（Q1 已定方案 B：枚举扩到 4 值，其余三类值不变） |
| SRS | 调 `record_attempt`，间隔由 DB 决定 | 同左 | 同左 | 同左，**不新增任何间隔规则** |
| 降级条件 | 无 | 无 | 例句不含整词时降级为 `choice`（`srs.ts:123-125`） | 无（`word` / `meaning` 都是 NOT NULL，永远出得出来） |

> `usage` 降级实测：`english-app/assets/data/seed.sql` 的 100 个词里，有 7 个词的例句用的是变形，匹配不到整词，会被降级成 `choice`：`attract / consist / contain / depend / emphasize / enable / establish`。这是**现有行为，V4 不改**，但验收必须用它验证降级仍然生效（V4-T4）。

#### 1.4.3 `spell` 判分口径（与旧版同源，不新增容错）

归一化函数逐字沿用旧版 `english-app/assets/js/lesson.js:260-266`：

```ts
// 小写化 → 弯引号转直引号 → 标点转空格 → 折叠空白 → 去首尾空白
value.toLowerCase()
  .replace(/[’‘]/g, "'")
  .replace(/[.,!?;:"“”…]/g, " ")
  .replace(/\s+/g, " ")
  .trim()
```

判分：`normalize(输入) === normalize(标准答案)`。

- 接受：大小写差异、首尾空格、连续空格、弯/直引号、句末标点。
- **不接受**：少/多一个字母、词形变化（`affect` ≠ `affected`）、编辑距离容错、同义拼写。
- 空输入：不提交、不判分，提示「先写出单词再检查」。
- 归一化必须**单点实现**（建议 `src/lib/spell.ts`），UI 与后续任何调用方共用，禁止在组件内再写一份。

#### 1.4.4 题量与轮转不变式

- 每日题数 = 当天 `daily_task.word_ids` 的长度（复习 ≤3 + 新词 ≤5，`REVIEW_LIMIT` / `FRESH_LIMIT` 不变），**一词一日一题，V4 不增加题量**。
- 轮转仍按位置：`QUESTION_TYPES[index % N]`，顺序固定为 `["choice", "reverse", "usage", "spell"]`（`spell` 追加在末尾，不改已有三类的相对次序）。N 由 3 变 4 后的实际分布：
  - 全新用户（0 复习 + 5 新，共 5 题）：`choice / reverse / usage / spell / choice` → 看词选义×2、其余各×1。
  - 有到期复习的老用户（3 复习 + 5 新，共 8 题）：四类各×2。
  - 命中 `usage` 降级的词（7/100）会在该位置变成 `choice`，即该项计数 +1、`usage` −1。
- 题型只与位置有关，与「复习词/新词」无关（沿用现状）。

### 1.5 题型身份与兼容规则（本版最容易踩的坑）

现状：题目身份 = `(wordId, type)`（`srs.ts:40`），落库去重键 = `(user_id, word_id, task_date, question_type)`（`schema.sql:180`）。题型是在**渲染时按位置现算**的，不落库。

因此把 `QUESTION_TYPES` 从 3 改成 4，会让**同一份当天任务在中途发版前后算出不同题型**：V3 下第 4 个词（index 3，`3 % 3 = 0`）是 `choice`，V4 下（`3 % 4 = 3`）变成 `spell`。后果是「已答过的词冒出一道新题，可以再答一次」，而 `record_attempt` 只按 `(word, date, type)` 去重，于是**同一天两次推进 SRS**，等于改了复习节奏。

**兼容规则（必须实现）**：

> 当日已有答题记录的词，出题时**锁定为库中已记录的题型**；只有当天没有任何记录的词，才按新的 `index % N` 轮转。

- 数据来源：`loadDaily()` 已经取了当天 `attempts`（`daily-service.ts:88-105` 的 `fetchAnswered`），无需新增查询、无需改表；只需把结果反解成 `wordId → type` 传给 `buildQuiz`。
- 该规则同时覆盖「同一天两台设备」「发版跨日切」「补答」三种情况。
- 跨天不受影响：新的一天 `attempts` 为空，按 4 类正常轮转。

### 1.6 PWA 方案

#### 1.6.1 manifest

用 Next 的元数据路由 `src/app/manifest.ts` 生成（不新建静态 JSON，避免与 `layout.tsx` 的 `metadata` / `viewport` 两处文案漂移）。

| 字段 | 值 | 说明 |
| --- | --- | --- |
| `name` | `LINGUA · 语灵纪元 — 日光手账` | 与 `layout.tsx:6` 一致 |
| `short_name` | `语灵纪元` | 桌面图标下显示 |
| `description` | 同 `layout.tsx:7-8` | |
| `start_url` | `/daily` | 已登录直达今日；未登录由 `proxy.ts` 跳 `/login` |
| `scope` | `/` | |
| `display` | `standalone` | 不显示浏览器地址栏 |
| `orientation` | `any` | 不锁竖屏：平板/桌面也要能用 |
| `background_color` | `#f3ead8` | 与纸面同色，避免启动白闪 |
| `theme_color` | `#f3ead8` | 必须与 `layout.tsx:12` 的 `themeColor` 一致 |
| `lang` | `zh-CN` | |
| `categories` | `["education"]` | |
| `icons` | 192 any / 512 any / 512 maskable | maskable 主体收进 80% 安全圆 |
| `prefer_related_applications` | `false` | |

图标（本版新增，`lingua-next` 目前无 PNG）：`icon-192.png`、`icon-512.png`、`icon-maskable-512.png`、`apple-touch-icon.png`（180×180）。视觉沿用现有纸面体系：纸底 `#f3ead8` + 墨色 `#2b2620` 的 `L` 字标或 Momo 简形 + `#e2702a` 点缀。**不复用旧版深底 `#0b1022` 图标**（见 Q6）。

#### 1.6.2 service worker 缓存矩阵

手写 `public/sw.js`（与项目「手写 CSS、不引重型依赖」的做法一致，不引 `next-pwa`）。

| 资源 | 策略 | 是否缓存 | 理由 |
| --- | --- | --- | --- |
| `/offline.html` | 安装时预缓存 | ✅ | 离线兜底页，自包含无依赖 |
| `/icons/*`、`/favicon.ico` | cache-first | ✅ | 纯静态，无个人数据 |
| `/_next/static/*` | cache-first，命中即返回 | ✅ | 文件名带构建 hash，天然可长期缓存 |
| `fonts.gstatic.com/*` | cache-first | ✅ | 字体文件，无个人数据 |
| `fonts.googleapis.com/css2` | stale-while-revalidate | ✅ | 字体样式表 |
| 导航请求（`request.mode === "navigate"`） | network-first，失败 → `/offline.html` | ❌ | **页面 HTML 含个人数据与登录态** |
| `/api/*`（含 `/api/auth/*`、`/api/daily/*`） | network-only | ❌ | 响应含 `timesSeen` / `nextReviewAt` / 会话 |
| `?_rsc=` 或带 `RSC: 1` 头的请求 | network-only | ❌ | App Router 的 RSC 负载同样是个人化 HTML |
| 任何带 `Set-Cookie` 的响应 | 不缓存 | ❌ | 会话凭证 |
| 其它同源 GET | 直接透传，不缓存 | ❌ | 保守默认 |

**绝不缓存清单（写进代码注释与验收项）**：

1. 登录态：`/api/auth/*`、`/login` 页面 HTML、任何 `Set-Cookie` 响应。
2. 用户数据：`/api/daily/*`、带 `_rsc=` 的负载、`(app)` 路由组下所有页面 HTML。
3. 任何 `Cache-Control: no-store` / `private` 的响应。
4. Supabase 域（`*.supabase.co`）的任何请求。

判据：DevTools → Application → Cache Storage 中只允许出现白名单条目；断网后 API 请求必须**失败**，不能命中缓存。

#### 1.6.3 更新策略与版本号

- 缓存名与版本号绑定构建：`CACHE_PREFIX = "lingua-next-v4-"`，`SW_VERSION = "<BUILD_ID>"`；`BUILD_ID` 由构建注入（建议 git short sha + 构建时间戳）。
- 注册：`navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" })`，并在每次启动时调用一次 `registration.update()`。
- 更新流程：新 SW 进入 `waiting` → 页面顶部出现「有新版本」纸卡（**非模态、不打断答题**）→ 用户点「更新」→ `postMessage({ type: "SKIP_WAITING" })` → 监听 `controllerchange`（加一次性标记防循环）→ `location.reload()`。
- 用户不点时：不自动刷新；下次冷启动继续提示。
- `activate`：删掉所有非当前 `SW_VERSION` 的 cache + `clients.claim()`。
- **答题进行中不自动 reload**（否则会丢未提交输入）。
- 不支持 SW 或注册失败：静默降级，`console.warn`，页面功能不受影响，也不渲染更新条。

#### 1.6.4 离线边界

- 离线可做：打开已安装的应用、看到离线页、看到「当前离线」提示。
- 离线**不可**答题：离线时提交按钮禁用并提示「离线状态不会提交」，恢复在线后自动解除。不做本地暂存与补传（Q8 建议确认）。
- 今日任务不做离线缓存：旧版曾把当天计划整份写进 `localStorage` 作为断网兜底（`views.js:58-95` 的 `cachePlan` / `readPlanCache`），**新版故意不沿用**——那份数据含个人词表，属于「用户数据」，不能落盘缓存。

#### 1.6.5 与现有请求链路的适配点

- `src/proxy.ts:78` 的 matcher 只排除了 `_next/static|_next/image|favicon.ico|*.svg|png|jpg|jpeg|gif|webp|ico|css|js`，**`manifest.webmanifest` 与 `offline.html` 会被鉴权代理拦截**（每次多一次 `auth.getUser()` 往返）。需求：把这两个路径加入排除。
- `/sw.js` 必须保证浏览器能检测到更新：响应头不得是长缓存（`immutable` / `max-age` 很大）。验收时检查。
- 全站已开 `viewportFit: "cover"`（`layout.tsx:15`），配合 1.7 的安全区改动即可。

### 1.7 移动端收口（390px / 安全区 / 提示）

| 项 | 要求 |
| --- | --- |
| 390 横向溢出 | 在 390×844 下，`/login`、`/daily`、`/review`、`/roadmap`、`/growth`、`/profile`、`/offline.html` 均满足 `document.documentElement.scrollWidth <= clientWidth`，无左右拖动 |
| 底部安全区 | 底部导航已有 `env(safe-area-inset-bottom)`；`.journal-view` 的下边距（`journal.css:1979` 的 108px）必须仍 ≥ 导航高度 + inset，最后一张卡不被遮 |
| 顶部安全区 | **新增**：`.journal-topbar` 与 `.journal-rail` 补齐 `env(safe-area-inset-top)`；standalone + 刘海屏下顶栏不被状态栏压住 |
| 左右安全区 | 横屏（`orientation: any`）时 `.journal-shell` 补 `safe-area-inset-left/right`，内容不被圆角裁切 |
| 点击区 | 导航 tab、选项按钮、主按钮、输入框、安装/更新/离线条的关闭按钮，均 ≥ 44×44 CSS px |
| 字号 | 辅助文字 ≥ 12px（沿用 V2-01 的口径）；新题型提示、安装条、离线条同样适用；输入框字号 ≥ 16px（防 iOS 聚焦缩放） |
| 软键盘 | `spell` 输入框聚焦时滚入可视区，提交按钮不被键盘遮挡；`inputMode="text"`、`autoCapitalize="off"`、`autoCorrect="off"`、`spellCheck={false}`、`enterKeyHint="done"` |
| 安装提示 | 仅 Android/Chrome：捕获 `beforeinstallprompt` → 在今日页**页面尾部**显示纸卡「把语灵装到桌面」（不弹模态、不遮挡答题）。点「安装」调 `prompt()`；`appinstalled` 后永不再显示；点「以后再说」写 `localStorage` 冷却 7 天；`display-mode: standalone` 下永不显示；仅在已登录页面显示 |
| iOS 引导 | iOS Safari 且非 standalone：显示静态引导「分享 → 添加到主屏幕」，同样可关闭 + 冷却 7 天 |
| 离线提示 | 监听 `online`/`offline`：离线时顶部细条「当前离线，答题无法提交」+ 答题按钮禁用；恢复后提示「已恢复」并解除禁用；断网期间已输入内容不清空 |

### 1.8 页面 / 交互结构

**新增**

| 文件 | 职责 |
| --- | --- |
| `src/app/manifest.ts` | Web App Manifest 元数据路由 |
| `public/sw.js` | service worker（缓存矩阵 + 更新握手） |
| `public/offline.html` | 自包含离线页：纸面风格、一句说明、「重试」按钮（`location.reload()`）、内联 CSS（不依赖 `_next` 资源） |
| `public/icons/icon-192.png`、`icon-512.png`、`icon-maskable-512.png`、`apple-touch-icon.png` | 图标 |
| `src/components/pwa/PwaRegistrar.tsx` | 注册 SW、监听更新/在线状态、渲染更新条与离线条 |
| `src/components/pwa/InstallPrompt.tsx` | 安装引导（Android 原生 prompt + iOS 静态引导 + 冷却） |
| `src/lib/spell.ts` | 拼写归一化与判分（单点实现，口径同旧版） |
| `src/components/daily/SpellAnswer.tsx` | 拼写题作答区（输入框 + 提示按钮 + 判分反馈 + IME/Enter 处理） |

**修改**

| 文件 | 改动 |
| --- | --- |
| `src/app/layout.tsx` | `metadata.appleWebApp`（`capable` / `statusBarStyle` / `title`）、`metadata.icons`（apple-touch-icon）、`formatDetection`；挂 `<PwaRegistrar />`。manifest 由 `app/manifest.ts` 自动注入 `<link rel="manifest">`，无需再手写 `metadata.manifest` |
| `src/app/(app)/layout.tsx` 或 `daily/page.tsx` | 挂 `<InstallPrompt />`（位置：今日页尾部） |
| `src/components/daily/DailyBoard.tsx` | 按 `question.type === "spell"` 渲染 `SpellAnswer`；选项区仅在 `options.length > 0` 时渲染；离线时禁用提交 |
| `src/server/srs.ts` | `QUESTION_TYPES` 增加 `spell`；`buildQuiz` 支持 `lockedTypes`（兼容规则）与拼写题字段 |
| `src/lib/daily.types.ts` | `QuizQuestion` 增加作答方式（`mode: "options" \| "text"`）与提示字段；`QUESTION_TYPE_LABEL` 增加「看义拼写」 |
| `src/lib/database.types.ts` | `QuestionType` 联合类型增加 `spell`，与库侧四值枚举保持一致 |
| `src/styles/journal.css` | 拼写输入样式、提示条/安装卡/离线条、顶部与左右安全区 |
| `src/proxy.ts` | matcher 排除 `manifest.webmanifest`、`offline.html` |
| `lingua-next/db/schema.sql` | 按 Q1 已定方案 B：`attempts.question_type` 的 CHECK 与 `record_attempt` 白名单各加 `spell`（3→4 值）；不改列、索引、唯一约束与 SRS 分支 |

**明确不改**：`record_attempt` 的间隔分支（`schema.sql:424-436`）、`get_daily_task` 挑词规则、RLS 策略、`proxy.ts` 鉴权逻辑、任何列/索引。

---

## 2. 可验收清单

**执行前置**

1. 代码基线 `2fc0a38`，本版改动合入后 `npm ci && npm run lint && npm run build` 全绿。
2. PWA 项**必须**用 `npm run build && npm run start`（生产模式）+ HTTPS 或 `localhost` 验收；`next dev` 下 SW 行为不代表生产，不作为判据。
3. 浏览器矩阵：Chrome（桌面 + Android 模拟）、Safari（iOS 模拟器或真机）；移动端视口固定 390×844，另测 390×664（矮屏）。
4. 「离线」用 DevTools → Network → Offline 模拟；「安全区」用 DevTools device 模拟或真机。
5. 账号准备：A 账号=全新用户（零进度）；B 账号=有历史答题记录（含答错流水）的老用户。

### A. 题型出题与判分

| 编号 | 验收操作 | 期望（可判定） |
| --- | --- | --- |
| V4-T1 | B 账号（有 3 个到期复习词）进入今日页共 8 题，统计题型标签；再用 A 账号（全新）验证 5 题的情形 | B：`看词选义×2 / 看义选词×2 / 例句填空×2 / 看义拼写×2`；A：`看词选义×2 / 其余各×1`。命中 `usage` 降级的词按 §1.4.4 折算（`看词选义` +1、`例句填空` −1） |
| V4-T2 | 逐题核对 `choice`：题面、4 个选项、选错后的反馈 | 题面为 `{word} 的意思是？`；恰好 4 个互不重复选项，含正确答案；选定后 4 个选项全部禁用，正确项标「正确答案」，所选错项标「你的选择」，并展示 `explain`；两次刷新后题面与选项顺序完全一致 |
| V4-T3 | 逐题核对 `reverse` | 题面为 `"{meaning}" 对应的英文单词是？`；4 个英文选项；反馈与锁定规则同 T2 |
| V4-T4 | 用 `attract / consist / contain / depend / emphasize / enable / establish` 中的词触发 `usage` | 例句含整词时题面把该词替换成 `____`，其余 4 选项为英文单词；上述 7 词若被排到 `usage` 位置，题目降级为 `看词选义`（标签变为「看词选义」，不出现残缺的挖空句） |
| V4-T5 | 查看一道 `spell` 题的可见内容 | 题面含中文释义与提示行（词性 + 字母数）；**不出现**英文单词本身、不出现例句、不出现 IPA；输入框 placeholder 为「输入英文单词」；无选项列表渲染（不出现空按钮区） |
| V4-T6 | `spell` 判分正常路径：输入与答案完全一致 | 判为正确，输入框进入成功态，展示 `explain`（词性 + 释义 + 例句）；输入框与提交按钮禁用 |
| V4-T7 | `spell` 判分归一化：分别输入 `Word`、` word `、`word.`、多个连续空格分隔、弯引号形式 | 全部判为正确（归一化规则命中） |
| V4-T8 | `spell` 判分反向：少一个字母、多一个字母、改成词形变化（如 `affected`） | 全部判为错误，提示「正确写法：`{word}`」 |
| V4-T9 | `spell` 空输入直接点「检查」/按 Enter | 不提交、不锁定、不产生答题记录；提示「先写出单词再检查」 |
| V4-T10 | `spell` 回车提交；中文输入法组字期间按 Enter | 直接 Enter 触发一次提交；IME 组字中的 Enter **不触发**提交（不出现「选字即扣分」） |
| V4-T11 | `spell` 重复提交：提交后再点/再按 Enter | 输入框与按钮已禁用，不可重复提交；网络层重放也只产生一条 attempt（`recorded=false`，`times_seen` 不重复累加） |
| V4-T12 | `spell` 提示按钮 | 点击后出现首字母；再次点击无效（每词一次）；提示前后判分结果与墨点数值不变 |
| V4-T13 | 墨点结算：`spell` 答对 1 题、答错 1 题 | 各自 +10 / +3；结算卡「墨点 / 正确率 / 答题数」与逐题反馈完全一致 |
| V4-T14 | 每词每日题数 | 当天 `word_ids` 长度 = 题目数；无任何词出现两道题（含刷新、重新进入、换设备登录后） |

### B. 兼容与回归

> Q1 已定方案 B；原方案 A（`spell` 复用 `reverse` 落库）已否决、不再执行，其原验收项已改为枚举迁移检查（V4-C4）。

| 编号 | 验收操作 | 期望（可判定） |
| --- | --- | --- |
| V4-C1 | B 账号当天上午用 V3 答了 3 题（`choice/reverse/usage` 各一），下午部署 V4 后回到今日页 | 这 3 道题的题型与答案状态**保持不变**（仍是已答、仍显示原题型标签），不可重答；其余未答词按 4 类轮转 |
| V4-C2 | 检查当天 `attempts` 行数与 `word_progress` | 每个词当天最多 1 条 attempt；`times_seen` 增量 = 当天首答次数，无同词重复推进 |
| V4-C3 | B 账号打开复习页 → 错词本，查看 V3 时期产生的历史错词，并混入一道 `spell` 答错 | 四类题型标签均有中文名（看词选义 / 看义选词 / 例句填空 / 看义拼写），不出现 `undefined`、不报错、不空白 |
| V4-C4 | 在测试库连续执行两次扩枚举脚本；再执行回滚脚本（CHECK 恢复三值并清掉 `spell` 流水） | 两次执行均无报错（幂等）；回滚后三值仍可用、写 `spell` 被拒；重跑扩枚举脚本可恢复四值 |
| V4-C5 | 答一道 `spell` 后查 `attempts.question_type`；再手工尝试写入非法值 | 值为 `spell`；历史三类值仍合法可写；`record_attempt` 对非法值仍抛 `22023`；CHECK 放行四类、拒绝其它 |
| V4-C6 | SRS 间隔回归（用四个词分别验证） | 答错 → 次日 00:00；首答对 → +2 天；连续两次答对 → `mastered` +3 天；`mastered` 再答对 → +30 天。**与 V3 完全一致，不因新增题型改变** |
| V4-C7 | 成长页：答题数、正确率、成长值、每日题数 | 仍按「题」计数；每日答题上限不变（≤8）；`spell` 与其它题型等权计入 |
| V4-C8 | 打开天数、`completed` 标记、结算卡出现时机 | 与 V3 一致：仅今日页计打开天数；所有词都答过至少一题才置 `completed` |
| V4-C9 | `npm run lint`、`npm run build` | 均无错误通过（类型错误必须让构建失败，见 `next.config.ts`） |

### C. 安装 / 离线 / 更新 / 安全

| 编号 | 验收操作 | 期望（可判定） |
| --- | --- | --- |
| V4-P1 | 访问 `/manifest.webmanifest`（登录态与未登录各一次） | 两次均返回 200 且未被重定向到 `/login`；字段齐全且与 §1.6.1 一致；`theme_color` 与页面 `<meta name="theme-color">` 同为 `#f3ead8`；无 JSON 解析错误 |
| V4-P2 | 逐个访问 4 个图标 | 均 200，且实际像素尺寸分别为 192×192、512×512、512×512、180×180；maskable 版主体在中心 80% 安全圆内 |
| V4-P3 | Chrome 桌面/Lighthouse「可安装」检查 | 无「缺 manifest / 缺图标 / start_url 不可达 / 无可注册 SW」类报错；地址栏出现安装图标 |
| V4-P4 | 点安装 → 从桌面图标启动 | 以 standalone 打开且落在 `/daily`（未登录则跳 `/login`）；不显示浏览器地址栏；启动背景为纸色，无白闪 |
| V4-P5 | 已安装状态下再次访问 | 安装引导**不出现**（`display-mode: standalone`） |
| V4-P6 | 未登录状态下点桌面图标，随后断网再启动 | 先落 `/login`；断网启动显示离线页，不白屏、不出现无限重定向 |
| V4-P7 | 已登录、断网后冷启动应用 | 显示 `/offline.html`：纸面风格、说明文案、「重试」按钮；点击重试在恢复网络后回到原页面 |
| V4-P8 | 断网时在今日页点答题提交 | 请求失败且**不命中缓存**；选项回到可再次操作；出现离线提示条；不显示「已记录/答对」 |
| V4-P9 | DevTools → Application → Cache Storage 全量检查 | 只存在白名单条目：`offline.html`、图标、`_next/static/*`、字体；**不存在**任何 `/api/*`、HTML 文档、`_rsc` 响应 |
| V4-P10 | 登录 → 退出登录 → 复查 Cache Storage | 仍只有白名单条目；退登后断网访问今日页只显示离线页，不显示任何他人/历史用户内容 |
| V4-P11 | 切换页面（客户端导航，产生 `_rsc` 请求）后断网，再点导航 | 导航**失败并落到离线页**，不显示上一次的 RSC 缓存数据 |
| V4-P12 | 发布第二个构建（`BUILD_ID` 变化）后打开应用 | 出现「有新版本」非模态提示；点「更新」后 `controllerchange` 触发一次刷新并加载新资源；`Cache Storage` 中旧版本 cache 被删除、只剩新版本 |
| V4-P13 | 更新提示出现后不点，继续答题 | 页面不自动刷新；已答状态与结算不丢失；下次冷启动仍提示 |
| V4-P14 | 答题中途（已答 3 题未答完）点更新 | 不出现静默自动刷新；如执行刷新，须先确认，且刷新后已答 3 题仍为已答 |
| V4-P15 | 检查 `/sw.js` 与 `/manifest.webmanifest` 响应头；关闭 SW 支持（浏览器禁用）后使用全站 | `sw.js` 无长缓存（非 `immutable`、`max-age` 不为大值）；禁用 SW 时页面功能完全正常、无报错弹窗、不渲染更新条 |
| V4-P16 | 今日页滚动到底部 | 安装引导与离线条**不遮挡**任何题目或选项；安装引导可关闭，关闭后 7 天内不再出现 |

### D. 390px 与安全区

| 编号 | 验收操作 | 期望（可判定） |
| --- | --- | --- |
| V4-M1 | 390×844 依次打开 `/login`、`/daily`、`/review`、`/roadmap`、`/growth`、`/profile`、`/offline.html` | 每页 `document.documentElement.scrollWidth <= clientWidth`，无横向滚动；长单词/长释义不撑破卡片 |
| V4-M2 | 390×664（矮屏）打开今日页并滚到底 | 最后一张卡与结算卡完整可见，不被底部导航遮挡 |
| V4-M3 | 模拟 `safe-area-inset-bottom = 34px` | 底部导航完整抬起；导航底部与屏幕底边之间为安全区分隔；导航项可点，不被 Home 指示条拦截 |
| V4-M4 | standalone + 刘海屏（`safe-area-inset-top = 47px`） | 顶栏内容（LINGUA 品牌、登出按钮）不被状态栏遮挡；顶栏背景延伸到状态栏下方 |
| V4-M5 | 横屏（`safe-area-inset-left/right = 47px`） | 左右内容不被圆角裁切，无横向溢出 |
| V4-M6 | 逐个量取可点元素（导航 tab、4 个选项、提交、安装/关闭、更新、重试） | 均 ≥ 44×44 CSS px；相邻点击区不重叠 |
| V4-M7 | 量取辅助文字字号（题型提示行、安装条、离线条、结算小字、路线页小字） | 均 ≥ 12px；`spell` 输入框字号 ≥ 16px |
| V4-M8 | iOS 上聚焦 `spell` 输入框 | 页面不发生自动放大（16px 生效）；输入框与提交按钮滚入可视区，未被软键盘遮挡 |
| V4-M9 | Android Chrome 首次登录后打开今日页 | 页面尾部出现安装纸卡；点「安装」弹出系统安装框；点「以后再说」后刷新页面 7 天内不再出现 |
| V4-M10 | 飞行模式开关切换 | 断网即出现顶部离线条且答题按钮禁用；恢复网络后提示「已恢复」并自动解除禁用；输入框已输入内容未被清空 |

### E. V1–V3 回归（不得回退）

| 编号 | 验收操作 | 期望 |
| --- | --- | --- |
| V4-R1 | 注册新账号 → 登录 → 登出 → 再登录 | 三步均成功；登出后访问 `/daily` 跳 `/login`；已登录访问 `/login` 跳 `/daily` |
| V4-R2 | 全新账号首次进入今日页；再用有到期复习的 B 账号进入 | A：任务恰好 5 个新词、0 个复习词，题目数 5；B：3 个复习词 + 5 个新词，题目数 8（复习词数量随时间推移可少于 3，但不得超过 3） |
| V4-R3 | UTC+8 用户在本地 00:00–08:00 进入 | 拿到的是**当天**任务（不是昨天）；时区 cookie 写入后页面自动刷新一次 |
| V4-R4 | 答完当天全部题目（5 或 8 题） | 出现结算卡：答对数、墨点数、正确率、打开天数、分享按钮；分享优先调系统分享，不支持时复制文案并提示 |
| V4-R5 | 复习页 | 到期清单按到期时间排序、逾期天数正确；错词本按「未掌握优先 → 错误次数降序 → 最近答错降序」排序；筛选与展开可用 |
| V4-R6 | 路线页 | 站点状态（已掌握/进行中/未开始）与进度数字正确；390 下辅助文字 ≥12px |
| V4-R7 | 成长页 | 等级、成长值、纸灵阶段、成就进度与阈值正确；只读，不因浏览计入打开天数 |
| V4-R8 | 我的页 | 邮箱、注册日期（本地日）、统计数字与成长页一致；时区重校准可用 |
| V4-R9 | 数据库不可用（错误配置）时打开任一应用页 | 显示错误边界页与「重试」；点重试会重新取数（不是只清错误） |
| V4-R10 | 访问不存在的路径 | 显示 404 页，可回到今日手账 |
| V4-R11 | 双击同一选项 / 网络重放同一请求 | 只计一次墨点与一次 `times_seen`；第二次返回 `recorded=false` 并回填首次结果 |

**通过标准**：共 60 条（A 组 14 / B 组 9 / C 组 16 / D 组 10 / E 组 11），需逐条通过；C 组与 D 组中任何一条失败即视为 PWA 部分未完成（不允许「基本能用」口径）。全部条目按 **Q1 已定方案 B**（题型 3→4、落库四值）与 **Q2 已定不做 `listen`** 的口径执行；原 A 方案（复用 `reverse` 落库）相关条目已删除。

---

## 3. 变更影响与排期参考

| 层 | 影响面 | 说明 |
| --- | --- | --- |
| 数据层 | 小（Q1 已定 B） | 只扩 `attempts.question_type` 的两个枚举位置（CHECK + `record_attempt` 白名单）；不改列/索引/唯一约束/RLS/SRS |
| 服务端 | 中 | `srs.ts` 出题与类型轮转 + 兼容锁定；其余服务不涉及 |
| 客户端 | 中 | 今日页新增输入型作答区；PWA 三件套（注册/安装/离线提示） |
| 样式 | 中 | 拼写输入 + 三类提示条 + 顶部/左右安全区 |
| 静态资源 | 新增 | 4 个图标、`sw.js`、`offline.html` |

---

## 4. 待确认问题

> 按阻塞程度排序。**Q1、Q2 已定**（见下，2026-12-15），不再阻塞开发；Q3–Q8 为不阻塞的确认项，按建议执行即可。

### Q1 【已定 · 2026-12-15】`attempts.question_type` 扩展为 4 个值 → **采用方案 B**

- 决定：**方案 B**。只扩 `attempts.question_type` 的枚举：现有三值 + `spell`（4 值）。**不改列、不改索引、不改唯一约束、不改 SRS 分支。**
- 落点两处（只有这两处）：`db/schema.sql:175` 的 CHECK 与 `schema.sql:387-390` 的 `record_attempt` 白名单。
- 执行方式：`drop constraint if exists attempts_question_type_check` → 重建为 4 值；同步更新 `schema.sql` 文本，保证「文件即真实结构」。需在 Supabase SQL Editor 执行一次，脚本必须幂等（重复执行不报错），并提供回滚脚本（恢复三值 + 清掉 `spell` 流水），对应验收 V4-C4。
- 兼容：历史三类记录全部继续合法，无需回填、无数据重写；`record_attempt` 对非法值仍抛 `22023`。
- ~~方案 A（`spell` 复用 `reverse` 落库）~~：**已否决，不再执行**。该方案会让错词本题型标签失真，并为将来题型维度统计留下回溯成本。
- 连带改动：`src/lib/database.types.ts` 的 `QuestionType` 联合类型同步加 `spell`；`QUESTION_TYPE_LABEL` 加「看义拼写」。

### Q2 【已定 · 2026-12-15】`listen`（听音选义）不纳入 V4 → **留到 V4.1**

- 决定：**V4 不做 `listen`**。V4 的题型范围为 4 类：`choice / reverse / usage / spell`。
- 理由：无音频资产，只能依赖浏览器 `SpeechSynthesis`（旧版 `ui.js:278`）；iOS 静音开关、无英文 voice 的设备、部分离线场景不可用，且音频内容无法做确定性验收。
- 剔除清单（6 类）：`listen / dictation / build / match / speak / read`，逐类理由见 §1.3 与 §1.4.1。
- V4.1 前置条件（留档，不在本版）：出题前探测 TTS 可用性、不可用时降级 `choice`，并补 4 条音频相关验收项；届时题型总数变 5。

### Q3 判分位置是否保持在客户端？

- 现状：`DailyBoard.tsx:226` 在浏览器算 `correct`，POST 给服务端，服务端直接采信（`daily-service.ts:207-216`）。拼写题扩大了可篡改面（用户可改请求体）。
- 建议：V4 不改（保持现有口径与风险等级），把它记为已知技术债。若你要求「拼写必须服务端判分」，则答案需要走服务端重建题目，属于架构调整，不在 V4 范围。

### Q4 `usage` 降级目标是否改为 `spell`？

- 现状：例句匹配不到整词时降级为 `choice`（7/100 词命中）。改为降级成 `spell` 更贴近「考产出」，但会改变现有题型分布与历史流水口径。
- 建议：V4 不动，避免污染回归基线。

### Q5 「答案不外泄」只能保证到 UI 层，是否接受？

- 现状：`QuizQuestion.answer` 随 SSR props 序列化下发到浏览器（既有设计）。因此 `spell` 题只能保证题面不展示答案，**无法保证源码层面拿不到**。
- 建议：接受现状；若不可接受，与 Q3 合并处理（服务端判分）。

### Q6 图标视觉方向

- `lingua-next` 目前只有 `favicon.ico`；旧版是深底 `#0b1022` 图标，与手账浅纸体系冲突。
- 建议：新做浅纸底（`#f3ead8`）+ 墨色 `L` 字标 + 柑橘色点缀的 4 个图标，旧版图标保留在 `english-app` 不动。
- 需要确认：是否由我方按此方向直接出图，还是等设计给源文件。

### Q7 更新提示是否允许「静默更新」？

- 建议：提示 + 用户点击后才 `skipWaiting`，避免答题中途刷新丢输入。
- 需要确认：是否接受「用户长期不点更新 → 长期停留在旧版本」这个代价。

### Q8 离线只做「能打开 + 有提示」，不做离线答题与补传，是否确认？

- 建议：确认不做。离线答题需要新增本地暂存、冲突合并、补传幂等三套机制，且与 `record_attempt` 的「首答为准」语义交叉，风险显著高于收益。
