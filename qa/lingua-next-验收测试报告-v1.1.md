# lingua-next 最小学习闭环 · 验收测试报告（清单 v1.1）

- 被测仓库：ai-portfolio（团队仓库），子目录 `lingua-next`
- 被测提交：`feat/sunlit-journal-daily` @ **2ff16d2dea5d3171ca621dec64607df83ca1daa4**，父提交 **4a51b58ecffd55452fde903ba87eb4c3d9a58ca8**（已用 `git rev-parse` 核对，bundle 从共享盘 fetch 成功）
- 结论：**不可交付**。P0 76 项：通过 61 / 失败 13 / 无法验证 2；P1 8 项：通过 6 / 失败 2
- 本次未修改任何产品代码，未提交、未推送；`git status` 为空

## 一、环境与执行说明（先读）

| 项 | 实际情况 |
| --- | --- |
| Node / npm | v22.23.4 / 10.9.9（满足 Node 20.9+）；`npm ci` 成功，仅有 eslint 相关 peer 依赖 warn（A1 判据已声明不计） |
| 构建 | `npm run lint` 退出码 0、无输出告警；`npm run build` 退出码 0，路由 `/`、`/login`、`/daily`、`/_not-found` + 5 个 `/api/*` |
| 服务 | `npm run dev`(3000) 与 `npm run build && npm start`(3100) 均启动成功 |
| Supabase | **环境无真实 Supabase 凭据/数据库**（无 SUPABASE_URL / KEY，无 psql/docker）。为取得可复现证据，本次搭了一个**本地 mock Supabase**（GoTrue 端点 + PostgREST 子集，`get_daily_task` / `record_attempt` / `mark_daily_completed` 语义按 `db/schema.sql` 逐行转写，支持注入当前时间以验证跨天/时区）。**所有运行时结论均在 mock 后端上取得，未在真实库上执行**，涉库条目在后文标注「需真库复核」 |
| 浏览器 | Google Chrome 157（Playwright-core 1.66，headless）；视口 390×844 DPR3（含触摸）与 1440×900；时区 Asia/Shanghai；基准 mock 时间 2026-12-15 10:30 (+08:00) |
| dev / prod 双通道 | 功能类条目在**生产构建**（`npm start`，3100）上逐条执行；另在 `npm run dev`（`http://localhost:3000`）做冒烟复核：登录 → 今日页 5 题 → 答题 1 题，进度 `1 / 5`、判定「答错了」、任务日期 `2026.12.15`、打开天数 1，与生产一致。注意：用 `http://127.0.0.1:3000` 访问 dev 时会被 Next 16 的跨源 dev 资源保护拦截（服务端日志 `Blocked cross-origin request to Next.js dev resource /_next/hmr`），页面不水合、表单退化为原生 GET 提交；需用 `localhost` 访问或在 `next.config.ts` 增加 `allowedDevOrigins`（**配置/访问方式问题，非本次代码缺陷**） |
| 未验证项 | iOS 真机（刘海安全区、软键盘、系统分享面板）、真实 Supabase（Auth 错误码、RLS、SQL 函数执行计划）——见第六节 |

截图目录：`qa/shots/`（20 张）。说明：`fullPage` 截图会把固定顶栏/侧栏渲染在滚动中间位置，属截图工具行为，不是布局缺陷。

## 二、逐条结论

### A. 工程基线

| ID | 结论 | 证据 |
| --- | --- | --- |
| A1 | **PASS** | `npm run lint` → 无任何 error/warning 输出，退出码 0 |
| A2 | **PASS** | `next build` 退出码 0；`✓ Compiled successfully`、`Finished TypeScript` 无报错；路由表：`○ /`、`ƒ /daily`、`○ /login`、`○ /_not-found`、`ƒ /api/auth/sign-in|sign-out|sign-up`、`ƒ /api/daily/answer|load`（共 5 个 /api） |
| A3 | **PASS** | `git diff 4a51b58..2ff16d2 -- lingua-next/db` 为空；`git diff --name-status` 中 `.sql` 命中数 0——无新增迁移/建表/种子 SQL |
| A4 | **PASS** | `package.json`、`package-lock.json` 在该区间零改动（改动文件仅 13 个 .tsx/.ts/.css）；`grep tailwind/antd/mui/radix/shadcn` 命中 0；字体仍为 `layout.tsx` 内 Google Fonts `<link>`（2 处引用：preconnect + css2），未使用 `next/font`，构建期间不访问外网 |
| A5 | **PASS** | `find src/app -type f`：仅 `/login`、`/daily`、`/`（重定向 /daily）、`not-found.tsx` 与 5 个既有 `api/*` 路由；无冒险/课堂/复习/成长页面 |
| A6 | **PASS** | `lingua-next/.gitignore` 覆盖 `/node_modules`、`/.next/`、`.env*`；`git status --short` 为空；`git ls-files | grep -E '\.env\.local|node_modules/|\.next/'` 无命中 |

