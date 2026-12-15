# LINGUA · 语灵纪元 — V4「完整题型与 PWA」验收测试报告

| 项 | 内容 |
| --- | --- |
| 被测版本 | V4.0.0 · 分支 `feat/v4-question-types-pwa` @ `9ab9329`（父 `2fc0a38`） |
| 验收依据 | `v4-requirements.md`（Q1=B 扩枚举到 4 值；Q2 不做 `listen`），共 60 条 |
| 执行日期 | 2026-12-15 |
| 执行环境 | Node 22.23.4 / Next 16.5.1 生产构建（`npm run build && next start`，127.0.0.1:3100）/ Chromium（headless）/ 本地 mock Supabase（GoTrue + PostgREST + RPC 转写）/ PGlite（WASM PostgreSQL，执行 `db/schema.sql` 与迁移脚本） |
| 结论 | **55 PASS / 3 FAIL / 2 无法验证**；PWA 部分未完成（C 组 1 条、D 组 2 条失败） |

---

## 1. 结论摘要

| 组 | 条目 | PASS | FAIL | 无法验证 |
| --- | --- | --- | --- | --- |
| A 题型出题与判分 | 14 | 14 | 0 | 0 |
| B 兼容与回归 | 9 | 9 | 0 | 0 |
| C 安装/离线/更新/安全 | 16 | 13 | 1（V4-P16） | 2（V4-P4、V4-P5） |
| D 390 与安全区 | 10 | 8 | 2（V4-M7、V4-M9） | 0 |
| E V1–V3 回归 | 11 | 11 | 0 | 0 |
| **合计** | **60** | **55** | **3** | **2** |

**P0 汇总：1 个**（同一根因导致 V4-P16 与 V4-M9 双项失败）——安装引导「以后再说」的 7 天冷却在 Chromium / `beforeinstallprompt` 路径未生效，刷新后安装卡立即复现。

**P1 汇总：1 个** —— 结算卡两处辅助小字低于 12px 口径（11px / 9.5px），对应 V4-M7 失败。

其余 57 条（含 2 条无法验证）在 A/B/E 组全部通过，未发现题型、锁型、枚举迁移、SRS、鉴权与今日链路的回归。

---

## 2. 基线与环境核对

| 项 | 结果 |
| --- | --- |
| bundle 引入 | `git fetch …v4-question-types-pwa.bundle` → `9ab9329`，父提交 `2fc0a38` 一致 |
| 改动范围 | 25 个文件、+1936/−69，与规格 §1.8「新增/修改」清单逐项对应，无清单外文件 |
| `npm run lint` | 退出码 0，无告警 |
| `npm run build` | 成功；`/manifest.webmanifest` 为静态预渲染路由，其余 `ƒ` 动态；构建共执行 3 次（含更新流程用例的两次） |
| `next.config.ts` | `typescript.ignoreBuildErrors: false` 保留 → 类型错误会让构建失败（V4-C9 口径成立） |
| Supabase | 无真实实例，使用本地 mock（按 `schema.sql` 转写 RPC 语义） |
| 真实 SQL | 用 PGlite（WASM PostgreSQL）整段执行 `db/schema.sql` + `db/migrations/20261215_v4_question_type_spell.{up,down}.sql`，实测 CHECK、白名单、SRS 间隔 |

---

## 3. 逐条结果

### A. 题型出题与判分（14/14 PASS）

