# lingua-next V1 代码质量审查报告（只读）

- 仓库：ai-portfolio / `lingua-next`
- 基线：分支 `feat/sunlit-journal-daily`，提交 `a20c81f`（父 `6639ffd`，基于 `4a51b58`）
- 范围：`lingua-next/src/app`、`lingua-next/src/app/api`、`lingua-next/src/server`、`lingua-next/src/components`、`lingua-next/src/lib`、`lingua-next/src/styles`、`lingua-next/db/schema.sql`、工程配置；`english-app` 不在范围
- 方式：静态阅读 + 本地构建验证；**未连接真实 Supabase**，涉及 RLS / RPC 的结论均为静态推导，已在条目中标注
- 本次未改动任何源码，未提交

## 0. 验证记录（可复现）

在 `/tmp` 下的基线副本执行，仓库本身保持干净：

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `npx tsc --noEmit` | 通过（0 error） |
| Lint | `npm run lint` | 通过（0 warning / 0 error） |
| 生产构建 | `npm run build` | 通过，8 条路由 + Proxy 正常产出 |
| CSS 产物 | 构建后 `static/chunks/*.css` | 2 个文件共 164.6 KB（gzip 33.5 KB） |
| 会话 cookie 默认值 | 读 `@supabase/ssr@0.12.7` 的 `DEFAULT_COOKIE_OPTIONS` | `path:'/'`、`sameSite:'lax'`、`httpOnly:false`、`maxAge:400d` |

已排除的误报（记录在案，避免后续重复排查）：
- `TimeZoneSync` 用 `encodeURIComponent` 写 cookie、服务端 `readTimezone` 不解码 —— 实测 Next 的 `RequestCookies` 会 `decodeURIComponent`，`Asia%2FShanghai` 能正确取回 `Asia/Shanghai`，**不是缺陷**。

## 1. 结论摘要

- 分层与边界总体成立：路由只做 HTTP 适配、规则集中在 `lingua-next/src/server`、组件不直接连库；服务端密钥未进浏览器包；RLS 策略与 `SECURITY INVOKER` 的用法方向正确；`record_attempt` 幂等设计是亮点。
- 主要风险集中在三处：**核心学习数据（对错）由客户端裁决并落库**、**单次交互的服务端往返过多**、**旧深色体系 CSS 全量打包且被新样式隐式依赖**。
- 另有交付层面的缺口：新环境没有词库种子、没有 `.env.example`（且被 `.gitignore` 的 `.env*` 排除）、README 仍是脚手架文案。

统计：**P0 × 1，P1 × 6，P2 × 18**（其中「疑似」3 条：P2-2、P2-8、P2-18 末条）。

---

## 2. P0（阻断发布）

### P0-1 答题对错由客户端决定，服务端原样落库
- 维度：安全 / 类型与错误处理（数据完整性）
- 位置：
  - `lingua-next/src/components/daily/DailyBoard.tsx:226` `const correct = option === question.answer;`
  - `lingua-next/src/server/daily-service.ts:37-42` 入参 schema 含 `correct: z.boolean()`
  - `lingua-next/src/server/daily-service.ts:210-217` 直接作为 `p_is_correct` 传给 RPC
  - `lingua-next/src/server/srs.ts:132-175` 把 `answer` 一并下发到浏览器
  - `lingua-next/db/schema.sql:396-398` `attempts.is_correct` 直接采信该值
- 问题：判题发生在浏览器（`option === question.answer`），服务端既不重算也不校验「该题是否属于今日任务」。任何已登录用户用一条 `POST /api/daily/answer {"wordId":1,"type":"choice","correct":true}` 就能把自己任意单词写成「答对」，`word_progress.status`、`last_result`、`next_review_at`、正确率、墨点全部随之失真。
- 影响：
  1. 掌握度与复习间隔是产品唯一的价值数据，现在可被任意伪造；
  2. 代码注释多处宣称「服务端自行判定、不采信客户端」（如 `lingua-next/src/server/daily-service.ts:263-266`），实际只在 `completed` 上成立，形成「注释即安全假设」的误导；
  3. 一旦上线积累数据，后续修正需要清洗 `attempts` 与 `word_progress` 历史，成本远高于现在改。