### B. 登录页

| ID | 结论 | 证据 |
| --- | --- | --- |
| B1 | **PASS** | 未登录访问 `/daily`：最终 URL `/login`，`/daily` 响应码 **307**（服务端重定向，未输出 HTML）；登录卡元素 1 个、今日页元素 0 个，无内容闪现（`shots/b1-redirect-login.png`） |
| B2 | **PASS** | `/` → `/daily`(307) → `/login`(200)，最终停在 `/login` |
| B3 | **PASS** | 真实表单提交 a@test.local：进入 `/daily`，单词卡 5 张、进度 `0 / 5`；刷新后仍在 `/daily`、卡数一致（`shots/b3-daily-after-login.png`） |
| B4 | **FAIL** | 错误密码：接口 `HTTP 502` `{"code":"db_error","message":"服务暂时不可用，请稍后重试"}`；页面显示「服务暂时不可用，请稍后重试」而**不是**「邮箱或密码不正确」；邮箱保留 ✓、按钮恢复可点 ✓（`shots/b4-wrong-password.png`）。根因：`auth-service.ts:47` 抛 `DatabaseError("邮箱或密码不正确")`，`errors.ts:34-38` 对 `db_error` 统一改写成通用文案并映射 502 |
| B5 | **PASS** | 标签为「密码（至少 8 位）」；空邮箱 `checkValidity()=false`（"请填写此字段。"）、7 位密码 `false`（"请将该文本增加为 8 个字符或更多…"）；拦截期间发往 `/api/auth/*` 的请求数 **0** |
| B6 | **PASS** | 开启邮箱确认：接口 `{"userId":"f44d…","needsEmailConfirm":true}`，页面提示「注册成功，请先到邮箱完成确认，再回来登录。」并切回「登录」；关闭确认：注册后直接到 `/daily` |
| B7 | **PASS** | 已登录访问 `/login` → 重定向 `/daily` |
| B8 | **PASS** | 点「退出登录」→ `/login`；再次访问 `/daily` → `/login` |
| B9 | **PASS** | `context.setOffline(true)` 后提交：提示「网络异常，请稍后重试」，按钮 `disabled=false`，页面文本长度 284（未白屏）（`shots/b9-offline-login.png`） |
| B10 | **PASS** | 390×844 DPR3：`documentElement.scrollWidth=390`、`body.scrollWidth=390`，`grid-template-columns` 单列（390px）；卡片左右留白 20.4/20.4px；输入框右边界 347.2、按钮右边界 348.2（宽 304.3、高 46.1）均未裁切（`shots/b10-login-390.png`） |
| B11 | **PASS** | 1440×900：hero 756×900 + 表单区 684×900 两列完整，表单卡 423×457 居中于右列（x=887），品牌标题「LINGUA 语灵纪元」、主标题「把今天学的词，写进手账里。」、Momo 121×103 齐全，无空白列（`shots/b11-login-1440.png`） |
| B12 | **FAIL** | 暖纸底 ✓（`body background: rgb(243,234,216)` = #F3EAD8，接近 #F7F1E3）、无暗色星空/极光 ✓（大面积深色块 0）、墨线输入框 ✓（`1px solid rgba(43,38,32,0.22)` + 墨色描边卡片）、主按钮高 46.5px ≥44 ✓；但**主按钮为墨色**（`background: rgb(43,38,32)`，文字纸色），并非清单要求的「柑橘橙主按钮」（`shots/b4-wrong-password.png` 可见墨色 CTA；柑橘橙仅用于 chip 与结算卡分享按钮） |

### C. 今日页与答题

