# Linguaverse 接 Supabase 操作手册

「今日任务」已经不再读取静态 `assets/data/daily.json`，改为读写 Supabase。
本文件说明：需要你手动执行什么、执行后怎么验证、出错怎么排查。

- 项目地址：`https://gvpyvgfqrqwvohjqpaqe.supabase.co`
- 浏览器端 key（publishable，可公开）：`sb_publishable_-zdJYJBb9fEfc6B1JoawsA_KxknxYqX`
- 权限完全由数据库 RLS 策略控制，详见 `assets/data/schema.sql` 里的注释。

---

## 一、需要你手动执行的步骤

### 1. 打开 SQL Editor

Supabase Dashboard → 选择项目 → 左侧 **SQL Editor** → **New query**。

### 2. 执行建表脚本

把 `assets/data/schema.sql` 的全部内容粘贴进去，点击 **Run**（或 Ctrl/Cmd + Enter）。

它会：

1. 建 `vocab`、`plan`、`daily_task`、`attempts` 四张表；
2. 建 `vocab.next_review_at`、`vocab.status`、`attempts.date`、`daily_task.date` 四个索引；
3. 开启四张表的 RLS，并创建 anon 角色的读写策略；
4. 最后执行一条统计查询，正常情况下返回一行四个 0。

脚本可重复执行（`create table if not exists`、`drop policy if exists`），改坏了重跑不会报「已存在」。

### 3. 执行种子数据

新建一个 query，粘贴 `assets/data/seed.sql` 全部内容并 **Run**。

- 写入 batch 1 的 100 个专升本核心词；
- 使用 `insert ... on conflict (word) do nothing`，重复执行不会产生重复单词；
- 最后一条 `select count(*) ... where batch = 1` 应返回 **100**。

### 4. 刷新 API 缓存（一般不需要）

PostgREST 偶尔会缓存旧表结构。如果 REST 仍报「找不到表」，在 Dashboard → **Settings → API → Restart server**（或等待几十秒）后再试。

---

## 二、执行后的自检

### 方式 A：SQL Editor

```sql
select count(*) as vocab_rows from public.vocab;        -- 期望 100
select count(*) as plan_rows from public.plan;          -- 期望 0（前端暂未使用）
select count(*) as daily_task_rows from public.daily_task; -- 期望 0
select count(*) as attempts_rows from public.attempts;  -- 期望 0
```

### 方式 B：REST 接口（推荐）

`apikey` 必须放在请求头里，直接在浏览器地址栏打开会因为没带头而返回 401。

```bash
BASE=https://gvpyvgfqrqwvohjqpaqe.supabase.co/rest/v1
KEY=sb_publishable_-zdJYJBb9fEfc6B1JoawsA_KxknxYqX

# 应该返回 200 + 一个 JSON 数组（affect / abandon 等）
curl -s "$BASE/vocab?select=word,meaning&limit=3" \
  -H "apikey: $KEY" -H "Authorization: Bearer $KEY"

# 应该返回 200 + []
curl -s "$BASE/daily_task?select=*" \
  -H "apikey: $KEY" -H "Authorization: Bearer $KEY"
```

> **建表前访问会 404，这是正常的。** 此时响应体大致是
> `{"code":"PGRST205","message":"Could not find the table 'public.vocab' in the schema cache"}`
> —— 说明 REST 服务是通的，只是表还没建。执行完 `schema.sql` 后应变成 200。
>
> 如果建表后仍然是 404，通常是 schema cache 没刷新，见上一节第 4 步。

### 方式 C：前端页面

```bash
cd /workspace/linguaverse
python3 -m http.server 8000
```

浏览器打开 `http://localhost:8000/`，登录演示账号后进入「今日」页（`#/daily`）：

1. 第一次进入会自动在 `daily_task` 插入今天的一条记录；
2. DevTools → Network 应看到对 `.../rest/v1/daily_task`、`.../rest/v1/vocab` 的请求；
3. 答一道题后，`attempts` 会新增一行，对应 `vocab` 行的 `times_seen`、`last_result`、`status`、`next_review_at` 会变化；
4. 刷新页面，已答过的题应保持「已答」状态（数据来自 `attempts`）。

> 本项目注册了 Service Worker。如果页面还是旧代码，先在 DevTools → Application → Service Workers 点 **Update / Unregister**，或强制刷新（Ctrl/Cmd + Shift + R）。缓存版本号已升级为 `lingua-v5-20261208`。

---

## 三、数据流与复习规则

### 进入「今日」页

1. 按本地日期（`YYYY-MM-DD`）查 `daily_task.date`；
2. 没有就现场生成：
   - 复习词：`status != 'new'` 且 `next_review_at <= now()`，按到期时间升序，最多 **3** 个；
   - 新词：`status = 'new'`，按 `batch, id` 升序，最多 **5** 个；
   - 写入 `daily_task`（`word_ids` 为数组，`date` 唯一）；
3. 题目由当天单词在浏览器端生成（词义选择 / 英文选择 / 用法填空），同一批单词每次生成结果一致，刷新不会换题。

### 答题后

`attempts` 记录一条流水（`word_id + date + question_type` 唯一，重复提交可安全忽略），同时更新 `vocab`：

| 情况 | status | next_review_at |
| --- | --- | --- |
| 答错 | `reviewing` | 明天 0 点 |
| 第一次答对 | `reviewing` | +2 天 |
| 连对两次（刚掌握） | `mastered` | +3 天（巩固一次） |
| 已掌握再答对 | `mastered` | +30 天（回炉周期） |