- 建议：判题移到服务端。两种落地方式（择一）：
  - 轻量：`record_attempt` 增加 `p_option text`，在函数内按 (word_id, 题型) 重算正确答案（`choice` 比对 `vocab.meaning`，`reverse`/`usage` 比对 `vocab.word`），`is_correct` 只由数据库写入；
  - 或：服务端保留当日题面，`submitAnswer` 先用 `wordId + type` 反查标准答案再落库，同时校验 `word_id ∈ 今日 daily_task.word_ids`。
  两种方式都能顺带堵住「给非今日单词刷进度」。
- 为何阻断：修复成本低（一个 RPC 参数 + 一次查表），但它是产品数据可信度的唯一支点；带着这个口子上线，之后每一次复习间隔、每一张结算卡的数字都不可信。

---

## 3. P1（重要，建议本版内修）

### P1-1 单次页面/答题的服务端往返被放大
- 维度：性能
- 位置：
  - `lingua-next/src/proxy.ts:52-54` 每个匹配请求都 `getUser()`
  - `lingua-next/src/server/supabase/client.ts:43-52` `requireUserId()` 再 `getUser()` 一次
  - `lingua-next/src/app/(app)/daily/page.tsx:23` 又调 `getCurrentUserId()`
  - `lingua-next/src/server/daily-service.ts:88-92`、`lingua-next/src/server/daily-service.ts:210-260`、`lingua-next/src/server/daily-service.ts:267-304`
- 问题：
  - 打开 `/daily`：proxy `getUser` + 页面 `getCurrentUserId`（`getUser`）+ `get_daily_task` + `vocab` + `attempts` + `count` = **6 次 Supabase 往返**（其中 2 次是同一个会话校验）。
  - 每答一题：`record_attempt` +（重复提交时）回读 `attempts` + `get_daily_task` + `fetchAnswered` + `mark_daily_completed` = **4~5 次串行往返**，且 `get_daily_task` 在答题路径上被再次调用，会走挑词逻辑。
- 影响：移动端弱网下每次点选要等 4~5 个 RTT；同一毫秒内多次点击还会放大。
- 建议：
  1. `record_attempt` 直接返回 `answered_count / required_count / completed`，删掉 `syncDailyCompletion` 的 3 次额外请求（同时解决 P2-6 的静默吞错）；
  2. 会话校验统一到 proxy（或在 service 层用一次 `getUser` 的返回值传参），页面/路由不再重复 `getUser`；
  3. `loadDaily` 的 `vocab` 与 `attempts` 已并行，可再合并 `count` 为 `daily_task` 的一次查询（`count` 与任务行同表）。

### P1-2 旧深色体系 CSS 全量打包，且新样式隐式依赖它
- 维度：性能 / 重复与耦合
- 位置：`lingua-next/src/app/globals.css:1-5`、`lingua-next/src/styles/{main,pages,social,lesson}.css`、`lingua-next/src/styles/journal.css:1-7`
- 问题：四个旧文件合计 1818 行 / 148 KB、约 1197 个选择器，但当前 TSX 里没有任何一个类名使用它们（类名全部是 `journal-*` / `paper-scene` / `app-root`）。构建产物每页仍加载 164.6 KB CSS（gzip 33.5 KB），其中约 3/4 是死样式。同时 `journal.css` **没有声明 `box-sizing`**，全靠 `lingua-next/src/styles/main.css:34-43` 的 `*{box-sizing:border-box}`、`html,body{height:100%}`、`button{border:0}`、`h1..p{margin:0}` 兜底 —— 直接删旧文件会静默破坏版式。
- 影响：首屏 CSS 体积、样式维护成本、以及「看起来可以删但不能删」的隐性耦合，后续接手者极易踩坑。
- 建议：先把被依赖的约 10 条基础规则搬到 `journal.css` 顶部（或新建 `base.css`），确认构建/视觉无变化后，再整体删除四个旧文件与 `globals.css` 的对应 `@import`。