| ID | 结论 | 证据 |
| --- | --- | --- |
| C1 | **PASS** | 首帧文本含「正在校准本地时间…」（cookie 无 `lingua-tz` 时不建任务）；写入 `lingua-tz=Asia%2FShanghai` 后自动刷新出任务；任务印记 `2026.12.15`、时区 `Asia/Shanghai`；mock 库中该用户 `daily_task` **仅 1 行**且 `task_date=2026-12-15`（无 UTC 错日期行）（`shots/c1-daily-first-load.png`） |
| C2 | **PASS** | 账户 B：`words=8`（复习 3 / 新词 5），`word_ids=[6,7,8,1,2,3,4,5]`；页面「复习」标签 3 张、「新词」标签 5 张，与 `review_count=3` 边界一致；全新账号复习标签 0 张、新词 5 张，复习区显示「今天没有到期的复习词，从新词开始。」 |
| C3 | **PASS** | 390px 下 5 张卡：字段与数据逐项一致（`ipa/pos/example` 有值才渲染，`prevent` 无 ipa、`ignore` 无例句均未渲染）；长词 `misunderstanding`、长释义 `meticulous`（「一丝不苟的，极为注重细节的，小心翼翼的」）均 `scrollWidth-clientWidth=0`、右边界 375<390（`shots/c3-cards-390.png`） |
| C4 | **PASS** | 每词 1 题（5 题 / 5 词）；题型轮转 `["choice","reverse","choice","choice","reverse"]`——第 3 词 `ignore`（example=null）由 usage 降级为 choice；每题 4 个选项且都含正确答案（异常项 0）；页面标签 `["看词选义","看义选词","看词选义","看词选义","看义选词"]` |
| C5 | **FAIL** | 点击后 4 个选项全部 `disabled=true` ✓，类名 `["is-dim","is-correct","is-dim","is-dim"]` ✓（叶绿高亮/其余变暗），解析、墨点均显示 ✓；但判定文案为「**答错了**」，清单要求「答对了 / **这次没对**」；且正误在选项层面只有颜色+填充差异（无符号/图标），文字行是唯一非颜色线索（`shots/c5-answer-feedback.png`） |
| C6 | **PASS** | 逐题进度 `["1 / 5","2 / 5","3 / 5","4 / 5","5 / 5"]`；前 4 步结算卡数量 `[0,0,0,0]`，第 5 步 `1`（`shots/c6-complete.png`） |
| C7 | **PASS** | 双击同一选项 + 连点另一选项：`POST /api/daily/answer` 仅 **1** 次，mock 中 attempts 仅 1 行（请求体 `{"wordId":1,"type":"choice","correct":false,"tz":"Asia/Shanghai"}`） |
| C8 | **PASS** | 先由接口提交 Q1（`wordId=1,type=choice`，HTTP 200 `recorded=true`），再在页面点同一题：**无新请求**（复用了首答结果），页面回填「答对了」并锁定全部选项，进度 `1 / 5`；`attempts=1`、`times_seen=1`（未重复累加）。注：以页面内 `fetch` 代替 curl，等价于外部提交 |
| C9 | **PASS** | 答 2 题后刷新：进度前后均 `2 / 5`，解析块 2 个且前两题锁定，解析文本保留；`daily_task` 行数 1→1（未重复生成） |
| C10 | **PASS** | 断网提交：提示「网络异常，本次答题未记录，请重试」，进度仍 `0 / 5`，选项未锁可重试；恢复网络重试成功、进度 `1 / 5`，mock attempts=1（未虚增） |
| C11 | **PASS** | 空任务账号：HTTP 200，空态「今天的清单是空的，明天再来翻一页。」+「今天没有题目。」，Momo「今天没有排到卡片，明天再来翻一页。」，无结算卡、无分享按钮（`shots/c11-empty.png`） |
| C12 | **PASS** | 未登录 `POST /api/daily/answer` 与 `GET /api/daily/load` 均 `HTTP 401`，body `{"ok":false,"error":{"code":"unauthorized","message":"请先登录"}}` |
| C13 | **PASS** | 背景 rgb(243,234,216)；标题 `Fraunces, "Noto Serif SC", …serif`；正文 `Manrope, …`；数字与日期 `"DM Mono", …monospace`；单词卡「胶带」伪元素 `rgba(255,224,124,0.58)` + 偏移阴影；荧光笔 `.journal-hl::after` 为 `rgba(255,225,77,0.95)` 斜向渐变；印章 `2px solid rgb(184,69,47)`；无星空/极光层 |
| C14 | **PASS** | 任务日期印记 `2026.12.15` 与本地日期一致；含进度与「累计打开 N 天」（顶部 chip）；390px 下 `scrollWidth=390`、顶栏 390×55，品牌区 right=203、退出按钮 x=299 宽 75（不重叠、不挤压、不出界）（`shots/c14-topbar-390.png`） |
| C15 | **FAIL** | 令 `get_daily_task` 返回 500（等价「错误密钥/库不可用」）：页面为 Next 默认错误页 `"This page couldn't load — A server error occurred. Reload to try again. Reload"`，**无「今日任务没取到」、无「重试」**（`shots/c15-db-error.png`）。根因：`(app)` 路由组无 `error.tsx`，`daily/page.tsx` 未捕获 `DatabaseError` |

### D. 结算与分享

