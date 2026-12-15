# LINGUA V2「复习与路线」验收测试报告

- 被测仓库：ai-portfolio（团队仓库），子目录 `lingua-next`
- 被测提交：`feat/v2-review-roadmap` @ **4723deba9f7600bd016aab3593c0a0a4accb2d9a**（`feat(lingua-next): 新增复习与路线页并扩展导航（V2）`）
  - 父提交 **a20c81f0ad61110f13ea180743c5107b66347bea**（已用 `git rev-parse 4723deb^` 核对）
  - bundle 从共享盘 `v2/v2-review-roadmap.bundle` fetch 成功
- 规格：`v2-review-roadmap.md`，验收 A–H 共 **57 条**
- 本轮改动：13 个文件 +1659/−14（新增 `/review`、`/roadmap`、`JournalNav`、`review/roadmap-service`、`local-date`，改 `(app)/layout.tsx`、`(app)/error.tsx`、`proxy.ts`，样式只追加 312 行）
- 结论：**P0 49/49 全通过；P1 7/8（1 项视觉缺陷）；本轮未改代码、未提交**

## 一、结论摘要

| 维度 | 结果 |
| --- | --- |
| A 到期复习口径 | 8/8 PASS |
| B 错词本 | 7/7 PASS |
| C 路线生成规则 | 9/9 PASS |
| D 视觉与 390px | 7/8（D7 FAIL：路线页三处字号 < 12px） |
| E SRS 规则不变 | 5/5 PASS |
| F 无 schema 变更 | 4/4 PASS |
| G 今日闭环回归 | 10/10 PASS |
| H 边界与异常 | 6/6 PASS |
| P0 合计 | **49 通过 / 0 失败** |
| P1 合计 | **7 通过 / 1 失败** |
| 是否可交付 | **可交付**（P0 零失败；D7 属视觉细则，建议本版顺手修，不阻塞） |
| 剩余无法验证 | 真实 Supabase（RLS/索引/分页边界）、iOS Safari 真机渲染 |

## 二、环境与执行说明

| 项 | 实际情况 |
| --- | --- |
| Node / npm | v22.23.4；`npm ci`、`npm run lint`（退出码 0、0 warning）、`npm run build`（退出码 0）均通过；路由新增 `/review`、`/roadmap`（均为 `ƒ` 动态） |
| 运行 | 生产构建 `next start` @3100；浏览器 Chrome（playwright-core），1440×900 与 390×844 DPR3（触摸） |
| 数据层 | **环境仍无真实 Supabase 凭据/数据库**。运行时结论基于本地 mock Supabase（GoTrue + PostgREST 子集：eq/neq/lte/in/is、order、range、count、maybeSingle；RPC 语义按 `db/schema.sql` 逐条转写），**涉库条目需真库复核** |
| 测试数据（仅 mock 内构造，未入库/未入仓） | 45 词（batch1 id1–40、batch2 id41–45）；主账号 30 条 `word_progress`（含 new 逾期、mastered 逾期、今天到期、明天到期、同刻并列、20 逾期词）、13 条 `attempts`（含同词三题型全错、错后连对、多错次数）；另有全新账号、全部未到期账号、空词库场景、单 batch 100 词场景 |
| 时区/基准时刻 | Asia/Shanghai；mock 当前时间 2026-12-15 10:30 (+08:00) |

> 说明：规格要求「带 SQL 的条目在 Supabase SQL Editor 执行」。本环境无真库，相关条目以**按 `schema.sql` 逐条转写的 mock + 页面实测 + 直读 mock 数据**三重比对判定，结论标注「需真库复核」，不替代真库执行计划与 RLS 验证。

## 三、逐条结论

### A 到期复习口径

