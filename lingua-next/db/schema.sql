-- ============================================================
-- LINGUA · 语灵纪元 — Supabase 建表脚本（v2：多用户 + 后端代持密钥）
-- 用法：在 Supabase Dashboard → SQL Editor 中整段执行本文件
-- 可重复执行（create ... if not exists / drop policy if exists / or replace）
-- ------------------------------------------------------------
-- 相对旧版 schema.sql 的关键变更：
--   1. 拆表：旧 vocab 把「全局内容」和「每用户进度」混在一张表，任何用户改
--      status 都会污染全站词库。现拆为 vocab（内容，只读共享）+ word_progress（进度）。
--   2. 多用户：word_progress / daily_task / attempts 均带 user_id → auth.users。
--   3. 原子写回：新增 record_attempt() 函数，把「插流水」和「改复习状态」收进
--      一条语句级事务，彻底消除旧版 supa.js submitAnswer 的分叉（流水被
--      ignore-duplicates 静默丢弃、applyVocab 却无条件执行 → times_seen 与流水永久不一致）。
--   4. RLS：全部改为 auth.uid() = user_id；vocab 对匿名只读，杜绝旧版
--      "anon can update vocab" 这条可被任意访客写入并广播的通路。
--   5. 日期归一：到期时间统一归一到用户本地日期的 00:00（旧版 isoToday /
--      plusDaysIso / tomorrowIso 混用本地日与 UTC，UTC+8 下到期漂移最多一天）。
--   6. 去掉 plan 表：旧版建了但前端完全没用，不留死结构。
--   7. 去掉冗余索引：旧版 daily_task_date_idx 与 date 的 unique 约束重复。
-- ============================================================

-- ------------------------------------------------------------
-- -1. 一次性迁移：旧版单用户库 → v2 结构
--     仅在检测到旧表形状时生效，在纯新库上是 no-op，可放心重复执行。
--     进度数据（attempts / daily_task / plan）按「干净重来」约定直接弃用；
--     vocab 的内容列（word/pos/ipa/meaning/example/batch）在末尾搬入新表。
--     注意：执行本脚本后，旧版静态站对云端同步的功能即失效（预期行为）。
-- ------------------------------------------------------------
do $$
begin
  -- 旧 attempts：无 user_id、用 date 列 → 整表弃用，由本脚本重建
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'attempts'
                and column_name = 'date') then
    drop table public.attempts;
  end if;

  -- 旧 daily_task：date 全局唯一（无 user_id）→ 整表弃用，由本脚本重建
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'daily_task'
                and column_name = 'date') then
    drop table public.daily_task;
  end if;

  -- 旧 plan：前端从未使用 → 删除
  drop table if exists public.plan;

  -- 旧 vocab：bigint 主键且混装进度列 → 改名让位给新表，稍后搬运内容
  if exists (select 1 from information_schema.columns
              where table_schema = 'public' and table_name = 'vocab'
                and column_name = 'status') then
    execute 'alter table public.vocab rename to vocab_legacy';
  end if;
end $$;

-- ------------------------------------------------------------
-- 0. 依赖与时区工具
-- ------------------------------------------------------------
create extension if not exists "pgcrypto" with schema extensions;

-- 把客户端传来的时区名收敛成 PostgreSQL 真正认识的名字，非法值退回 UTC。
-- 客户端输入的时区不可信（`at time zone 'garbage'` 会直接抛错），必须在此兜住。
create or replace function public.normalize_tz(p_tz text)
returns text
language sql
stable
set search_path = public
as $$
  select case
    when p_tz is null or btrim(p_tz) = '' then 'UTC'
    when exists (select 1 from pg_timezone_names tzn where tzn.name = p_tz) then p_tz
    else 'UTC'
  end;
$$;

comment on function public.normalize_tz is '校验时区名是否在 pg_timezone_names 中，非法则退回 UTC';

-- 把「某时区的第 N 天后」算成一个绝对时刻（该地本地 00:00）。
-- 例：due_at('2026-12-09', 1, 'Asia/Shanghai') = 2026-12-10T00:00:00+08:00
create or replace function public.due_at(
  p_from  date,
  p_days  integer,
  p_tz    text
) returns timestamptz
language sql
stable
set search_path = public
as $$
  select ((p_from + p_days)::timestamp at time zone public.normalize_tz(p_tz));
$$;

comment on function public.due_at is '把「p_from + p_days 天」解析成该时区本地午夜的绝对时刻，避免 UTC/本地日混用造成的到期漂移';