| ID | 结论 | 证据 |
| --- | --- | --- |
| D1 | **FAIL** | 结算卡文档坐标 `top=558px`，练习区 `top=1584px` → 结算卡在练习区**之前（上方）**；DOM 顺序 `["journal-complete","journal-block","journal-block"]`（`DailyBoard.tsx:391-407` 在 `.journal-block` 前渲染）。答完最后一题自动 `scrollIntoView` 把视口拉到 1460（视口 900），即把刚答完的解析滚出视野（`shots/d1-settlement.png`） |
| D2 | **FAIL** | 印章文案「**今日结清**」（清单要求「今日完成」）；「答对 2 / 5 题 · 复习 0 · 新词 5」✓；统计块 `+29 墨点 / 40% 正确率 / 1 打开天数` ✓；Momo 台词 ✓；分享按钮 ✓；落款「结清于 2026-12-15 · Asia/Shanghai」；无独立「明日提示」区块（仅 Momo 台词提到「明天」） |
| D3 | **PASS** | 界面答对 2、总数 5；mock 当日 attempts 5 条、正确 2 条 → 正确率 40%，与结算卡「40%」一致；口径 = 答对数 / 题目数 |
| D4 | **PASS** | 完成后刷新：数据行完全一致、进度 `5 / 5`、全部选项锁定、解析 5 个；attempts 5→5、`daily_task` 1 行；不要求重答 |
| D5 | **PASS** | 只答 1 题：结算卡 0 个、页面分享按钮 0 个、`.journal-share` 容器 0 个 |
| D6 | **PASS** | 分享按钮仅出现在结算卡：今日页（未完成）0、登录页 0、404 页 0；代码层 `.journal-share` 只在 `CompletionCard` 内 |
| D7 | **FAIL** | 支持 `navigator.share`：调用 1 次、payload 正常 ✓；用户取消（AbortError）：不提示、不复制 ✓；不支持 share：剪贴板写入 1 次 ✓ 但按钮变为「**已复制战绩**」、提示「**已复制到剪贴板，去粘贴给朋友吧。**」，清单要求「已复制分享文案」；复制失败：提示「**当前环境不支持分享，请手动复制。**」，清单要求「复制失败，请手动选择文本」。真机系统分享面板未验证（无 iOS 环境） |
| D8 | **PASS** | 分享文案：`LINGUA 日光手账 · 2026-12-15 / 答对 2/5 题，正确率 40%，拿到 29 墨点。/ 累计打开 1 天。`——含日期、答对/总数、累计打开天数；不含邮箱、用户 ID、答案明细 |
| D9 | **PASS** | 点击分享期间的写请求（非 GET）= `[]`；文案中无任何 URL/短链/邀请码 |
| D10 | **PASS** | 时间前进到 2026-12-16：任务日期 `2026.12.16`，结算卡 0 个，进度 `0 / 8`，解析块 0；`daily_task` 2 行（12-15、12-16），昨日数据不影响今日进度 |
| D11 | **PASS** | 构造 `completed=true` 且 `word_ids=[]`：结算卡 0、分享按钮 0、空态「今天的清单是空的…」「今天没有题目。」、进度 `0 / 0` |
| D12 | **FAIL** | 390px 结算卡 361px 宽、印章不与正文重叠 ✓、Momo 台词换行正常 ✓、按钮高 44.9px ✓，但分享按钮宽 **131px**（容器 318px）→ **非整行**；滚到底时按钮在底部导航之上（无遮挡）（`shots/d12-settlement-390.png`） |

### E. 打开天数

| ID | 结论 | 证据 |
| --- | --- | --- |
| E1 | **PASS** | 同一本地日打开 3 次（含刷新）：界面「打开天数」= `["1","1","1"]`；mock 库 `daily_task` 1 行 |
| E2 | **PASS** | 全新账号首次打开：`打开天数=1`，库内 1 行，统计卡「打开天数 1 / 每天一条去重，含今天」 |
| E3 | **PASS** | 预置 2026-12-13、2026-12-14 两行的账户：界面 `3`，库内 `["2026-12-13","2026-12-14","2026-12-15"]`，去重 3（历史 2 + 今天 1） |
| E4 | **PASS** | 跳到 2026-12-17 打开：界面 `4`，库内 `[…,"2026-12-15","2026-12-17"]`，12-16 未打开且**无补行** |
| E5 | **PASS** | mock 当前时间 2026-12-14T16:30Z（UTC 日期 12-14 / Asia/Shanghai 本地 12-15 00:30）：任务日期 `2026.12.15`、时区 Asia/Shanghai、打开天数 1，库内 `task_date=2026-12-15`（未落到 UTC 昨天） |
| E6 | **PASS** | 全页「累计打开 N 天」文案统一；全页不含「连续」（仅代码注释里有）；统计卡标签为「打开天数」（语义一致） |
| E7 | **FAIL** | 1440px 完成后「累计打开 N 天」出现 **2 处**：顶部 chip 1 处 + **页脚 `journal-foot` 1 处**；结算卡以「打开天数」标签呈现 1 处。清单要求「顶部一次、结算卡一次、其他区域不出现」→ 页脚属「其他区域」，多出 1 处（`shots/e7-opened-days.png`） |
| E8 | **PASS** | 两个互不共享 storage 的浏览器上下文登录同一账号：`4 / 4` 一致；`localStorage=[]`、`sessionStorage=[]`（无本地拼数） |
| E9 | **PASS** | 账户 A 界面 1 / 库 1；账户 D 界面 4 / 库 4；互不混算（服务端按 `auth.uid()` 过滤 + RLS 策略 `user_id = auth.uid()`） |

