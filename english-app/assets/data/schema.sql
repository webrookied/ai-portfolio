-- ============================================================
-- LINGUA · 语灵纪元 — Supabase 建表脚本
-- 用法：在 Supabase Dashboard → SQL Editor 中整段执行本文件
-- 说明：本文件可重复执行（create ... if not exists / drop policy if exists）
-- ============================================================

-- ------------------------------------------------------------
-- 1. vocab：单词表（复习状态也放在这里）
-- ------------------------------------------------------------
create table if not exists public.vocab (
  id             bigint generated always as identity primary key,
  word           text not null unique,
  pos            text,
  ipa            text,
  meaning        text,
  example        text,
  status         text not null default 'new'
                 check (status in ('new', 'reviewing', 'mastered')),
  times_seen     integer not null default 0,
  last_result    text check (last_result in ('correct', 'wrong')),
  next_review_at timestamptz not null default now(),
  batch          integer not null default 1,
  created_at     timestamptz not null default now()
);

comment on table public.vocab is '单词表：status=new 新词 / reviewing 复习中 / mastered 已掌握；next_review_at 到点后进入复习队列';

-- ------------------------------------------------------------
-- 2. plan：批次与学习目标
-- ------------------------------------------------------------
create table if not exists public.plan (
  id            bigint generated always as identity primary key,
  name          text not null,
  total_words   integer not null default 0,
  batch_size    integer not null default 5,
  current_batch integer not null default 1,
  started_at    timestamptz not null default now(),
  created_at    timestamptz not null default now()
);

comment on table public.plan is '学习计划：总词量、每批新词数、当前批次';

-- ------------------------------------------------------------
-- 3. daily_task：每日任务（一天一条）
-- ------------------------------------------------------------
create table if not exists public.daily_task (
  id         bigint generated always as identity primary key,
  date       date not null unique,
  batch      integer not null default 1,
  word_ids   bigint[] not null default '{}',
  completed  boolean not null default false,
  created_at timestamptz not null default now()
);

comment on table public.daily_task is '每日任务：word_ids 记录当天挑出的复习词与新词，date 唯一保证一天只有一条';

-- ------------------------------------------------------------
-- 4. attempts：答题流水
-- ------------------------------------------------------------
create table if not exists public.attempts (
  id            bigint generated always as identity primary key,
  word_id       bigint not null references public.vocab(id) on delete cascade,
  date          date not null default current_date,
  question_type text not null default 'choice',
  is_correct    boolean not null,
  answered_at   timestamptz not null default now(),
  -- 同一天同一道题只记一次，重复提交可安全忽略（离线补传时用）
  constraint attempts_word_date_type_key unique (word_id, date, question_type)
);

comment on table public.attempts is '答题流水：同一天同一单词同一题型只保留一条';

-- ------------------------------------------------------------
-- 5. 索引
-- ------------------------------------------------------------
create index if not exists vocab_next_review_at_idx on public.vocab (next_review_at);
create index if not exists vocab_status_idx        on public.vocab (status);
create index if not exists attempts_date_idx       on public.attempts (date);
create index if not exists daily_task_date_idx     on public.daily_task (date);

-- ============================================================
-- 6. RLS：本应用是「个人单用户」应用
--    浏览器里只放 publishable key（可公开），所有权限都由 RLS 控制。
--    不接入 Supabase Auth，因此策略直接对 anon 角色放开；
--    这也意味着任何拿到站点 URL + key 的人都能读写这几张表。
--    对个人学习工具来说这是可接受的取舍：数据本身不敏感；
--    如果以后要多用户，请加 user_id 列并改用 auth.uid() 限制。
-- ============================================================
alter table public.vocab      enable row level security;
alter table public.plan       enable row level security;
alter table public.daily_task enable row level security;
alter table public.attempts   enable row level security;

-- ---- vocab：读全表；允许更新复习状态（答题后改 status / times_seen / next_review_at）----
drop policy if exists "anon can read vocab"   on public.vocab;
create policy "anon can read vocab"
  on public.vocab for select to anon using (true);

drop policy if exists "anon can update vocab" on public.vocab;
create policy "anon can update vocab"
  on public.vocab for update to anon using (true) with check (true);

-- ---- plan：只读 ----
drop policy if exists "anon can read plan"    on public.plan;
create policy "anon can read plan"
  on public.plan for select to anon using (true);

-- ---- daily_task：读、插入（当天任务由前端按规则生成）、更新 completed ----
drop policy if exists "anon can read daily_task"   on public.daily_task;
create policy "anon can read daily_task"
  on public.daily_task for select to anon using (true);

drop policy if exists "anon can insert daily_task" on public.daily_task;
create policy "anon can insert daily_task"
  on public.daily_task for insert to anon with check (true);

drop policy if exists "anon can update daily_task" on public.daily_task;
create policy "anon can update daily_task"
  on public.daily_task for update to anon using (true) with check (true);

-- ---- attempts：写答题流水；读回当天答题状态（刷新后恢复对错标记）----
drop policy if exists "anon can insert attempts" on public.attempts;
create policy "anon can insert attempts"
  on public.attempts for insert to anon with check (true);

drop policy if exists "anon can read attempts"   on public.attempts;
create policy "anon can read attempts"
  on public.attempts for select to anon using (true);

-- ---- 表级权限（Supabase 默认已授予，显式写一遍方便排查） ----
grant usage on schema public to anon;
grant select on public.vocab, public.plan, public.daily_task, public.attempts to anon;
grant insert on public.attempts, public.daily_task to anon;
grant update on public.vocab, public.daily_task to anon;
-- 插入时 identity 主键要用序列，否则会报 permission denied for sequence
grant usage, select on all sequences in schema public to anon;

-- ============================================================
-- 7. 自检（执行后应各返回一行统计）
-- ============================================================
select
  (select count(*) from public.vocab)      as vocab_rows,
  (select count(*) from public.plan)       as plan_rows,
  (select count(*) from public.daily_task) as daily_task_rows,
  (select count(*) from public.attempts)   as attempts_rows;