-- 用户视角的「今天」
create or replace function public.local_today(p_tz text)
returns date
language sql
stable
set search_path = public
as $$
  select (now() at time zone public.normalize_tz(p_tz))::date;
$$;

-- ------------------------------------------------------------
-- 1. vocab：词库内容表（全站共享，任何用户都不得写入）
-- ------------------------------------------------------------
create table if not exists public.vocab (
  id         integer generated always as identity primary key,
  word       text   not null unique check (length(btrim(word)) > 0),
  pos        text,
  ipa        text,
  meaning    text   not null check (length(btrim(meaning)) > 0),
  example    text,
  batch      integer not null default 1 check (batch >= 1),
  created_at timestamptz not null default now()
);

comment on table public.vocab is '词库内容（全局共享、只读）。复习状态不在本表，见 word_progress';

create index if not exists vocab_batch_id_idx on public.vocab (batch, id);

-- ------------------------------------------------------------
-- 2. word_progress：每用户每题的复习进度
-- ------------------------------------------------------------
create table if not exists public.word_progress (
  user_id        uuid        not null references auth.users (id) on delete cascade,
  word_id        integer     not null references public.vocab (id) on delete cascade,
  status         text        not null default 'new'
                 check (status in ('new', 'reviewing', 'mastered')),
  times_seen     integer     not null default 0 check (times_seen >= 0),
  last_result    text        check (last_result in ('correct', 'wrong')),
  next_review_at timestamptz not null default now(),
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  primary key (user_id, word_id)
);

comment on table public.word_progress is '用户×单词 的复习进度；status=new 表示从未答过';

-- 挑复习词的主查询路径：(user_id, status, next_review_at)
create index if not exists word_progress_review_idx
  on public.word_progress (user_id, status, next_review_at);

-- ------------------------------------------------------------
-- 3. daily_task：每日任务（一天一条，按用户隔离）
-- ------------------------------------------------------------
create table if not exists public.daily_task (
  id         integer generated always as identity primary key,
  user_id    uuid        not null references auth.users (id) on delete cascade,
  task_date  date        not null,
  tz         text        not null default 'UTC',
  batch      integer     not null default 1 check (batch >= 1),
  word_ids   integer[]   not null default '{}',
  -- word_ids 的前 review_count 个是复习词，其余是新词（拼装顺序见 get_daily_task）。
  -- 这个边界必须由数据库记录：调用方按「前 REVIEW_LIMIT 个」猜的话，
  -- 复习词不足 3 个时会把新词误标成复习词，全新用户更是前 3 个新词全标错。
  review_count integer   not null default 0,
  completed  boolean     not null default false,
  created_at timestamptz not null default now(),
  constraint daily_task_user_date_key unique (user_id, task_date)
);

-- 表已存在时 create table if not exists 不会补列，这里显式补齐（幂等）
alter table public.daily_task add column if not exists review_count integer not null default 0;

comment on table public.daily_task is '每日任务：word_ids 记录当天挑出的复习词与新词；unique(user_id, task_date) 保证每人每天一条';

-- ------------------------------------------------------------
-- 4. attempts：答题流水（按用户隔离）
-- ------------------------------------------------------------
create table if not exists public.attempts (
  id            integer     generated always as identity primary key,
  user_id       uuid        not null references auth.users (id) on delete cascade,
  word_id       integer     not null references public.vocab (id) on delete cascade,
  task_date     date        not null,
  -- V4：题型 3 → 4，追加 spell（看义拼写）。历史三值不变，无需回填。
  question_type text        not null check (question_type in ('choice', 'reverse', 'usage', 'spell')),
  is_correct    boolean     not null,
  answered_at   timestamptz not null default now(),
  -- 每人每天每道「题」只留一条。题目身份 = (word_id, question_type)，
  -- 不再绑定题干文案（旧版 key = type + '::' + prompt，改词义即丢进度）。
  constraint attempts_user_word_date_type_key unique (user_id, word_id, task_date, question_type)
);

comment on table public.attempts is '答题流水：同用户同日同词同题型只保留首答';

-- V4 枚举扩展（幂等）：表已存在时 create table if not exists 不会改既有 CHECK，
-- 这里显式重建约束，保证「重跑本文件即可把三值库升级为四值库」。
-- 迁移与回滚脚本见 db/migrations/。
alter table public.attempts drop constraint if exists attempts_question_type_check;
alter table public.attempts
  add constraint attempts_question_type_check
  check (question_type in ('choice', 'reverse', 'usage', 'spell'));

create index if not exists attempts_user_date_idx on public.attempts (user_id, task_date);