### F. 小测规则不变

| ID | 结论 | 证据 |
| --- | --- | --- |
| F1 | **PASS** | 服务端实际调用参数（mock 收到原样 body）：`{"p_tz":"Asia/Shanghai","p_review_limit":3,"p_fresh_limit":5}`；代码常量 `srs.ts:11-12` `REVIEW_LIMIT=3 / FRESH_LIMIT=5`，与 schema 默认值一致 |
| F2 | **PASS** | 账户 B `word_ids=[6,7,8,1,2,3,4,5]`：复习段为到期最早的 3 个（库内 next_review_at 升序 = 6(-3d) → 7(-2d) → 8(-12h)）；账户 G（batch1 全部已有进度）：新词全部来自 batch 2（`[{id:19,batch:2},{id:20,batch:2},{id:21,batch:2}]`）→ 按 batch,id 升序 |
| F3 | **PASS** | 同题提交 3 次（对/对/错）：`recorded=[true,false,false]`；重复提交回读首答 `correct=true`（不采信本次点击）；流水 1 行；`times_seen=1`。数据库侧由 `attempts_user_word_date_type_key` 唯一约束 + `on conflict do nothing` + `GET DIAGNOSTICS` 保证 |
| F4 | **PASS** | 答错 wordId=2：返回/库内 `status=reviewing`，`next_review_at=2026-12-16T00:00:00+08:00`（本地次日 00:00，UTC 存为 2026-12-15T16:00Z） |
| F5 | **PASS** | 单次答对(12-15) → `reviewing / 2026-12-17T00:00+08:00`（+2 天）；连对第二次(12-16) → `mastered / 2026-12-19T00:00+08:00`（+3 天）；mastered 再答对(12-19) → `mastered / 2027-01-18T00:00+08:00`（+30 天）；`times_seen=[1,2,3]` |
| F6 | **PASS** | 判分仍在客户端：`DailyBoard.tsx:222` `option === question.answer` 后把 `correct` 提交，服务端只透传 `p_is_correct` 落库；接口按传入值记录（true→正确、false→错误），本轮未改服务端判分 |
| F7 | **PASS** | 连续两次加载 + 一次刷新：题序与每题选项顺序完全一致（`["1:choice","2:reverse","3:choice","4:choice","5:reverse"]`，确定性 FNV-1a + LCG 洗牌） |
| F8 | **PASS** | 无例句词 `ignore`：题目类型 `choice`、题干「ignore 的意思是？」，页面上「例句填空」标签 0 个、含 `____` 题干 0 个 |
| F9 | **PASS** | 页面规则文案 `["复习词 → 新词 → 小测，答完自动结算。","到期的词先来报到","今天补的卡片","答对 +10 墨点 · 答错 +3 墨点，每题只计一次。","每题只计一次 · 答错次日再来"]` 与 RPC 行为一致（答错次日 00:00、连对两次 +3 天、mastered +30 天）。注：页面只写明「答错次日再来」，未明写 3/30 天阶梯 |
| F10 | **PASS** | 当日答错 4 个词（word_id 1,2,3,4）→ 次日任务 `word_ids=[1,2,3,5,6,7,8,9]`，复习词 3 个（取 next_review_at、word_id 最早的 3 个），新词 5 个 |

### G. 390px 移动端