### P1-3 会话 cookie 实际不是 HttpOnly / Secure，注释声明相反
- 维度：安全
- 位置：`lingua-next/src/app/api/auth/sign-in/route.ts:4`（注释「会话写在 HttpOnly cookie 里」）、`lingua-next/src/server/supabase/client.ts:20-36`、`lingua-next/src/proxy.ts:38-50`
- 问题：两处 `createServerClient` 都没有传 `cookieOptions`，实测 `@supabase/ssr@0.12.7` 的默认值是 `httpOnly:false`、`sameSite:'lax'`、**未设 `secure`**、`maxAge:400d`。也就是说刷新令牌可被任意同源脚本读取，且可能经明文 HTTP 传输。
- 影响：一旦出现 XSS（当前没有 `dangerouslySetInnerHTML`，但页面依赖第三方 Google Fonts 样式表，供应链面存在），攻击者可直接读走会话；注释与实现不一致会让后续评审误判防线。
- 建议：`createServerClient(..., { cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" } })`。本项目浏览器端不直接使用 Supabase，HttpOnly 不会破坏任何功能。

### P1-4 全新环境不可用：无词库种子、无 `.env.example`、README 未更新
- 维度：可维护性 / 交付
- 位置：`lingua-next/db/schema.sql:515-547`（只有从 `vocab_legacy` 搬运，没有静态种子）、`lingua-next/src/lib/env.ts:41`、`lingua-next/.gitignore:33-34`、`lingua-next/README.md:1-21`
- 问题：
  1. 纯新库执行 `schema.sql` 后 `vocab` 为空，`get_daily_task` 会写入空 `word_ids`，页面长期显示「今天没有排到卡片」，且当天任务已被缓存，补词后当天也不会刷新；
  2. `env.ts` 的报错让用户「复制 `.env.example`」，但仓库里没有该文件，且 `lingua-next/.gitignore` 的 `.env*` 会把将来新增的 `.env.example` 一起忽略；
  3. README 是 `create-next-app` 原文，甚至写着用 `next/font` 加载 Geist —— 与 `lingua-next/src/app/layout.tsx:20-44` 的实现相反，也没有 schema 执行、环境变量、词库导入步骤。
- 影响：任何人（含测试）拿到仓库都无法从零跑起来，只能依赖已经迁移过的库。
- 建议：补 `lingua-next/db/seed.sql`（或最小 8~10 词）、`.env.example` 并在 `lingua-next/.gitignore` 加 `!.env.example`、README 写清「建库 → 执行 schema → 种子 → 环境变量 → 启动」。

### P1-5 鉴权错误映射错误：常见用户错误被统一成 502「服务暂时不可用」
- 维度：错误处理
- 位置：`lingua-next/src/server/auth-service.ts:36-46`、`lingua-next/src/server/auth-service.ts:61-63`、`lingua-next/src/lib/errors.ts:40-45`
- 问题：`signIn` 只识别 `invalid_credentials`；「邮箱未验证」（`email_not_confirmed`）、「请求过于频繁」（`over_email_send_rate_limit`）都会落进 `DatabaseError` → 502 → 前端只显示「服务暂时不可用，请稍后重试」。`signUp` 更是把所有错误都包成 502，包括「邮箱已注册」。
- 影响：用户按提示重试只会继续失败，属于确定性误导；也会掩盖真实的 Supabase 配置故障（比如 SMTP 未配置）。
- 建议：按 `error.code` 建立映射表（`email_not_confirmed` → 400「请先完成邮箱验证」、`user_already_exists/email_exists` → 409「该邮箱已注册」、`over_*_rate_limit` → 429「请求过于频繁」），未知错误才落 502。