| ID | 结论 | 证据 |
| --- | --- | --- |
| A1 | **PASS** | 构造 `status=new` + `next_review_at`=昨天（anticipate/id20）→ 到期清单不含该词；清单共 21 条 |
| A2 | **PASS** | `ignore`(id3) `mastered` + 到期 → 出现在到期清单，标签 `["回炉"]`（叶绿 chip） |
| A3 | **PASS** | `investigate`(id14) `next_review_at`=明天 → 不在清单；统计格到期 21 |
| A4 | **PASS** | 展开后 21 条顺序与「next_review_at ASC, word_id ASC」逐项一致；同刻并列的 `replace`(11)/`consume`(12) 按 word_id 升序（位次 17<18） |
| A5 | **PASS** | 今日任务 `word_ids=[40,39,38,21,22,23,24,25]`、`review_count=3`；复习页前 3 条 = `contribute, continue, contain`，与任务前 3 个完全一致 |
| A6 | **PASS** | `replace`(id11) `next_review_at`=本地 2026-12-12 10:30 → 标签「逾期 3 天」（今日本地 2026-12-15，无 ±1 偏移） |
| A7 | **PASS** | `distribute`(id13) `next_review_at`=本地 2026-12-15 00:00 → 标签「今天到期」，未出现「逾期 0 天」 |
| A8 | **PASS** | 统计格「到期」=21 = tab「到期复习 (21)」；首屏渲染 20 张 + 「展开全部（共 21 个）」→ 展开后 21 张，与统计格一致 |

### B 错词本

| ID | 结论 | 证据 |
| --- | --- | --- |
| B1 | **PASS** | `distribute`(id13)：1 错 2 对、`last_result=correct` → 仍在错词本，标签 `["错 1 次","看词选义","今日到期"]` |
| B2 | **PASS** | `replace`(id11)：mock 中 `is_correct=false` 计数 3，卡片「错 3 次」，一致 |
| B3 | **PASS** | `replace` 同一天 choice/reverse/usage 三题型全错 → 错词本仅 1 行，题型标签「看词选义 / 看义选词 / 例句填空」，显示「错 3 次」 |
| B4 | **PASS** | 页面顺序 `[replace, remarkable, sufficient, distribute, reduce, ignore]` 与「未掌握优先 → 错误次数降序 → 最近答错降序」口径逐项一致（reduce/ignore 为已掌握组） |
| B5 | **PASS** | 全部 6 / 未掌握 4 / 已掌握 2，且 4+2=6；「当前 N 个」同步更新；纯前端切换无请求 |
| B6 | **PASS** | `replace` 同时在到期清单与错词本 → 该行追加「今日到期」chip，错词本总行数仍为 6（未因重叠减少） |
| B7 | **PASS** | 全新账号错词本空态「还没有错词记录。答错过的词会留在这里，方便专门回看。」；tab 仍可点击切换，无报错 |

### C 路线生成规则

| ID | 结论 | 证据 |
| --- | --- | --- |
| C1 | **PASS** | 页面 2 个单元（第 1 单元 40 词、第 2 单元 5 词）= `distinct batch` [1,2]；副标题「45 个词分成 2 个单元、5 站」 |
| C2 | **PASS** | 站数 [4,1] = `ceil(40/10)`、`ceil(5/10)` |
| C3 | **PASS** | 第 1 单元站点：01「10 词 / adapt · measure · ignore …」、02、03、04「behave · belong · compare …」；第 2 单元 01「5 词 / declare · defend · deliver …」——按 id 升序、末站取余数 |
| C4 | **PASS** | 站状态 `[已掌握, 进行中, 未开始, 进行中]` + 第 2 单元「未开始」，与「全 mastered→已完成；有非 new→进行中；否则未开始」一致（id1–10 全 mastered；11–19 reviewing + 20 new；21–30 无进度；31–40 reviewing） |
| C5 | **PASS** | `is-current` 全页仅 1 处，位于第 1 单元第 2 站；Momo「下一站是第 1 单元第 2 站，每站最多 10 个词。」 |
| C6 | **PASS** | 顶部 chip「已掌握 10 / 45」= mock 中 `mastered` 行数 10 / vocab 45；进度条同值 |
| C7 | **PASS** | 说明「今天的新词（5 个）来自第 1 单元第 3 站」；当日任务新词 21–25 属 batch1 第 3 站，与 `order by batch,id` 一致 |
| C8 | **PASS** | `vocab` 0 行：不渲染单元卡，空态卡「词库还没有内容 / 这一版不做种子数据，需要先在数据库中导入词库再回来看路线」，副标题「词库还没有内容，路线暂时画不出来。」 |
| C9 | **PASS** | 单 batch 100 词：1 个单元、10 站、每站 10 词，副标题「100 个词分成 1 个单元、10 站」——未退化为一张大卡片 |