-- ------------------------------------------------------------
-- 5. 行级安全
--    注意：即使 API 路由已经从会话里取 user_id 做了过滤，RLS 仍是最后一道
--    防线——它保证「忘加 where user_id」这类 bug 不会变成越权读写。
-- ------------------------------------------------------------
alter table public.vocab        enable row level security;
alter table public.word_progress enable row level security;
alter table public.daily_task   enable row level security;
alter table public.attempts     enable row level security;

-- 强制启用所有者自身的 RLS（否则表所有者绕过策略）
alter table public.word_progress force row level security;
alter table public.daily_task    force row level security;
alter table public.attempts      force row level security;

-- ---- vocab：任何人可读，无人可写（内容更新只走受控的导入流程）----
drop policy if exists "vocab read for anon"         on public.vocab;
create policy "vocab read for anon"
  on public.vocab for select to anon using (true);

drop policy if exists "vocab read for authenticated" on public.vocab;
create policy "vocab read for authenticated"
  on public.vocab for select to authenticated using (true);

-- ---- word_progress：仅本人 ----
drop policy if exists "word_progress owner select" on public.word_progress;
create policy "word_progress owner select"
  on public.word_progress for select to authenticated using (user_id = auth.uid());

drop policy if exists "word_progress owner insert" on public.word_progress;
create policy "word_progress owner insert"
  on public.word_progress for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "word_progress owner update" on public.word_progress;
create policy "word_progress owner update"
  on public.word_progress for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "word_progress owner delete" on public.word_progress;
create policy "word_progress owner delete"
  on public.word_progress for delete to authenticated using (user_id = auth.uid());

-- ---- daily_task：仅本人 ----
drop policy if exists "daily_task owner select" on public.daily_task;
create policy "daily_task owner select"
  on public.daily_task for select to authenticated using (user_id = auth.uid());

drop policy if exists "daily_task owner insert" on public.daily_task;
create policy "daily_task owner insert"
  on public.daily_task for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "daily_task owner update" on public.daily_task;
create policy "daily_task owner update"
  on public.daily_task for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- ---- attempts：仅本人；只允许插入与读取（流水不可改写，保证统计可信）----
drop policy if exists "attempts owner select" on public.attempts;
create policy "attempts owner select"
  on public.attempts for select to authenticated using (user_id = auth.uid());

drop policy if exists "attempts owner insert" on public.attempts;
create policy "attempts owner insert"
  on public.attempts for insert to authenticated with check (user_id = auth.uid());

-- ------------------------------------------------------------
-- 6. get_daily_task：取或原子地生成当天任务
--    旧版是「先 select、没有就挑词再 insert」，两个标签页会各自生成一条并
--    互相覆盖。这里靠 unique(user_id, task_date) + on conflict do nothing
--    收敛为一条记录，挑词规则本身是确定性的（按 next_review_at / batch,id 排序）。
--    SECURITY INVOKER：以调用者身份执行，RLS 自动生效，天然不可能跨用户。
-- ------------------------------------------------------------
create or replace function public.get_daily_task(
  p_tz            text    default 'UTC',
  p_review_limit  integer default 3,
  p_fresh_limit   integer default 5
) returns public.daily_task
language plpgsql
volatile
security invoker
set search_path = public
as $$
declare
  v_uid   uuid := auth.uid();
  v_tz    text;
  v_today date;
  v_task  public.daily_task;
  v_ids   integer[];
  v_batch integer;
  v_review_count integer;
begin
  if v_uid is null then
    raise exception '需要登录' using errcode = '42501';
  end if;

  v_tz := public.normalize_tz(p_tz);
  v_today := public.local_today(v_tz);

  select * into v_task
    from public.daily_task
   where user_id = v_uid and task_date = v_today;

  if found then
    return v_task;
  end if;

  -- 复习词：已有进度、非 new、且已到期
  with review as (
    select wp.word_id, null::integer as batch, 0 as ord
      from public.word_progress wp
     where wp.user_id = v_uid
       and wp.status <> 'new'
       and wp.next_review_at <= now()
     order by wp.next_review_at asc, wp.word_id asc
     limit greatest(coalesce(p_review_limit, 3), 0)
  ), fresh as (
    select v.id as word_id, v.batch, 1 as ord
      from public.vocab v
     where not exists (
       select 1 from public.word_progress wp
        where wp.user_id = v_uid and wp.word_id = v.id
     )
     order by v.batch asc, v.id asc
     limit greatest(coalesce(p_fresh_limit, 5), 0)
  ), picked as (
    select word_id, batch, ord from review
    union all
    select word_id, batch, ord from fresh
  )
  select coalesce(array_agg(word_id order by ord, word_id), '{}'::integer[]),
         coalesce(min(batch) filter (where ord = 1), 1),
         coalesce(count(*) filter (where ord = 0), 0)
    into v_ids, v_batch, v_review_count
    from picked;

  insert into public.daily_task (user_id, task_date, tz, batch, word_ids, review_count)
  values (v_uid, v_today, v_tz, v_batch, v_ids, v_review_count)
  on conflict on constraint daily_task_user_date_key do nothing;

  select * into v_task
    from public.daily_task
   where user_id = v_uid and task_date = v_today;

  if not found then
    raise exception '今日任务创建失败';
  end if;

  return v_task;