### P1-6 `DailyBoard` 职责过重，单词卡与接口错误判定重复
- 维度：重复与耦合 / 可维护性
- 位置：`lingua-next/src/components/daily/DailyBoard.tsx:156-620`（622 行）、单词卡重复 `lingua-next/src/components/daily/DailyBoard.tsx:436-457` 与 `lingua-next/src/components/daily/DailyBoard.tsx:466-487`、`isFailure` `lingua-next/src/components/daily/DailyBoard.tsx:32-43`
- 问题：一个文件同时承担头部、统计、进度、单词列表、答题卡、结算卡、分享、时区展示；复习词与新词卡片是两段逐字相同的 JSX（仅 chip 文案/样式不同）；`CompletionCard` 内联在同文件，Props 有 11 个。`ApiFailure`/`isFailure` 与 `lingua-next/src/components/auth/LoginForm.tsx:8-19` 里的同名实现重复且严格度不同（后者只看 `ok === false`）。
- 影响：改一处文案/样式要同步两处；结算逻辑与答题逻辑耦合，无法单独测试或复用。
- 建议：拆出 `WordCard`、`CompletionCard`、`QuizCard` 三个子组件；把 `isFailure`/`apiFetch` 收敛到 `lingua-next/src/lib/api-client.ts` 一份实现。

---

## 4. P2（一般，可排期）

### P2-1 `snapshot.completed` 是死字段，完成态有两套口径
- 维度：类型与错误处理
- 位置：`lingua-next/src/lib/daily.types.ts:35`、`lingua-next/src/components/daily/DailyBoard.tsx:191`
- 问题：服务端算了 `completed` 并回写数据库，但前端结算卡只看本地 `answeredCount >= total`，从不读 `snapshot.completed`。
- 影响：两套口径将来必然分叉（例如服务端已完成、前端因缺词少一题而永不结算）。
- 建议：要么用 `snapshot.completed` 驱动结算，要么删掉该字段并注明「完成态仅由客户端推导」。

### P2-2 `answers` 状态与 props 不同步（疑似）
- 维度：性能与可维护性（渲染与状态）
- 位置：`lingua-next/src/components/daily/DailyBoard.tsx:157-163`、`lingua-next/src/components/daily/DailyBoard.tsx:177-189`
- 问题：`useState` 初始化函数只在挂载时执行；`router.refresh()`（如 `TimeZoneSync`、跨天后再刷新）会带来新的 `snapshot`，但 `answers` 保留旧键。同时 `correctCount`/`points` 统计的是 `answers` 全量，而 `accuracy` 分母 `answeredCount` 只统计当前 `questions` —— 一旦出现旧键，正确率可能超过 100%，结算卡显示「答对 7 / 5 题」。
- 状态：疑似（需要「同一组件实例收到新 snapshot」才能触发；当前仅 `router.refresh()` 路径）。
- 建议：用 `key={snapshot.taskDate}` 强制重挂载，或在 `snapshot.taskDate/key` 变化时重置状态；`correctCount` 改为按当前 `questions` 过滤。

### P2-3 双击守卫依赖闭包，挡不住同帧连点
- 维度：类型与错误处理（边界）
- 位置：`lingua-next/src/components/daily/DailyBoard.tsx:220-228`
- 问题：守卫读的是本次渲染闭包里的 `answers`/`pendingKeys`，同一帧内的第二次点击看到的仍是旧值，会发出第二个请求。数据库幂等兜住了重复计分，但多了一次无谓往返，且两个响应可能竞争写 `failure`。
- 建议：用 `useRef<Set<string>>` 记录在途请求，或在 `submitAnswer` 入口同步置位。

### P2-4 类型断言绕过校验
- 维度：类型
- 位置：`lingua-next/src/server/daily-service.ts:73`、`lingua-next/src/server/daily-service.ts:283`、`lingua-next/src/components/daily/DailyBoard.tsx:253`
- 问题：`task as DailyTaskRow` 把 RPC 返回直接断言成完整行；`(payload as { data: SubmitAnswerResult }).data` 在只校验了 `ok !== false` 之后就取值，若响应体缺 `data` 会在 `result.correct` 处抛错，被 catch 显示成「网络异常」。
- 建议：用 zod 解析 RPC/接口响应（至少校验 `data` 存在与关键字段），去掉断言。