### D 日光手账视觉与 390px

| ID | 结论 | 证据 |
| --- | --- | --- |
| D1 | **PASS** | `journal.css` 仅追加 312 行、删除 0 行；追加段与新增 tsx 中十六进制色值命中 **0**，全部取 `--journal-*` 变量 |
| D2 | **PASS** | 三页均含 `.journal-kicker` + `.journal-title` + `.journal-hl` + `.journal-sub`；标题字号均 42px（1440）与 30px（390），hl 数 11/21/1 |
| D3 | **PASS** | 复习页复用 `.journal-word` 卡片（到期 21 张 / 错词 6 张）；chip 变体到期 tab `[citrus, leaf]`、错词 tab `[ink, citrus, paper]`，四变体齐备 |
| D4 | **PASS** | `package.json` 无 tailwind；新增文件 className 全部为 `journal-*` BEM，无工具类 |
| D5 | **PASS** | 390px 底部导航 3 个 tab：`今日/复习/路线` 均 56×44、同一行（y=792）；nav `scrollWidth=clientWidth=176`，页面 `scrollWidth=390` |
| D6 | **PASS** | 390px 两页 `scrollWidth=390`；复习页卡片宽 359.2px、溢出卡片 0；路线页站点行溢出 0；长单词 `misunderstanding` 未撑破卡片 |
| D7 | **FAIL** | 复习页正文类字号 12–13.5px（`.journal-sub` 13.5、`.journal-word__meaning` 13、`.journal-word__meta` 12、`.journal-tabs__btn` 12.5），达标；**路线页 `.journal-unit__sub` 10.5px、`.journal-station__words` 10.5px、`.journal-progress__note` 10px，低于 12px 下限**。可点元素高度：两页均无 <40px（复习页 9 个、路线页 5 个）。详见缺陷 V2-01 |
| D8 | **PASS** | 三页并排：背景 `rgb(243,234,216)`、`--journal-paper: #f3ead8`、标题字体首项 Fraunces、内容区宽 1112px 全部一致；今日/复习有日期印章，路线页无印章（与需求 5.2 线框图一致），Momo 位置一致，无深浅两套配色 |

### E SRS 规则不变

| ID | 结论 | 证据 |
| --- | --- | --- |
| E1 | **PASS** | `git diff a20c81f..4723deb -- lingua-next/src/server/srs.ts` 输出为空 |
| E2 | **PASS** | `srs.ts`：`QUESTION_TYPES=["choice","reverse","usage"]`、`REVIEW_LIMIT=3`、`FRESH_LIMIT=5`，与基线一致 |
| E3 | **PASS** | 打开复习页（两个 tab + 三次筛选）与路线页前后：`attempts` 13→13、`word_progress` 30→30、`daily_task` 0→0，逐行内容签名一致（含 status/times_seen/next_review_at/word_ids） |
| E4 | **PASS** | 复习/路线相关代码（`review/roadmap-service`、`ReviewBoard`、两个 page）中 `record_attempt`、`mark_daily_completed` 命中 0 |
| E5 | **PASS** | 今日任务仍为 8 张 = 复习 3 + 新词 5（`review_count=3`，A5 同批数据） |

### F 无 schema 变更

| ID | 结论 | 证据 |
| --- | --- | --- |
| F1 | **PASS** | `git diff a20c81f..4723deb -- lingua-next/db/schema.sql` 输出为空 |
| F2 | **PASS** | 改动 diff 中无 `create table / alter table / create index / create policy / create or replace function` |
| F3 | **PASS** | `src/lib/env.ts` 未改；仍只依赖 `SUPABASE_URL`、`SUPABASE_PUBLISHABLE_KEY` 两个键 |
| F4 | **PASS** | 区间内无新增 `.sql` / seed 文件；新页面与 service 中无内置词表常量（`WORDS/SEED` 命中 0） |

### G 与今日闭环的回归

