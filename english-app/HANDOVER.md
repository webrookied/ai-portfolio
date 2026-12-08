# english-app 交接说明

## 一、这是什么

一个纯静态 PWA（原生 JS + hash 路由，无构建步骤、无框架），英语单词学习站，项目内部代号 **LINGUA · 语灵纪元**。

- 入口：`index.html`，路由形如 `#/home`、`#/daily`。
- 本次新增的重点页面是 `#/daily`「今日任务」：每天先复习到期单词，再学新词，最后做一组小测。
- 线上地址（静态版已部署）：<https://37n3thh5kyh0culsjhh.traesite.cn/>

目录已按“去套娃”方式解压：zip 顶层 `linguaverse/` 的内容直接放在 `english-app/` 下，因此没有 `english-app/linguaverse/` 这一层。

## 二、当前进度

- 静态版已上线，线上打开与页面交互验证通过。
- Supabase 数据层代码已写完（`assets/js/supa.js` + `assets/data/schema.sql` + `assets/data/seed.sql`，并已接入 `views.js` 的 daily 页）。
- **但还没有接真实数据库**：开发环境无外网，未能用真实 key 调通线上 REST，也未在真实库上验证过 RLS 策略。用本地 mock（PostgREST 形态）跑通过完整流程，属于“代码可用，待真实库联调”。

## 三、待办（按顺序）

详细步骤、错误码对照、数据流与复习规则都在 [`SUPABASE_SETUP.md`](./SUPABASE_SETUP.md)，这里只列顺序和关键命令。

### 1. 在 Supabase SQL Editor 执行建表脚本

打开 Supabase Dashboard → 项目 → **SQL Editor** → New query，整段粘贴并执行 `assets/data/schema.sql`。

- 建 `vocab`、`plan`、`daily_task`、`attempts` 四张表 + 4 个索引；
- 开启 RLS 并创建 anon 读写策略；
- 脚本可重复执行；
- 末尾统计查询应返回 `vocab_rows=0, plan_rows=0, daily_task_rows=0, attempts_rows=0`。

### 2. 执行种子数据

新建 query，执行 `assets/data/seed.sql`。

- 写入 batch 1 的 100 个专升本核心词；
- `on conflict (word) do nothing`，可重复执行；
- 末尾 `select count(*) ... where batch = 1` 应返回 **100**。

### 3. 用 REST 接口自检

`apikey` 必须放在请求头里，直接浏览器打开会 401。

```bash
BASE=https://gvpyvgfqrqwvohjqpaqe.supabase.co/rest/v1
KEY=sb_publishable_-zdJYJBb9fEfc6B1JoawsA_KxknxYqX

# 期望 200 + 单词数组（affect / maintain 等）
curl -s "$BASE/vocab?select=word,meaning&limit=3" \
  -H "apikey: $KEY" -H "Authorization: Bearer $KEY"

# 期望 200 + []
curl -s "$BASE/daily_task?select=*" \
  -H "apikey: $KEY" -H "Authorization: Bearer $KEY"
```

- 建表前返回 `404 + PGRST205` 是正常的（表还没建）；
- 建表后仍 404 → 多半是 PostgREST schema cache 未刷新，Dashboard → Settings → API → Restart server，或稍等再试；
- 401/`No API key found` → 请求头漏了 `apikey` 或 key 复制错。

### 4. 本地起服务验证 `#/daily` 能读写数据库

```bash
cd english-app
python -m http.server 8000
```

浏览器打开 <http://localhost:8000/#/daily>（必须用 `http://`，不能 `file://`）。进入后检查：

1. 首次进入会往 `daily_task` 插入当天一条记录（3 个到期复习词 + 5 个新词）；
2. DevTools → Network 能看到 `.../rest/v1/daily_task`、`.../rest/v1/vocab`、`.../rest/v1/attempts` 请求；
3. 答一道题后 `attempts` 新增一行，对应 `vocab` 行的 `times_seen`、`last_result`、`status`、`next_review_at` 变化；
4. 刷新页面，已答题目保持“已答”状态（从 `attempts` 恢复）。

注意 Service Worker 缓存：改了 JS 但页面没生效时，在 DevTools → Application → Service Workers 点 Update/Unregister，或 `Ctrl/Cmd + Shift + R` 强制刷新（当前缓存版本 `lingua-v5-20261208`）。