| ID | 结果 | 证据 |
| --- | --- | --- |
| V4-T1 | PASS | 老用户 8 题题型分布 `看词选义×2 / 看义选词×2 / 例句填空×2 / 看义拼写×2`（word_ids `[1,2,3,5,6,7,8,9]`，review_count=3）；新用户 5 题 `2/1/1/1` |
| V4-T2 | PASS | 题面 `abandon 的意思是？`；4 个互不重复选项含正确答案；选错后 4 个选项全部 disabled，同时出现「正确答案」「你的选择」与 `explain`；连续两次刷新选项顺序一致 |
| V4-T3 | PASS | 题面 `“好处”对应的英文单词是？`；4 个英文选项；反馈与锁定同 T2 |
| V4-T4 | PASS | 第 3 位为 `attract`（例句 `The display attracted a large crowd…` 不含整词）→ 标签降级为「看词选义」、题面 `attract 的意思是？`，无残缺挖空句 |
| V4-T5 | PASS | spell 卡：`“下降”的英文拼写是？` + 提示行 `v. · 7 个字母`；可见文本中无 word/example/ipa；placeholder「输入英文单词」；无选项区（`optionCount=0`）；`maxlength=17`（7+10） |
| V4-T6 | PASS | 正确输入 → `is-ok` + 「答对了」+ `explain`（词性/释义/例句）+ `+10 墨点`；输入框与「检查」均 disabled |
| V4-T7 | PASS | `Decline` / `  decline  ` / `decline.` / ` decline , ` 四种形式全部判对且均 +10 墨点 |
| V4-T8 | PASS | 少一字母、多一字母、加 `ed` 三种形式全部判错，展示「正确写法：decline」，均 +3 墨点 |
| V4-T9 | PASS | 空输入点「检查」/回车 → 提示「先写出单词再检查」，attempts 0→0，输入框仍可编辑 |
| V4-T10 | PASS | 回车提交一次即产生 1 条 `question_type=spell` 流水；CDP `Input.imeSetComposition` 组字中按 Enter 后 attempts 0→0、无反馈块 |
| V4-T11 | PASS | 提交后再点「检查」+回车，attempts 数不变；重复 POST 同一题两次均 `recorded=false`、`times_seen` 不重复累加 |
| V4-T12 | PASS | 点「首字母提示」出现 `首字母：d`，按钮变「已给提示」并 disabled，提示块仅 1 个；带提示答对仍为 +10 墨点 |
| V4-T13 | PASS | 8 题全答（spell 一题对一题错）→ 结算卡「答对 4 / 8 题」「+52 墨点」「50% 正确率」，与流水逐题核算一致（4×10+4×3=52） |
| V4-T14 | PASS | 题目数 = `word_ids` 长度（5/8），`word_ids` 无重复；同账号第二个页面题目数与已答态完全一致（2 题仍为已答） |

### B. 兼容与回归（9/9 PASS）

| ID | 结果 | 证据 |
| --- | --- | --- |
| V4-C1 | PASS | 用 V3 态数据（前 4 词题型 `choice/reverse/usage/choice`）打开：前 4 卡仍分别为 `看词选义/看义选词/例句填空/看词选义` 且均 `is-done`；第 4 词（N=4 下本应算成 spell）被锁定为 `看词选义`；后 4 卡按新轮转 `choice/reverse/usage/spell`；打开前后 attempts 均 4 条 |
| V4-C2 | PASS | 当日每词最多 1 条 attempt（前后均 1）；锁定词 `times_seen` 保持 1；再答第 5 词后 `times_seen` 0→1 增量、attempts 4→5 |
| V4-C3 | PASS | 错词本 5 行覆盖四类题型，标签为 `看词选义/看义选词/例句填空/看义拼写`，无 `undefined`/空白 |
| V4-C4 | PASS | PGlite 实测：up 脚本连续执行 2 次均成功，约束为四值；down 脚本回滚后约束回三值、spell 流水清零、再写 spell 被拒（`question_type 非法`）；重跑 up 恢复四值且 `record_attempt('spell')` 成功 |
| V4-C5 | PASS | `record_attempt(p_word_id,'spell')` → `recorded=true` 且 `attempts.question_type='spell'`；`choice/reverse/usage` 仍可写；`record_attempt(…,'listen')` 抛 `22023 question_type 非法`；直接 INSERT 非法值被 `attempts_question_type_check` 拒绝 |
| V4-C6 | PASS | 四词实测：答错 → 次日 00:00；首答对 → +2 天；连续两次答对 → `mastered` +3 天；`mastered` 再答对 → +30 天（本地时区 00:00 对齐） |
| V4-C7 | PASS | 答对 1 道 spell 后成长值 = 3×1+7×1 = 10，答题数按「题」计、与其它题型等权；每日题量上限仍为 8 |
| V4-C8 | PASS | 先访问成长/我的/复习/路线四页后 `daily_task` 仍 0 条；进入今日页后 1 条；答完 5 题前 `completed=false`，答完后 `true` 且结算卡出现 |
| V4-C9 | PASS | `npm run lint` 0 错；`npm run build` 成功（三次构建均通过） |

### C. 安装 / 离线 / 更新 / 安全（13 PASS / 1 FAIL / 2 无法验证）