> 「连对两次」用上一次的 `last_result` 判断，不需要额外字段。

### 离线兜底

- 每次答题先写 `localStorage`（原有逻辑保留）；
- Supabase 写入失败时，答题会进入本地队列 `linguaverse.supabase.pending.v1`，下次进入「今日」页自动补传；
- 今日计划本身也会缓存到 `linguaverse.daily.plan.v1`，断网时展示当天最后一次成功加载的内容；
- 再退一步才使用内置 `assets/data/daily.json`（仅作示例兜底，答这种题不会写数据库）。

---

## 四、常见错误排查

| 现象 | 原因 | 处理 |
| --- | --- | --- |
| REST 返回 `401` / `No API key found in request` | 请求头缺 `apikey`，或 key 复制错 | 用文档里的 curl，确认 `apikey` 与 `Authorization: Bearer` 都带上 |
| REST 返回 `404` + `PGRST205` | 表还没建 / schema cache 未刷新 | 先执行 `schema.sql`；仍不行重启 API 或等一会儿 |
| REST 返回 `401` + `Invalid API key` | key 不是这个项目的 publishable key，或已被轮换 | 在 Settings → API 重新复制 publishable key，同步改 `assets/js/supa.js` |
| `permission denied for table ...`（42501） | 表级权限或 RLS 策略缺失 | 重跑 `schema.sql` 的 RLS / grant 部分 |
| `new row violates row-level security policy` | anon 角色没有对应 INSERT/UPDATE 策略 | 确认 `daily_task` 有 insert/update 策略，`attempts` 有 insert 策略 |
| `column ... does not exist`（PGRST204） | 之前建过旧版表，`create table if not exists` 不会补列 | 在 SQL Editor 里 drop 四张表后重跑 `schema.sql`（会清空数据） |
| `duplicate key value violates unique constraint` | 插入时没匹配到唯一约束的 `on_conflict` | 本项目已用 `on_conflict=date` / `on_conflict=word_id,date,question_type`，若手动改代码请保留 |
| 页面提示「云端暂时不可用」并显示缓存 | 网络、代理、CORS 或表未建 | 看控制台报错；本地务必用 `http://` 打开，别用 `file://` |
| 每日任务生成了但 `word_ids` 为空 | `seed.sql` 没执行 | 执行 `seed.sql`，确认 `vocab` 有 100 行 |
| 刷新后答题记录丢失 | `attempts` 的 date 与本地日期不一致（跨时区） | `date` 用的是浏览器本地日期；电脑时区变化会导致跨天，属预期 |
| 改了 JS 但页面没生效 | Service Worker 缓存 | 注销 SW 或强制刷新 |

---

## 五、安全说明（为什么 RLS 这样放开）

- 前端只使用 publishable key，它本来就设计为可公开；**不要把 `service_role` key 放进浏览器**。
- 这是一个个人单用户应用，没有接 Supabase Auth，所以策略直接对 `anon` 放开：
  - `vocab`：读 + 更新（答题要改复习状态）；
  - `plan`：只读；
  - `daily_task`：读 + 插入（当天任务由前端按规则生成）+ 更新 `completed`；
  - `attempts`：插入 + 读（刷新后恢复已答状态）。
- 代价是：任何同时知道项目 URL 和 key 的人都能读写这几张表。数据是学习记录、不含敏感信息，对个人工具可接受。
- 以后若要多人使用：给每张表加 `user_id uuid`，接入 Supabase Auth，并把策略改成 `using (auth.uid() = user_id)`；同时禁止匿名插入。
- 注意：RLS 是行级权限，不能只允许更新某一列。`daily_task` 的 update 策略放开到整行，前端只改 `completed` 和任务生成相关字段。

---

## 六、本次改动与验证情况

改动文件：

- 新增 `assets/data/schema.sql`
- 新增 `assets/data/seed.sql`
- 新增 `assets/js/supa.js`（Supabase 地址/key、REST 封装、每日任务生成、答题写回、离线补传）
- 修改 `assets/js/views.js`（daily 页数据层换成 Supabase，保留视觉与交互）
- 修改 `index.html`（引入 supa.js）
- 修改 `sw.js`（缓存列表加入 supa.js，版本号升到 v5）
- 新增本文件 `SUPABASE_SETUP.md`

已验证：

- `supa.js`、`views.js`、`sw.js` 通过 Node 语法检查；
- 用 PostgREST 形态的本地 mock 跑通完整流程（17 项断言全部通过）：生成 3 复习 + 5 新词、题目数量与选项、同日不重复建任务、答对/连对/掌握 30 天回炉/答错、刷新后从 `attempts` 恢复答题状态；
- 用无头 Chrome 打开真实页面，并把 `/rest/v1/*` 请求指到 mock：登录 → 今日页成功显示 8 道题（3 复习 + 5 新词）→ 答题触发 `attempts` 写入与 `vocab` 更新 → 刷新后答题状态保留，页面无 JS 报错；
- 两个 SQL 文件通过 `pglast`（PostgreSQL 语法解析器）解析。

**尚无法验证：**

- 当前执行环境禁止访问外网（访问 `gvpyvgfqrqwvohjqpaqe.supabase.co` 时代理在 TLS 握手阶段断开），因此**还没有用真实 key 调通线上 REST**，也没有在真实数据库上跑过 RLS 策略。请按上面的「自检」执行后确认。
- 未部署线上站点（按要求）。