| ID | 结论 | 证据 |
| --- | --- | --- |
| G1 | **PASS** | 390×844：登录页 `scrollWidth=390`、今日页 390、完成后 390，均无横向滚动条 |
| G2 | **PASS** | 滚到底：页脚底 736px < 底部导航顶 787px，单词卡完整露出；内容区 `padding-bottom=108px` ≥96 |
| G3 | **FAIL** | 今日页 <44×44 的交互元素：`退出登录 75×34`、`今日 tab 69×38`、`rail 标识 43×43`；登录页：`登录 151×37`、`注册 152×37`（清单要求均 ≥44×44）。选项 `324×44`、间距 8px、主按钮 304×46 通过 |
| G4 | **无法验证** | 需 iOS 刘海机型真机。静态证据：`viewport="width=device-width, initial-scale=1, viewport-fit=cover"`；底部导航 `padding-bottom: 8px` 已含 `env(safe-area-inset-bottom)`；**顶栏 `padding-top: 10px` 未使用 `env(safe-area-inset-top)`**（刘海机型存在被遮挡风险） |
| G5 | **FAIL** | 390px 结算卡：印章与统计块/正文均不重叠 ✓、Momo 台词 240×43 正常换行无溢出 ✓，但分享按钮 131×45px（容器 318px）→ **非整行**（`shots/g5-settlement-390.png`） |
| G6 | **PASS** | 390px 顶栏 55px 高：品牌区 x=16..203、右侧组 299..374，无重叠、无越界、无换行错位，`scrollWidth=390` |
| G7 | **无法验证** | 需真机软键盘。静态证据：聚焦 `#password` 正常；提交按钮文档坐标 739–785px，文档高 882 > 视口 844（可滚动）；登录页无固定贴底栏（唯一 `position:fixed` 是背景层 `paper-scene`），不会被固定底栏遮挡 |
| G8 | **PASS（仅记录）** | 320×568 登录页 `scrollWidth=320`（无横向溢出）；844×390 横屏 `scrollWidth=844`（无溢出） |

### H. 视觉与可访问性

| ID | 结论 | 证据 |
| --- | --- | --- |
| H1 | **PASS** | token：`--journal-paper:#f3ead8`、`--journal-paper-2:#ece0c9`、`--journal-card:#fbf6ea`、`--journal-citrus:#e2702a`、`--journal-highlight:#ffe14d`、`--journal-leaf:#4b8a4e`、`--journal-stamp:#b8452f`、`--journal-ink:#2b2620`；body 背景 rgb(243,234,216)；大面积深色块（>100px 高）0 个，无星空/极光 |
| H2 | **PASS** | computed：标题 `Fraunces, "Noto Serif SC", "Songti SC", STSong, serif`；正文 `Manrope, "PingFang SC", …`；数字/日期/音标 `"DM Mono", …monospace`；`<link>` 方式引入（fonts.googleapis.com css2），本环境无字体请求失败；字体不可用时回退 serif/sans 且无横向溢出（`scrollWidth=innerWidth`） |
| H3 | **PASS** | 胶带纸卡：`.journal-word::before` 背景 `rgba(255,224,124,0.58)` + 偏移阴影；错位按钮：`.journal-btn` `box-shadow: rgb(43,38,32) 3px 3px 0`（按下位移）；荧光笔：`.journal-hl::after` `rgba(255,225,77,0.95)` 斜带；完成印章：`2px solid rgb(184,69,47)` 双线圆角章；无外链图片纹理（纸纹为内联 SVG data URI） |
| H4 | **FAIL** | Momo 为内联 `<svg>`（页面 2 个 SVG，`<img>` 0 个，无图片请求）✓，无 `tabindex`、`focusable="false"` ✓，无无限循环大幅动画（`momoFloat` 浮动）✓；但**未设置 `aria-hidden="true"`**，而是 `role="img" + aria-label="纸灵 Momo，一只折纸小鸟"`，装饰图形会被读屏重复播报（一页 2 处） |
| H5 | **PASS** | `prefers-reduced-motion: reduce`：Momo 动画 `none`、反馈动画 `none`、墨点动画 `none`、`scroll-behavior:auto`、进度条 `transition:none`；答题仍可判定（「答错了」）、进度 `1 / 5`、选项类名 `is-wrong/is-correct/is-dim` 均保留可辨认 |
| H6 | **FAIL** | 正文/纸底 12.54:1 ✓、卡面释义 14.26:1 ✓、例句 7.97:1 ✓、墨色按钮 12.54:1 ✓、ghost 退出 7.01:1 ✓；但**柑橘橙按钮**（`.journal-btn--citrus`）`bg=rgb(226,112,42)`、`fg=rgb(255,248,239)`（#fff8ef）→ **3.03:1**，低于 4.5:1，且不符合「橙色按钮文字为深墨」；正误区分：选项仅颜色/填充差异 + 文字行「答对了/答错了」，无图形符号 |
| H7 | **FAIL** | Tab 4 次可达选项（`journal-opt`，原生 button）；Enter 可提交（解析块出现、进度 `1 / 5`）✓；但**提交后焦点回落到 `BODY`**（选项 disabled 导致焦点丢失），且页面 `[aria-live]` 区域数 **0**（结算卡有 `role=status`，答题正误无 aria-live 播报） |