| ID | 结果 | 证据 |
| --- | --- | --- |
| V4-P1 | PASS | 未登录与已登录均 200 且未被重定向；`name/short_name/start_url=/daily/scope=/display=standalone/orientation=any/background_color/theme_color=#f3ead8/lang/categories/prefer_related_applications` 全对齐；页面 `<meta name="theme-color">` 同为 `#f3ead8`；icons 3 条 |
| V4-P2 | PASS | 4 个图标均 200，实测像素 192×192 / 512×512 / 512×512 / 180×180 |
| V4-P3 | PASS（环境限定） | CDP `Page.getAppManifest`：manifest 解析成功、`errors=[]`；`Page.getInstallabilityErrors` 仅返回 `in-incognito`（无头/隐身环境标记），无缺 manifest/图标/start_url/无可注册 SW 类错误 |
| V4-P4 | 无法验证 | 无头 Chromium 无法完成真实安装 → 见 §5 |
| V4-P5 | 无法验证 | 真实「已安装态」不可构造 → 见 §5（代码层：`isStandalone()` 仅作用于 iOS 静态引导分支） |
| V4-P6 | PASS | 未登录在线访问 `/daily` → `/login`；SW 接管后断网再访问 → 落离线页（URL 保持 `/daily`），无无限重定向 |
| V4-P7 | PASS | 已登录断网冷启动 → 离线页：纸面底色 `rgb(243,234,216)`、说明文案、「重试」按钮（≥44px）；恢复网络点「重试」回到今日手账 |
| V4-P8 | PASS | 断网时顶部出现「当前离线，答题无法提交」，选项与「检查」全部 disabled，直接 fetch `/api/daily/answer` 抛网络错误（未命中缓存），页面无「答对了/已记录」，attempts 未增加；恢复在线后自动解除禁用 |
| V4-P9 | PASS | Cache Storage 仅 1 个 cache（`lingua-next-v4-9ab9329-…`）共 28 条，全部为 `_next/static`、`/icons/*`、`/favicon.ico`、`/offline.html`；无 `/api/*`、无页面 HTML、无 `_rsc` |
| V4-P10 | PASS | 登出后 cache 条目仍全部在白名单内；断网访问 `/daily` 只显示离线页，正文不含任何词表/墨点/今日手账等个人内容 |
| V4-P11 | PASS | 客户端导航（产生 `_rsc`）后断网再点「成长」→ 落离线页，未显示上一次的 RSC 数据（无「纸灵」等旧内容） |
| V4-P12 | PASS | 重新构建（BUILD_ID 变化）并重启后打开应用 → 出现「有新版本」非模态纸卡；点「更新」→ 确认 → 页面刷新一次、`controller.active` 切到新 `?b=`，Cache Storage 只剩新版本（旧 cache 删除） |
| V4-P13 | PASS | 出现提示后不点，继续答题：页面未重载（页面标记存活），已答 3 题保持已答，提示卡常驻；冷启动后仍提示 |
| V4-P14 | PASS | 点「更新」→ 弹出二次确认（文案含「更新会重新加载这一页…」）；取消不刷新、提示卡仍在；确认后刷新一次，已答 4 题仍为已答 |
| V4-P15 | PASS | `sw.js` 响应头 `Cache-Control: public, max-age=0`（非 immutable、无长 max-age）；`manifest.webmanifest` 为 `public, max-age=0, must-revalidate`；`serviceWorkers: block` 下全站正常（5 题可见、无更新条、无 pageerror） |
| V4-P16 | **FAIL** | 安装卡位于页面尾部（top 3357 > 最后一张题卡 bottom），不遮挡题目；按钮 146×44 / 170×44；点「以后再说」立即收起并写入 `lingua-install-dismissed-at`；**但刷新后 7 天冷却内安装卡再次出现** → 缺陷 D1 |

### D. 390px 与安全区（8 PASS / 2 FAIL）

