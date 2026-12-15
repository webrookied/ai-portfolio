-- ============================================================
-- V4 回滚脚本：attempts.question_type 由 4 值退回 3 值（移除 spell）
-- ------------------------------------------------------------
-- 顺序很重要：必须先删掉 spell 流水，再收紧 CHECK，否则加约束会因存量行失败。
-- 幂等：可重复执行任意次。
--
-- 执行步骤（Supabase SQL Editor）
--   1. Dashboard → SQL Editor → New query
--   2. 整段粘贴本文件 → Run
--   3. 期望输出 "Success. No rows returned"
--   4. 回滚后：三值（choice/reverse/usage）仍可写；写 spell 被 CHECK 拒绝；
--      重跑 up 脚本可恢复四值
--
-- 注意（已知取舍，不做补偿）
--   · 删除 spell 流水不会回退 word_progress.times_seen / status / next_review_at —
--     这些是已经被 SRS 消费过的状态，反向推演会引出「该退几次」的新规则，
--     超出本版范围。因此回滚只保证「结构与枚举一致」，不保证进度可倒带。
--   · 若确实需要干净回退，请在回滚后自行清空该用户的 word_progress（不属于本脚本）。
-- ============================================================

begin;

-- 1) 先清掉 4 值独有的流水（历史三值不受影响）
delete from public.attempts where question_type = 'spell';

-- 2) 约束回退为 3 值
alter table public.attempts
  drop constraint if exists attempts_question_type_check;

alter table public.attempts
  add constraint attempts_question_type_check
  check (question_type in ('choice', 'reverse', 'usage'));

-- 3) record_attempt 白名单回退为 3 值（函数体与 V3 baseline 逐字一致）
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
     or p_question_type not in ('choice', 'reverse', 'usage') then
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