### I. 回归与边界

| ID | 结论 | 证据 |
| --- | --- | --- |
| I1 | **PASS** | `git diff --stat 4a51b58..2ff16d2 -- english-app` 输出 0 行（零改动） |
| I2 | **PASS（附风险）** | `lingua-next` 内无种子/词库导入文件（仓库内数据文件仅 `db/schema.sql`、`package.json`、`tsconfig.json`）；`schema.sql` 中唯一 `insert into public.vocab` 在「旧库迁移」块内（需存在 `vocab_legacy` 才执行，纯新库为 no-op）；空库不会自动写入词条（`loadDaily` 只读 `vocab`，仅 `get_daily_task` 写 `daily_task`）。**风险**：基线遗留 `english-app/assets/data/seed.sql`（旧版 100 词种子）引用 v1 列（`status`/`next_review_at`），在 v2 schema 上执行会报错；该文件非本分支引入 |
| I3 | **PASS** | 已登录：`/profile` `/guild` `/lesson` 均 `HTTP 404` 且渲染自定义 404（「被撕掉了」）；未登录：均被 proxy 重定向到 `/login`；无 500 |
| I4 | **PASS** | 访问 `/this-path-does-not-exist`：`HTTP 404`，文案「404 · LOST PAGE 这一页被撕掉了 …」，一键「回到今日手账」可点击（未登录时落到 `/login`）（`shots/i4-404.png`） |
| I5 | **PASS** | 同账号两个标签页同时打开并各答一题（Q1 / Q2）：`daily_task` **1 行**，`attempts` 2 条（word_id 1,2），`word_progress` 2 行 `times_seen=[1,1]`；刷新后合并视图解析块 2 个、进度 `2 / 5`（计数未翻倍、互不覆盖） |
| I6 | **FAIL** | 模拟数据库不可用：HTTP 200 但页面为 Next 默认错误页「This page couldn't load — A server error occurred. Reload to try again.」；无「今日任务没取到」、无「重试」；同时抛出未捕获 `Error: Minified React error #441`（`shots/i6-db-down.png`） |

## 三、P0 汇总

| 组 | 项数 | PASS | FAIL | 无法验证 |
| --- | --- | --- | --- | --- |
| A 工程基线 | 5 | 5 | 0 | 0 |
| B 登录页 | 11 | 9 | 2 | 0 |
| C 今日页与答题 | 13 | 12 | 1 | 0 |
| D 结算与分享 | 11 | 7 | 4 | 0 |
| E 打开天数 | 9 | 8 | 1 | 0 |
| F 小测规则 | 10 | 10 | 0 | 0 |
| G 390px | 7 | 4 | 1 | 2 |
| H 视觉与可访问性 | 7 | 4 | 3 | 0 |
| I 回归与边界 | 3 | 3 | 0 | 0 |
| **合计** | **76** | **61** | **13** | **2** |

P1（8 项）：A6 PASS、B9 PASS、C11 PASS、C15 **FAIL**、D11 PASS、G8 仅记录、I3 PASS、I4 PASS、I6 **FAIL**。

**判定：P0 未全通过 → 本版本不可交付。**

## 四、缺陷清单