| ID | 结果 | 证据 |
| --- | --- | --- |
| V4-M1 | PASS | 390×844 下 `/login`、`/daily`、`/review`、`/roadmap`、`/growth`、`/profile`、`/offline.html` 均 `scrollWidth ≤ clientWidth`，卡片右边界未越界 |
| V4-M2 | PASS | 390×664 滚到底：结算卡完整可见，`card.bottom ≤ nav.top`，未被底部导航遮挡 |
| V4-M3 | PASS | `Emulation.setSafeAreaInsetsOverride(bottom=34)`：导航条 `padding-bottom=42px`（8+34），5 个 tab 底边 ≤ 视口高 −34，导航背景延伸至屏幕底边 |
| V4-M4 | PASS | `inset-top=47`：顶栏 `padding-top=57px`（10+47），品牌区 top=65 未被状态栏遮挡，顶栏背景从 y=0 起铺 |
| V4-M5 | PASS | `inset-left/right=47`：`.journal-shell` 左右 padding 均为 47px，无横向溢出 |
| V4-M6 | PASS | 导航 tab 56×44、选项按钮 324×44、检查/提示按钮 ≥44、安装按钮 146×44 与 170×44、关闭按钮 44×44；均 ≥44×44 |
| V4-M7 | **FAIL** | 题型提示行 12px、安装条 12.5px/14px、离线条 12.5px、路线页 4 处小字均 12px、拼写输入框 16px 均达标；**但结算卡 `.journal-share small` = 11px、`.journal-complete__foot` = 9.5px** → 缺陷 D2 |
| V4-M8 | PASS | iOS UA + 移动视口：输入框 `font-size 16px`，focus 后完整落在视口内；`inputmode=text`、`autocapitalize=off`、`autocorrect=off`、`spellcheck=false`、`enterkeyhint=done`、`maxlength` 存在（桌面 Chromium 无法复现 iOS 自动放大，仅验证取值口径） |
| V4-M9 | **FAIL** | 首次进入今日页出现安装卡、点「安装」确实调用 `prompt()`；**点「以后再说」后刷新，7 天内安装卡再次出现**（系统安装框本身无法在无头环境弹出）→ 缺陷 D1 |
| V4-M10 | PASS | 断网：顶部「当前离线，答题无法提交」+ 选项/提交禁用 + 已输入 `decl` 未被清空；恢复：提示「已恢复网络」、选项与提交自动解除禁用、输入值仍为 `decl` |

### E. V1–V3 回归（11/11 PASS）

| ID | 结果 | 证据 |
| --- | --- | --- |
| V4-R1 | PASS | 注册新账号 → 落 `/daily`；登出 → 落 `/login`；未登录访问 `/daily` 跳 `/login`；重新登录落 `/daily`；已登录访问 `/login` 跳 `/daily` |
| V4-R2 | PASS | 全新账号 5 题、`review_count=0`；老用户 8 题、`review_count=3`（≤3），`word_ids` 长度 8 |
| V4-R3 | PASS | mock 时间设为上海 2026-12-15 00:30（UTC 12-14T16:30）：任务 `task_date=2026-12-15`，页面渲染 2026.12.15，时区 cookie 写入 `Asia/Shanghai` |
| V4-R4 | PASS | 结算卡含答对数、墨点、正确率、打开天数、分享按钮；无 `navigator.share` 时走复制兜底并给出提示 |
| V4-R5 | PASS | 到期清单：`逾期 1 天` → `今天到期` → `今天到期`，按 `next_review_at` 升序；错词本排序 `错3次 → 错2次 → 错1次 → 错1次（12-13）→ 错1次（12-12）→ 已掌握错2次`，符合「未掌握优先 → 错误次数降序 → 最近答错降序」；筛选「全部/未掌握/已掌握」可用 |
| V4-R6 | PASS | 路线页 6 个以上站点，站点状态 chip 与进度数字齐全；390 下小字均为 12px |
| V4-R7 | PASS | 成长值按 `3×答题数+7×答对数` 复算为 1073 与页面一致；11 条成就渲染；访问前后 `attempts`/`daily_task` 行数不变（只读） |
| V4-R8 | PASS | 我的页显示 `veteran@lingua.test`、注册日期 `2026.09.01`（本地日）、时区 `Asia/Shanghai`、8 项统计；成长值/答题数/已掌握与成长页一致；「重新校准」按钮存在 |
| V4-R9 | PASS | 注入数据表故障后打开今日页 → 错误边界页 + 「重试」；恢复后点「重试」重新取数并渲染 5 题（非仅清错误） |
| V4-R10 | PASS | `/no-such-page` 返回 404 且含回到 `/daily` 的入口 |
| V4-R11 | PASS | 双击同一选项只产生 1 条 attempt、只计一次墨点；网络重放两次均 `recorded=false`，`times_seen` 不累加 |