### 5. 确认无误后重新部署站点

以上全部通过后，把 `english-app/` 目录重新部署到 <https://37n3thh5kyh0culsjhh.traesite.cn/>。部署内容仍是纯静态文件，无需构建。

## 四、关键文件说明

| 文件 | 作用 |
| --- | --- |
| `assets/js/supa.js` | Supabase 数据层。集中存放项目 URL 与 publishable key；封装 REST 读写；负责今日任务生成（3 复习 + 5 新词，`daily_task.date` 唯一）、题目生成（同一批词每次结果一致）、答题写回（`attempts` + 按规则更新 `vocab` 复习状态）、失败入队与下次补传。其他模块统一走 `window.Supa`，不要另拼 URL/key。 |
| `assets/js/views.js` | 视图层。`#/daily` 页在这里：`V.daily` / `V.bindDaily`，数据优先走 Supabase，失败时退回本地缓存 `linguaverse.daily.plan.v1`，再退回静态 `assets/data/daily.json`；答题交互与渲染也在这里。 |
| `assets/js/store.js` | 本地状态（localStorage，key `linguaverse.db.v1`）。保存用户资料、经验、课程进度，以及每日答题记录 `daily`（答题先写本地，保证离线可用）。 |
| `assets/data/schema.sql` | 建表 + 索引 + RLS + 表级授权 + 自检查询，可重复执行。权限设计说明在文件注释里。 |
| `assets/data/seed.sql` | batch 1 的 100 个单词种子数据，可重复执行。 |
| `sw.js` | Service Worker，network-first + 全量离线兜底。缓存版本号 `lingua-v5-20261208`，**每次改静态资源后要升版本号**，否则老用户可能继续用旧缓存。 |
| `index.html` | 单页入口，按顺序加载 `icons.js` → `data.js` → `store.js` → `supa.js` → `ui.js` → `views.js` → `lesson.js` → `app.js`，并注册 SW。 |
| `assets/data/daily.json` | 仅有示例数据，作为数据库/网络都不可用时的最后兜底；答这种题不会写数据库。 |
| `SUPABASE_SETUP.md` | 接库的完整操作手册：执行步骤、自检、数据流与复习规则、错误排查、安全说明。**以该文件为准**；其中“本地验证”里的 `cd /workspace/linguaverse` 是原开发环境路径，本地请按本仓库的 `english-app` 路径执行。 |

## 五、已知限制

- **纯前端 + publishable key**：浏览器里放的是可公开的 publishable key，权限完全靠数据库 RLS。当前是个人单用户应用，策略直接对 `anon` 放开，任何知道项目 URL + key 的人都能读写这四张表（数据是学习记录，不敏感，可接受）。不要在前端放 `service_role` key。
- **答题进度跟浏览器绑定**：未接 Supabase Auth，`attempts` 没有 `user_id`；本地还依赖 localStorage。换浏览器/清缓存后，本地视图状态会丢（数据库里的流水仍在）。
- **跨设备同步未做**：换设备看不到同一份复习状态；要支持多设备/多用户，需加 `user_id` 并接入 Supabase Auth，把策略改成 `auth.uid() = user_id`。
- 日期使用浏览器本地时区（`YYYY-MM-DD`），跨时区或改系统时间会出现“跨天”，属预期。
- 当前只有 batch 1 的 100 个词，后续批次需要补种子/入库。
- `plan` 表已建但前端暂未使用。
- 真实库联调、RLS 实测、线上部署验证仍待完成（见“待办”）。

## 六、数据来自哪里

- 每天 **22:00** 有一个定时任务生成当天的学习内容。
- 之前的做法是把结果写成静态文件 `assets/data/daily.json`，由前端直接读取。
- 现在改为写入数据库（`vocab` / `daily_task`，答题流水写 `attempts`），前端通过 Supabase REST 读取。该定时任务的 prompt 已同步更新。
- 前端保留三级兜底：Supabase → 当天本地缓存 → 内置 `daily.json`（仅示例）。

> 备注：`SUPABASE_SETUP.md` 末尾写的“未部署线上站点”是当时状态，现已部署到 <https://37n3thh5kyh0culsjhh.traesite.cn/>。