### P2-5 `NotFoundError` 分支不可达（死代码）
- 维度：类型与错误处理
- 位置：`lingua-next/src/server/daily-service.ts:58-71`
- 问题：`get_daily_task` 要么返回一行、要么抛异常；`.single()` 在 0 行时返回 `PGRST116` 错误而不是 `data === null`，因此该分支实际只会走「502」而不会走「404」。
- 建议：删除该分支，或显式处理 `PGRST116` 映射为 `NotFoundError`。

### P2-6 完成回写失败被静默吞掉
- 维度：错误处理
- 位置：`lingua-next/src/server/daily-service.ts:279-306`
- 问题：`syncDailyCompletion` 在 RPC 出错时直接 `return false`，既不上报也不记日志；`mark_daily_completed` 的返回值也被忽略，只以「无错误」判成功。
- 影响：`completed` 可能永远为 `false` 而无任何可观测信号。
- 建议：至少 `console.error` 记录；或按 P1-1 合并进 `record_attempt` 后由数据库返回值直接决定。

### P2-7 会话查询失败被当成「未登录」
- 维度：错误处理
- 位置：`lingua-next/src/server/auth-service.ts:80-86`、`lingua-next/src/app/(app)/daily/page.tsx:23-25`
- 问题：`getUser()` 在 Supabase 不可达时返回 `user: null` + `error`，代码忽略 `error`，页面据此 `redirect("/login")`。
- 影响：一次网络抖动会把已登录用户踢回登录页，而不是展示 `error.tsx` 的「重试」。
- 建议：区分 `error` 与「确实无用户」，前者抛出可重试错误。

### P2-8 落库日期由客户端时区决定（疑似）
- 维度：架构与分层 / 类型与错误处理
- 位置：`lingua-next/src/server/daily-service.ts:41`、`lingua-next/db/schema.sql:387-398`、`lingua-next/db/schema.sql:462-475`
- 问题：`record_attempt` / `mark_daily_completed` 都用入参 `p_tz` 现场计算 `local_today`，而「今天」的权威来源本该是已存在的 `daily_task.task_date`。正常流程前端回传 `snapshot.tz` 所以一致，但接口契约上允许缺省 `UTC` 或传任意时区：一旦不一致，`attempts.task_date` 会落到另一天，当天的 `fetchAnswered` 看不到这些记录，`completed` 永远无法置位，复习也会顺延一天。
- 状态：疑似（需要客户端传错/缺时区；与 P0-1 一并修可顺手消除）。
- 建议：函数内优先按 `user_id + local_today(p_tz)` 找到当天 `daily_task` 并用它的 `task_date` 写流水；找不到就报错，而不是另起一天。

### P2-9 `isFailure` / `ApiFailure` 双份实现且不一致
- 维度：重复
- 位置：`lingua-next/src/components/daily/DailyBoard.tsx:32-43` 与 `lingua-next/src/components/auth/LoginForm.tsx:8-19`
- 建议：抽到 `lingua-next/src/lib/api-client.ts`，统一校验 `ok === false && error.message`。

### P2-10 时区 cookie 名在两端各写一份
- 维度：重复 / 隐式耦合
- 位置：`lingua-next/src/components/TimeZoneSync.tsx:12`（`"lingua-tz"` 字面量）与 `lingua-next/src/lib/timezone.ts:6`（`TIMEZONE_COOKIE`）
- 问题：改一处漏另一处，表现为「时区永远校准不了」，且不会报错。
- 建议：客户端从 `@/lib/timezone` 导入常量（该文件带 `server-only`，需要把常量拆到无 `server-only` 的共享模块）。

### P2-11 题型枚举在 5 处重复
- 维度：重复
- 位置：`lingua-next/src/server/srs.ts:11`、`lingua-next/src/server/daily-service.ts:39`、`lingua-next/src/lib/database.types.ts:9`、`lingua-next/src/lib/daily.types.ts:62`、`lingua-next/db/schema.sql:175`
- 建议：TS 侧以 `QUESTION_TYPES` 为唯一来源派生 zod enum 与 label 表；SQL 侧的 check 约束在文件头注明与 TS 同步。

