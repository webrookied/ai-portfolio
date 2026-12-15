-- ============================================================
-- V4 迁移（方案 B）：attempts.question_type 由 3 值扩为 4 值，新增 spell
-- ------------------------------------------------------------
-- 与 db/schema.sql 的关系
--   · schema.sql 是「文件即真实结构」的唯一依据；本文件是把它落到**已存在**的库上
--     的一次性执行脚本，两者内容必须一致（schema.sql 已同步改好，重跑 schema.sql
--     也能达到同样结果，本脚本只是不想让你整段重跑 schema.sql）。
--   · 改动只有两处，且都只涉及枚举值集合：
--       1) 约束 attempts_question_type_check：3 值 → 4 值
--       2) 函数 public.record_attempt 的题型白名单：3 值 → 4 值
--   · 明确不动：任何列/类型、attempts 的唯一约束 attempts_user_word_date_type_key、
--     索引、RLS 策略、SRS 间隔分支（reviewing/mastered 的天数规则一字未改）。
--   · 历史三类数据全部继续合法，无需回填、无数据重写。
--
-- 执行步骤（Supabase SQL Editor）
--   1. Dashboard → 选择本项目 → SQL Editor → New query
--   2. 整段粘贴本文件 → Run
--   3. 期望输出 "Success. No rows returned"
--   4. 幂等：可重复执行任意次，每次都会先 drop 再建，不报错
--   5. 回滚用同目录 20261215_v4_question_type_spell.down.sql
--
-- 验证（V4-C4 / V4-C5）
--   · select pg_get_constraintdef(oid) from pg_constraint
--      where conname = 'attempts_question_type_check';   -- 应含 spell
--   · 手工 insert 非法值应被 CHECK 拒绝，调用 record_attempt 传非法值应抛 22023
-- ============================================================

begin;

-- 1) 枚举约束：3 值 → 4 值（drop if exists 保证幂等）
alter table public.attempts
  drop constraint if exists attempts_question_type_check;

alter table public.attempts
  add constraint attempts_question_type_check
  check (question_type in ('choice', 'reverse', 'usage', 'spell'));

-- 2) record_attempt 白名单：与上述约束对齐。
--    函数体除白名单那一行外与 schema.sql 逐字一致，SRS 分支完全未改。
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

commit;