---

## 4. 缺陷清单

### D1【P0】安装引导「以后再说」的 7 天冷却在 Chromium 路径失效

- 现象：今日页出现「把语灵装到桌面」纸卡后点「以后再说」，卡片收起且 `localStorage["lingua-install-dismissed-at"]` 已写入；**刷新页面（7 天内）安装卡立即再次出现**。
- 复现路径：
  1. Chromium 打开 `/daily`（已登录），触发 `beforeinstallprompt`（真机上进入可安装页面即会触发）；
  2. 页面尾部出现安装纸卡 → 点「以后再说」；
  3. 刷新页面 → 安装卡再次出现（应 7 天内不再出现）。
- 定位：`src/components/pwa/InstallPrompt.tsx`。冷却判断 `inCooldown()` 只在 `resolveStaticMode()` 内被调用，而该函数只服务 iOS 静态引导分支；Chromium 分支的形态由 `mode = hidden ? null : promptEvent !== null ? "android" : baseMode` 决定，`promptEvent` 一旦被事件置位就直接渲染，不再检查冷却；`hidden` 是组件内 state，刷新即重置。
- 影响：验收项 V4-P16（关闭后 7 天不再出现）与 V4-M9（刷新后 7 天不再出现）不通过；不影响答题与数据。
- 对照实验（同一次执行）：iOS Safari UA 下同样操作后刷新，安装卡不再出现（冷却生效）→ 说明缺陷仅在 Chromium 分支。
- 归属：全栈开发工程师（`InstallPrompt.tsx`，只需把冷却/安装标记判断提到 `mode` 计算中，或两条分支共用同一判定）。

### D2【P1】结算卡辅助小字低于 12px 口径

- 现象：390×844 下 `.journal-share small` = 11px、`.journal-complete__foot` = 9.5px，低于「辅助文字 ≥12px」。
- 复现路径：390×844 打开已答完的今日页 → 滚到结算卡 → 量取「优先调用系统分享…」与「累计打开 N 天 · 结清于 …」的 computed font-size。
- 归属：全栈开发工程师（`src/styles/journal.css`）。
- 备注：V4-M7 列举的其余小字（题型提示行、安装条、离线条、路线页小字）均为 12px 及以上，拼写输入框 16px 达标。

### D3【观察项，不计 FAIL】未列入清单但仍低于 12px 的装饰性小字

`.journal-progress__note`（10px）、`.journal-quiz__idx`（题号 Q1，11px）未达 12px 口径，但不在 V4-M7 的列举范围（结算小字/路线小字/提示行/提示条）。建议一并收口，避免后续版本再判。

---

## 5. 无法验证项与所需条件

| ID | 无法验证的原因 | 需要的条件 |
| --- | --- | --- |
| V4-P4 | 无头 Chromium 无法完成真实安装（installability 报 `in-incognito`），无法从桌面图标启动 | Android Chrome / iOS Safari 真机点「安装」后从图标冷启动：确认无地址栏、落 `/daily`、启动背景纸色无白闪 |
| V4-P5 | 「已安装」真实状态不可构造；用 `addInitScript` 伪造 `display-mode: standalone` 时，合成 `beforeinstallprompt` 仍会渲染安装卡（代码层 `isStandalone()` 仅覆盖 iOS 分支） | 真机安装后再次打开，确认安装卡不出现 |

补充说明（不构成无法验证）：V4-P3 的唯一安装性错误是环境的 `in-incognito` 标记；P8/P16/M9 中「系统安装框弹出」「断网时选项先失败再恢复」等真机行为，分别以「`prompt()` 被调用」「离线直接禁用、恢复后自动解除」等价证据覆盖。

---

## 6. 静态核对结论