### P2-12 `PAD_WORDS` / `PAD_MEANINGS` 靠下标隐式配对
- 维度：重复与耦合
- 位置：`lingua-next/src/server/srs.ts:17-37`
- 问题：两个数组长度必须永远一致，否则兜底选项词义错配。
- 建议：改成 `[{word:'ignore', meaning:'忽视'}, ...]` 单一结构。

### P2-13 `src/server/srs.ts` 未加 `server-only`
- 维度：架构与分层
- 位置：`lingua-next/src/server/srs.ts:1`
- 问题：同目录其他模块都声明了 `server-only`，唯独出题/答案生成没有。它包含标准答案，一旦被客户端组件误引用，会连答案一起打进浏览器包且没有任何兜底报错。
- 建议：加 `import "server-only"`（若确实需要在客户端复用 `questionKey`，把纯函数拆到 `lingua-next/src/lib/quiz-key.ts`）。

### P2-14 `(app)` 布局不校验会话，守卫只靠页面
- 维度：架构与分层
- 位置：`lingua-next/src/app/(app)/layout.tsx:13-59`、`lingua-next/src/proxy.ts:14`
- 问题：`/profile`、`/guild`、`/lesson` 已写进 `PROTECTED_PREFIXES`，但路由组布局不做校验；本版只有一个页面，新增页面若忘记自检就会直接渲染外壳。
- 建议：在 `(app)/layout.tsx` 统一做一次 `getCurrentUserId()` 判断，页面不再各自复制。

### P2-15 缺少安全响应头；首屏依赖第三方字体
- 维度：安全 / 性能
- 位置：`lingua-next/next.config.ts:10-17`、`lingua-next/src/app/layout.tsx:31-44`
- 问题：没有 CSP、`X-Frame-Options`/`frame-ancestors`、`Referrer-Policy`；Google Fonts 以外部 `<link rel="stylesheet">` 同步阻塞首屏，并且与代码注释「离线可构建」的取向不一致（构建离线没问题，运行时不联网会掉字体）。
- 建议：在 `next.config` 的 `headers()` 补最小安全头；字体改为自托管（`lingua-next/public/fonts` + `@font-face`），或至少接受这一取舍并在注释里写清。

### P2-16 无测试、无 CI，且配置注释与事实不符
- 维度：可维护性
- 位置：`lingua-next/package.json:5-10`、`lingua-next/next.config.ts:7-8`
- 问题：`next.config.ts` 注释称 lint「已在 CI/构建脚本中与 build 串联」，但仓库没有 `.github`、`package.json` 也没有 `pretest`/`prebuild`。`build` 只做类型检查，不跑 lint。
- 建议：至少加 `"build": "eslint && next build"` 或 `prebuild`，并把注释改成事实；纯函数 `buildQuiz`/`questionKey` 很适合先补单测。

### P2-17 `lingua-next/public/` 残留脚手架资源
- 维度：可维护性（死代码）
- 位置：`lingua-next/public/file.svg`、`globe.svg`、`next.svg`、`vercel.svg`、`window.svg`
- 建议：删除。

### P2-18 边界细节若干（确认，低影响）
- `lingua-next/src/server/daily-service.ts:163-166` `fetchAnswered` 只按 `task_date` 过滤，未按 `word_ids` 收窄，会把当天无关流水一并读回（数据量小，但语义偏松）。
- `lingua-next/src/server/daily-service.ts:145-155` 词库缺行时只 `console.warn` 并丢词，导致 `questions.length < word_ids.length`，服务端的 `completed` 永远不可能置位（前端却已显示结算）。
- `lingua-next/src/server/daily-service.ts:301-306` `mark_daily_completed` 的布尔返回值被忽略。
- `lingua-next/src/lib/http.ts:10-19` 直接把 zod 默认英文报错拼进用户提示；`/api/daily/load` 缺 `tz` 时用户会看到 `tz: Invalid input: expected string, received null`。
- `lingua-next/db/schema.sql:62-73` 非法时区静默退回 `UTC`，没有告警；`readTimezone` 也不做任何格式校验，脏 cookie 会一直降级而不被发现。
- 认证接口没有 Origin/CSRF 校验，也没有本地限流（目前依赖 `SameSite=Lax` 与 Supabase 平台限额，**属疑似风险**，不构成确认漏洞）。