| ID | 结论 | 证据 |
| --- | --- | --- |
| G1 | **PASS** | `/daily` 正常渲染：练习卡 8 张、进度 `0 / 8`、任务日期 `2026.12.15` |
| G2 | **PASS** | 答一题：`POST /api/daily/answer → 200 {"ok":true,"data":{"questionKey":"40:choice","correct":true,"completed":false}}`；4 个选项全锁定；判定与解析出现 |
| G3 | **PASS** | 刷新后进度 `1 / 8`，首题 4 个选项保持锁定、解析保留 |
| G4 | **PASS** | 答完 8 题出现结算卡，分享按钮「分享今日手账」可点；headless 无 `navigator.share` → 复制成功并提示「已复制分享文案」 |
| G5 | **PASS** | 同一选项连点 3 次：`attempts` 仅 1 行、`times_seen=1` |
| G6 | **PASS** | 登录落点 `/daily`；导航往返 `复习→/review、路线→/roadmap、今日→/daily` 均成功；左栏说明已改为「每天一页，先清复习再学新词」 |
| G7 | **PASS** | `/daily`、`/review`、`/roadmap` 上 `is-active` 均恰好 1 个且标签对应（今日/复习/路线），`aria-current="page"` 同步；硬刷新后仍正确 |
| G8 | **PASS** | 未登录访问 `/review`、`/roadmap` 均落到 `/login`（307 服务端重定向，无内容闪现） |
| G9 | **PASS** | 取数失败（`attempts` 500）：错误页文案「这一页暂时没取到」，**不含「今日任务没取到」**；恢复后点「重试」发出 1 条新请求并渲染出 4 格统计，错误页消失 |
| G10 | **PASS** | 清空 `lingua-tz` 后首进 `/review`：首帧「正在校准本地时间…」→ 自动刷新正常渲染；`/daily` 任务日期 `2026.12.15`、时区 `Asia/Shanghai`，库内 `task_date=2026-12-15`（无 UTC 错日期行） |

### H 边界与异常

| ID | 结论 | 证据 |
| --- | --- | --- |
| H1 | **PASS** | 21 条到期：首屏 20 张 + 「展开全部（共 21 个）」；展开后 21 张，与统计格一致；可「收起，只看首屏」 |
| H2 | **PASS** | 全部未到期账号：统计格 `[0,0,1,1]`，到期空态「今天没有到期的词。到期清单空了，去今日手账学新词。」，Momo「今天没有到期的词，翻翻错词本也能找回手感。」；错词本仍可用（1 张卡片） |
| H3 | **PASS** | `behave`(id31) `pos/ipa/example` 全 null → 卡片不渲染这三段，全页无 `null`/`undefined` 字样 |
| H4 | **PASS** | 词库取数失败：`/review`、`/roadmap` 均渲染错误边界（含「重试」），body 长度 134、无白屏，`pageerror` 0 |
| H5 | **PASS** | 390px 长释义（`belong` 30 字）：释义块高 45px（换行两行），卡片水平溢出 0、右边界 375px，不覆盖右侧信息 |
| H6 | **PASS** | 1440px 路线页单元卡宽 1112px = 内容区宽 = 今日页内容区宽（1112px），未拉满 1440 视口 |

## 四、P0 汇总

| 分组 | 条目 | P0 数 | 通过 | 失败 |
| --- | --- | --- | --- | --- |
| A | A1–A8 | 8 | 8 | 0 |
| B | B1–B7 | 7 | 7 | 0 |
| C | C1–C9 | 9 | 9 | 0 |
| D | D5、D6（移动端可用性） | 2 | 2 | 0 |
| E | E1–E5 | 5 | 5 | 0 |
| F | F1–F4 | 4 | 4 | 0 |
| G | G1–G10 | 10 | 10 | 0 |
| H | H1–H4（含展开、空态、异常） | 4 | 4 | 0 |
| **合计** | — | **49** | **49** | **0** |

P1（视觉一致性细则）：D1、D2、D3、D4、D7、D8、H5、H6 共 8 项 → **7 通过 / 1 失败（D7）**。

## 五、缺陷清单