end;
$$;

comment on function public.get_daily_task is '原子地取/建当天任务：复习词最多 3 个（到期），新词最多 5 个；并发标签页靠 unique 约束收敛为一条';

-- ------------------------------------------------------------
-- 7. record_attempt：一条 RPC 完成「写流水 + 改复习状态」
--    这是本次迁移最硬的一条修复：
--      · 流水插入用 on conflict do nothing + GET DIAGNOSTICS 判断是否首答；
--      · 非首答直接回读现状返回，绝不重复累加 times_seen；
--      · 首答时先 select ... for update 锁住进度行，消除旧版
--        「SELECT * → JS 算 patch → PATCH」的非原子读改写（多标签页丢更新）。
--    复习规则（沿用旧版语义，只修日期归一）：
--      答错               → reviewing，次日 00:00
--      连对两次（首次掌握）→ mastered，+3 天
--      已 mastered 再答对  → mastered，+30 天
--      单次答对           → reviewing，+2 天
-- ------------------------------------------------------------
create or replace function public.record_attempt(
  p_word_id       integer,
  p_question_type text,
  p_is_correct    boolean,
  p_tz            text default 'UTC'
) returns table (
  recorded       boolean,
  task_date      date,
  status         text,
  times_seen     integer,
  next_review_at timestamptz
)
language plpgsql
volatile
security invoker
set search_path = public
as $$
declare
  v_uid       uuid := auth.uid();
  v_tz        text;
  v_today     date;
  v_inserted  integer;
  v_prog      public.word_progress%rowtype;
  v_new_status text;
  v_new_next   timestamptz;
begin
  if v_uid is null then
    raise exception '需要登录' using errcode = '42501';
  end if;

  if p_word_id is null or p_word_id <= 0 then
    raise exception 'word_id 非法' using errcode = '22023';
  end if;

  if p_question_type is null
     or p_question_type not in ('choice', 'reverse', 'usage', 'spell') then
    raise exception 'question_type 非法: %', p_question_type using errcode = '22023';
  end if;

  v_tz    := public.normalize_tz(p_tz);
  v_today := public.local_today(v_tz);

  -- 题目身份 = (user, word, date, type)，与题干文案无关
  insert into public.attempts (user_id, word_id, task_date, question_type, is_correct)
  values (v_uid, p_word_id, v_today, p_question_type, p_is_correct)
  on conflict on constraint attempts_user_word_date_type_key do nothing;

  -- row_count 是 bigint，必须先落到整型变量再判断（不能赋给 boolean）
  get diagnostics v_inserted = row_count;

  -- 确保进度行存在，然后加行锁读取（同一事务内，避免并发丢更新）
  insert into public.word_progress (user_id, word_id)
  values (v_uid, p_word_id)
  on conflict on constraint word_progress_pkey do nothing;

  select * into v_prog
    from public.word_progress
   where user_id = v_uid and word_id = p_word_id
   for update;

  if v_inserted = 0 then
    -- 重复提交（离线补传、双击、重放）：只回读现状，不改任何统计
    return query select
      false,
      v_today,
      v_prog.status,
      v_prog.times_seen,
      v_prog.next_review_at;
    return;
  end if;

  if not p_is_correct then
    v_new_status := 'reviewing';
    v_new_next   := public.due_at(v_today, 1, v_tz);
  elsif v_prog.last_result = 'correct' then
    v_new_status := 'mastered';
    v_new_next   := public.due_at(v_today, case when v_prog.status = 'mastered' then 30 else 3 end, v_tz);
  elsif v_prog.status = 'mastered' then
    v_new_status := 'mastered';
    v_new_next   := public.due_at(v_today, 30, v_tz);
  else
    v_new_status := 'reviewing';
    v_new_next   := public.due_at(v_today, 2, v_tz);
  end if;

  update public.word_progress wp
     set status         = v_new_status,
         times_seen     = wp.times_seen + 1,
         last_result    = case when p_is_correct then 'correct' else 'wrong' end,
         next_review_at = v_new_next,
         updated_at     = now()
   where wp.user_id = v_uid and wp.word_id = p_word_id
   returning wp.status, wp.times_seen, wp.next_review_at
     into v_new_status, v_prog.times_seen, v_new_next;

  return query select
    true,
    v_today,
    v_new_status,
    v_prog.times_seen,
    v_new_next;