| 核对项 | 结论 |
| --- | --- |
| `db/schema.sql`（2fc0a38..9ab9329） | 仅三处：`attempts.question_type` 的 CHECK 加 `spell`、`record_attempt` 白名单加 `spell`、新增一段幂等 `drop constraint if exists … / add constraint`；**无新增表/列/索引/策略/触发器**，SRS 四个间隔分支、唯一约束、RLS 一字未改 |
| 迁移脚本 | `up.sql`：drop-if-exists + add，可重复执行；函数体除白名单外与 `schema.sql` 逐字一致；`down.sql`：先删 spell 流水再收紧 CHECK（顺序正确），并回退函数白名单；已实测幂等与回滚语义 |
| `src/server/srs.ts` | 仅 `QUESTION_TYPES` 增 `spell`、新增 `lockedTypes` 锁定逻辑与 spell 题字段（`hint`/`maxLength`/空 options）；无任何 SRS 间隔计算改动 |
| 兼容锁型实现 | `daily-service.ts` 以 `wordId → 库中题型` 反解传入 `buildQuiz`，`usage` 降级只对「本次按位置新分配」的题生效，锁定题不因降级改题型（避免同词第二题） |
| `src/proxy.ts` | matcher 排除新增 `manifest.webmanifest`、`offline.html`、`sw.js`、`icons/`、`webmanifest|html`；鉴权逻辑本身未改（未登录仍跳 `/login`，已实测） |
| `public/sw.js` 缓存矩阵 | 预缓存仅 `offline.html` + 4 图标 + favicon；`_next/static`、`icons`、字体 cache-first；`fonts.googleapis.com/css2` SWR；导航与 `_rsc`/`RSC:1` network-first→离线页；`/api/*` 直接 return 不拦；带 `Set-Cookie`/`no-store`/`private`/opaque 一律不入缓存；跨域仅处理字体，Supabase 域透传 → 与规格 §1.6.2 矩阵逐条一致，实测 Cache Storage 仅 28 条白名单条目 |
| 版本与更新 | `CACHE_PREFIX=lingua-next-v4-`，`SW_VERSION` 取注册 URL `?b=<BUILD_ID>`（`next.config.ts` 以 git short sha + 构建时间戳注入）；`activate` 删除非当前版本 cache 并 `clients.claim()`；更新需用户确认后 `SKIP_WAITING` → `controllerchange` → 一次 reload（实测） |
| manifest 常量 | `src/app/manifest.ts` 字段与 `layout.tsx` 的 `metadata`/`viewport.themeColor` 一致（`#f3ead8`），无静态 JSON 漂移 |

---

## 7. 证据索引

- 截图目录：[qa/shots](computer:///workspace/ai-portfolio-gkusqe7e/qa/shots)（48 张，命名前缀与条目对应，如 `v4-t5-spell-card.png`、`v4-c1-locked-types.png`、`v4-p9-cache-storage.png`、`v4-p12-update-card.png`、`v4-m3-safe-area-top-bottom.png`、`v4-r5-review-wrong.png`）
- 逐条原始结果（机器可读，非交付物）：`/tmp/harness/out/{groupA,groupB,groupC,groupC2,groupD,groupE,sql}.json`（沙箱临时目录，随会话回收）
- 复现脚本：`/tmp/harness/{mock-supabase,seed,lib,groupA,groupB,groupC,groupC2,groupD,groupE,sqltest}.mjs`（不入库）

---

## 8. 环境限制与提醒

1. **无真实 Supabase 实例**：数据面用 mock（RPC 语义按 `schema.sql` 转写），结构面用 PGlite 真实执行 SQL。两者一致，但**RLS 越权与真实 JWT/GoTrue 行为仍需真库复核**（本次 PGlite 以超级用户执行，RLS 未生效）。
2. **PGlite 适配**：`schema.sql` 中 `create extension pgcrypto` 一行被跳过（PGlite 未打包该扩展；工程未使用其函数），`auth.users`/`auth.uid()` 用桩实现，其余语句原样执行。
3. **无头环境**：无法完成真实安装、无法复现 iOS 自动放大与系统安装框，故 P4/P5 标「无法验证」。
4. **上一轮产物丢失**：本沙箱在轮次之间被重置，V3 验收报告与其截图（此前交付的 `qa/lingua-next-V3-验收测试报告.md`）已不存在，其 `computer://` 链接失效；如需保留请安排重建。

---

**最终结论**：A/B/E 三组 34 条全部通过，题型 3→4、兼容锁型、枚举迁移与更新/离线主体链路均成立；**C 组与 D 组各存在失败项（V4-P16、V4-M9 同一 P0 缺陷；V4-M7 为 P1 视觉口径）**，按规格「C/D 组任一失败即视为 PWA 部分未完成」的口径，V4 尚未通过验收，需修复 D1/D2 后回归 P16、M9、M7 三条。