| 编号 | 级别 | 现象 | 复现步骤 | 归属 |
| --- | --- | --- | --- | --- |
| V2-01 | P1（视觉/可读性） | 路线页 390px 下三处文字小于 12px：`.journal-unit__sub`（「40 词 · 已掌握 10/40」）10.5px、`.journal-station__words`（站点词预览）10.5px、`.journal-progress__note`（「进度按 word_progress 中…」）10px | 1) 登录后 390×844 打开 `/roadmap` 2) 读 `getComputedStyle` 上述三个类 3) 与 D7「正文不小于 12px」对照 | 软件（`src/styles/journal.css` V2 追加段，第 2237/2325 行附近字号声明） |

观察项（非缺陷，供产品确认）：

- 路线页无日期印章：与需求文档 5.2 线框图一致（纯只读服务端页），不影响 D8 的同源判定。
- 到期清单中 `mastered` 到期词只显示「回炉」chip、不显示逾期天数：符合 5.1「mastered 显示回炉」的表述。
- 390px 复习页中例句 11px、音标 10.5px、词性 10px、chip 10px 属辅助信息，且沿用 V1 今日页既有样式（未在本轮 diff 中修改），D7 判定按「正文类」口径计算。

## 六、无法验证项与所需条件

| 项 | 状态 | 缺口 | 所需条件 |
| --- | --- | --- | --- |
| A/B/C 组 SQL 口径的真实执行 | 已在 mock 上逐条验证（转写自 `schema.sql`） | 无真实 Supabase | 在真库执行 `db/schema.sql` 后用 SQL Editor 复跑 A1–A8、B2–B6、C1–C7 的 SQL 断言；重点核对 `status <> 'new' AND next_review_at <= now()` 的排序与索引 `(user_id,status,next_review_at)` 命中 |
| RLS 越权（两账号交叉读 `attempts`/`word_progress`） | 未验证 | mock 按 token → user 过滤，非真实 RLS | 真实库双账号交叉查询，确认只能读到本人行 |
| PostgREST 1000 行分页（`attempts` / `vocab`） | 逻辑已实现并静态核对（`range` 分页循环） | mock 数据量不足以触发两页以上 | 真库造 >1000 条错词流水与 >1000 词库，确认「错 N 次」仍与明细一致、路线站数正确 |
| iOS Safari 真机渲染与安全区 | 未验证 | 无真机 | iPhone 12+ Safari 打开两页，确认 10.5px 在真机可读、底部导航不被 Home Indicator 遮挡 |
| 真实网络断开（H4） | 以库故障等价模拟 | 无法在服务端发起真实断网 | 保持服务端可用的前提下断前端网络，确认错误边界与「重试」行为一致 |

## 七、截图索引（`qa/shots/`）

| 条目 | 文件 |
| --- | --- |
| 复习页 1440（到期 tab） | `v2-review-1440.png` |
| 复习页 1440（错词本 + 筛选） | `v2-wrongbook-1440.png` |
| 复习页 390 | `v2-review-390.png` |
| 复习页空态（新账号） | `v2-review-empty.png` |
| 路线页 1440 | `v2-roadmap-1440.png` |
| 路线页 390 | `v2-roadmap-390.png` |
| 路线页单 batch 100 词（C9） | `v2-roadmap-100.png` |
| 路线页空态（C8） | `v2-roadmap-empty.png` |
| 三页同源对比（D8） | `v2-three-pages-daily.png`、`v2-three-pages-review.png`、`v2-three-pages-roadmap.png` |
| 今日页结算与分享（G4） | `v2-g4-complete.png` |
| 错误边界（G9） | `v2-g9-error.png` |
| 全部未到期（H2） | `v2-h2-nodue.png` |
| 库故障错误页（H4） | `v2-h4-dbdown.png` |

## 八、执行备注

- 生产构建验收：`npm run build` 路由表含 `ƒ /review`、`ƒ /roadmap`；`npm run lint` 无告警。
- mock 的 PostgREST 子集按 supabase-js 实际发出的请求实现（`eq/neq/lte/in/is`、`order=col.asc`、`Range`、`Prefer: count=exact`、`Accept: application/vnd.pgrst.object+json`），RPC 与 `db/schema.sql` 的 `get_daily_task`/`record_attempt`/`mark_daily_completed` 语义逐条对应。
- 测试数据仅在 mock 内构造（`/__mock/reset`），未写入仓库、未提交；工作树仅未跟踪 `qa/`。
- 本轮发现的 D7 属样式细则，未改动任何业务代码。