end;
$$;

comment on function public.record_attempt is '原子写入答题流水并更新复习进度；重复提交幂等（recorded=false），不会重复计数';

-- ------------------------------------------------------------
-- 8. mark_daily_completed：当天题目全部作答后标记完成
-- ------------------------------------------------------------
create or replace function public.mark_daily_completed(p_tz text default 'UTC')
returns boolean
language sql
volatile
security invoker
set search_path = public
as $$
  update public.daily_task
     set completed = true
   where user_id = auth.uid()
     and task_date = public.local_today(p_tz)
     and completed = false
  returning true;
$$;

comment on function public.mark_daily_completed is '把当天任务标记为已完成；幂等，返回本次是否真的发生了变更';

-- ------------------------------------------------------------
-- 9. 表级权限
--    默认收紧：先撤销，再按需授予。旧版把 vocab 的 update 授予 anon 是漏洞源头。
-- ------------------------------------------------------------
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;

grant usage on schema public to anon, authenticated;

grant select on public.vocab to anon, authenticated;

grant select, insert, update, delete on public.word_progress to authenticated;
grant select, insert, update         on public.daily_task    to authenticated;
grant select, insert                 on public.attempts      to authenticated;

grant usage, select on all sequences in schema public to authenticated;

grant execute on function public.normalize_tz(text)                    to authenticated;
grant execute on function public.due_at(date, integer, text)           to authenticated;
grant execute on function public.local_today(text)                     to authenticated;
grant execute on function public.get_daily_task(text, integer, integer) to authenticated;
grant execute on function public.record_attempt(integer, text, boolean, text) to authenticated;
grant execute on function public.mark_daily_completed(text)            to authenticated;

-- 未来新建的表/序列自动带上授权（旧版 `grant ... on all sequences` 只对
-- 执行时刻已存在的序列生效，后续建表会漏授权 → 这里补默认权限）
alter default privileges in schema public grant usage, select on sequences to authenticated;

-- ------------------------------------------------------------
-- 9.5 词库内容搬运（配合 §-1）：vocab_legacy → 新 vocab
--     旧表的 id 是 bigint，且引用它的 attempts / daily_task 已在 §-1 整表丢弃，
--     因此无需保留主键、无需 set override system values、无需同步序列，
--     让新表的 identity 从 1 重新分配即可。
--     同样：纯新库上是 no-op，可重复执行。
-- ------------------------------------------------------------
do $$
declare
  v_rows integer := 0;
begin
  if to_regclass('public.vocab_legacy') is null then
    return;
  end if;

  -- 表所有者默认绕过 RLS，这里的读写不受新策略限制。
  -- 旧 meaning 列可空而新表 not null 且要求非空白：空值退回单词本身，
  -- 让缺失释义在界面上显式暴露，而不是静默丢词。
  insert into public.vocab (word, pos, ipa, meaning, example, batch)
  select btrim(l.word)
       , nullif(btrim(coalesce(l.pos, '')), '')
       , nullif(btrim(coalesce(l.ipa, '')), '')
       , coalesce(nullif(btrim(coalesce(l.meaning, '')), ''), btrim(l.word))
       , nullif(btrim(coalesce(l.example, '')), '')
       , coalesce(l.batch, 1)
    from public.vocab_legacy l
   where nullif(btrim(coalesce(l.word, '')), '') is not null
  on conflict (word) do update
     set pos        = excluded.pos
       , ipa        = excluded.ipa
       , meaning    = excluded.meaning
       , example    = excluded.example
       , batch      = excluded.batch;

  get diagnostics v_rows = row_count;

  drop table public.vocab_legacy;

  raise notice 'LINGUA: 从旧词库表搬运/更新了 % 行内容', v_rows;
end $$;

-- ============================================================
-- 10. 自检（执行后应各返回一行统计）
-- ============================================================
select
  (select count(*) from public.vocab)         as vocab_rows,
  (select count(*) from public.word_progress) as word_progress_rows,
  (select count(*) from public.daily_task)    as daily_task_rows,
  (select count(*) from public.attempts)      as attempts_rows;