---

## 5. 总体评价

**做得好的部分（明确成立）**
- 分层清晰：`route.ts` 只做「解析 → 调用例 → 映射错误」，`lingua-next/src/server` 承担规则，`lingua-next/src/lib` 只有类型/错误/HTTP 适配，没有出现页面直连数据库的旁路；也没有循环依赖。
- 服务端密钥边界守住了：`.env` 只在 `lingua-next/src/lib/env.ts` 读取，未暴露 `NEXT_PUBLIC_*`，浏览器包内无 Supabase key。
- 数据层设计是本次迁移的最大亮点：`record_attempt` 用「唯一约束 + `on conflict do nothing` + `SELECT ... FOR UPDATE`」把幂等与并发丢更新一起解决，复习规则集中在一处，`review_count` 把「复习词边界」落库而不是靠前端猜。
- 工程基线扎实：`strict` + `noUncheckedIndexedAccess` + `noUnusedLocals`，ESLint 禁 `any`/非空断言/`dangerouslySetInnerHTML`/悬空 Promise，类型检查与 lint 在当前基线全部通过，`npm run build` 也通过。
- 错误对外统一收敛成 `{ ok, error: { code, message } }`，`db_error`/`internal` 不外泄数据库细节。

**主要短板**
1. 安全模型上「服务端判定」只做了一半：完成状态服务端说了算，**对错却完全听客户端的**，这是唯一需要阻断的问题。
2. 交互链路的往返数量没有收敛（每答一题 4~5 次 Supabase 调用、每次请求 2 次同样的会话校验），与「手机端随手翻一页」的产品形态不匹配。
3. 样式层是「新设计叠在旧设计上」：148 KB 死 CSS 仍在上线，同时新样式隐式依赖旧样式的基础重置，属于典型的「不敢删的历史债」。
4. 交付文档与初始化路径缺失（README 脚手架原文、无 `.env.example`、无种子词库），影响的不只是外部用户，还包括测试同学复现问题的成本。
5. 会话 cookie 的 `httpOnly/secure` 与注释不符，属于「注释声称有防线、实际没有」的隐患，修复成本极低。

---

## 6. 建议修复顺序

**第 1 批（发布前必须）**
1. P0-1 判题下沉到数据库/RPC，顺带校验 `word_id` 属于今日任务。
2. P1-3 显式设置会话 cookie 的 `httpOnly`/`secure`，并修正 `sign-in/route.ts` 注释。
3. P1-5 建立 Supabase 认证错误码映射（`email_not_confirmed` / `user_already_exists` / `over_*_rate_limit`）。

**第 2 批（本版内，性能与交付）**
4. P1-1 与 P2-6 合并处理：`record_attempt` 直接返回完成态，删掉 `syncDailyCompletion` 的 3 次往返；会话校验只做一次。
5. P1-4 补 `lingua-next/db/seed.sql`、`.env.example`（含 `lingua-next/.gitignore` 例外）、README 初始化步骤。
6. P2-7 `getCurrentUserId` 区分「无用户」与「查询失败」。

**第 3 批（技术债清理）**
7. P1-2 CSS：先搬迁约 10 条基础规则到 `journal.css`，验证后再删四个旧文件。
8. P1-6 + P2-9 + P2-10 + P2-11 拆分/收敛重复（`DailyBoard` 拆子组件、`api-client`、cookie 常量、题型单一来源）。
9. P2-2 状态与 props 对齐（`key={taskDate}` 或重置），P2-3 在途请求用 ref 守卫。

**第 4 批（可排期）**
10. 其余 P2：安全响应头与字体自托管、`server-only` 补齐、布局层统一鉴权、删除死代码/脚手架资源、补 `buildQuiz` 单测与 CI。

---

*说明：本报告基于 `a20c81f` 的静态代码与本地构建结果；RLS、RPC 并发、时区边界等数据库侧结论未在真实 Supabase 实例上验证，标注为推导。未改动任何源码。*