| # | ID | 现象 | 复现步骤 | 归属 | 严重度 |
| --- | --- | --- | --- | --- | --- |
| 1 | B4 | 密码错误时提示「服务暂时不可用，请稍后重试」，HTTP 502 | 登录页输入 `a@test.local` + 错误密码 → 提交 | 软件：`errors.ts` 对 `db_error` 统一改写文案；`auth-service.ts:47` 用 `DatabaseError` 承载业务文案 | P0 |
| 2 | C15 / I6 | 数据库/密钥异常时显示 Next 默认错误页（"This page couldn't load"），无中文错误与「重试」，并有未捕获 React #441 | 令 `get_daily_task` 返回 500 后访问 `/daily` | 软件：`(app)` 路由组缺 `error.tsx`，`daily/page.tsx` 未捕获 `DatabaseError` | P0 / P1 |
| 3 | D1 | 结算卡渲染在练习区**之前**，答完最后一题后自动滚走最后一题解析 | 答完 5 题后查看页面结构与滚动位置 | 软件：`DailyBoard.tsx:391-407` 位置 + `scrollIntoView` | P0 |
| 4 | D2 | 印章文案「今日结清」而非「今日完成」；无独立「明日提示」 | 答完 5 题查看结算卡 | 软件：`DailyBoard.tsx:89-92`、`CompletionCard` 结构 | P0 |
| 5 | D7 | 分享提示文案与清单不符（「已复制战绩」/「已复制到剪贴板，去粘贴给朋友吧。」/「当前环境不支持分享，请手动复制。」） | 在支持/不支持 `navigator.share`、剪贴板写入失败三种环境下点分享 | 软件：`DailyBoard.tsx:128-140、278-311` | P0 |
| 6 | D12 / G5 | 结算卡分享按钮非整行（390px 下 131px，容器 318px） | 390×844 答完 5 题查看结算卡 | 软件：`.journal-complete__momo/.journal-share` 布局，缺 `width:100%` | P0 |
| 7 | E7 | 「累计打开 N 天」在页脚重复出现（顶部 1 + 页脚 1 + 结算卡 1） | 答完题后检查全页文本 | 软件：`DailyBoard.tsx:563-565` `journal-foot` | P0 |
| 8 | G3 | 触控目标不足 44×44：退出登录 34px、今日 tab 38px、登录/注册 37px、rail 标识 43px | 390×844 量各交互元素尺寸 | 软件：`.journal-btn--sm{min-height:34px}`、`.journal-tab`、`.journal-tabs__btn` | P0 |
| 9 | C5 | 判定文案「答错了」而非清单「这次没对」；选项层正误仅靠颜色 | 答错任意题观察反馈 | 软件：`DailyBoard.tsx:546-552` | P0（文案/可辨识） |
| 10 | H4 | Momo 未 `aria-hidden="true"`，读屏会播报装饰图 | 检查 SVG 属性 | 软件：`Momo.tsx:9-15` | P0 |
| 11 | H6 | 柑橘橙按钮文字 #fff8ef，对比 3.03:1（<4.5:1），且非「深墨字」 | 结算卡分享按钮取色 | 软件：`journal.css:467-470` `--jbtn-fg:#fff8ef` | P0 |
| 12 | H7 | 答题正误无 aria-live 播报；提交后焦点丢失到 body | 键盘 Tab 到选项→Enter | 软件：`DailyBoard.tsx` 反馈块缺 `aria-live`；disabled 后未转移焦点 | P0 |
| 13 | B12 | 登录页主按钮为墨色，非柑橘橙 | 打开 `/login` 取色 | 软件：`LoginForm.tsx` 使用 `journal-btn--ink` | P0（视觉口径） |

非阻塞风险（建议记录，不单独计为缺陷）：

- R1 **dev 访问方式**：用 `127.0.0.1:3000` 访问 dev 会被 Next 16 跨源保护拦截导致不水合，改用 `http://localhost:3000` 正常（建议在 `next.config.ts` 补 `allowedDevOrigins: ['127.0.0.1']` 或统一文档用 localhost；非代码缺陷）。
- R2 **旧版种子脚本不兼容**：`english-app/assets/data/seed.sql` 引用 v1 列，在 v2 schema 上执行会失败（基线遗留，非本分支引入）。
- R3 **顶栏未适配刘海**：`viewport-fit=cover` 但未使用 `env(safe-area-inset-top)`。
- R4 **规则说明不全**：页面只写「答错次日再来」，未说明「连对两次 3 天 / 再连对 30 天」。

## 五、无法验证项与所需条件

| ID | 缺什么 | 建议补测方式 |
| --- | --- | --- |
| G4 | iOS 刘海机型真机（或无 home indicator 的机型对照） | iPhone 12+ Safari + `viewport-fit=cover` 下检查顶栏标题、底部按钮与安全区 |
| G7 | 真机软键盘（本环境无法模拟虚拟键盘） | iPhone/Android 聚焦密码框，确认可滚动到提交按钮且不被固定底栏遮挡 |
| D7（真机部分） | iOS/Android 原生系统分享面板 | 真机点击分享，验证调起面板、取消无提示、无二次复制 |
| A2/B3..I6（涉库部分） | 真实 Supabase 项目（`.env.local` 的 URL/KEY + 已执行 `db/schema.sql`） | 用真实库重跑 B4/B6/C1/C2/C8/F2–F10/E3–E5/I5，重点核对 GoTrue 错误码文案、RLS 越权、`get_daily_task` 并发与 `record_attempt` 幂等 |

## 六、证据索引

- 截图：`qa/shots/`（b1/b3/b4/b9/b10/b11/c1/c3/c5/c6/c11/c14/c15/d1/d12/e7/g5/g7/i4/i6）
- 关键命令输出：`npm run lint`（退出码 0）、`npm run build`（路由表）、`git diff 4a51b58..2ff16d2`（13 文件、无 .sql、english-app 零改动）、`git status`（空）
- 逐条原始断言数据：本次测试脚本与 JSON 结果位于沙箱 `/tmp/harness/out/{b,c,d,e,f,g7,h6i,hi}.json`（临时目录，不随仓库交付；如需回归可复刻同一脚本 + mock 后端）
