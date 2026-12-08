/* ============================================================
   LINGUA · 语灵纪元 — Supabase 数据层
   ------------------------------------------------------------
   这里集中放 Supabase 的项目地址与 publishable key（可公开在浏览器里），
   真正的权限由数据库的 RLS 策略控制（见 assets/data/schema.sql）。
   其他模块不要再自己拼 URL / key，一律通过 window.Supa 访问。
   ============================================================ */
(function () {
  'use strict';

  const CONFIG = {
    url: 'https://gvpyvgfqrqwvohjqpaqe.supabase.co',
    key: 'sb_publishable_-zdJYJBb9fEfc6B1JoawsA_KxknxYqX'
  };
  const REST = CONFIG.url + '/rest/v1';

  const PENDING_KEY = 'linguaverse.supabase.pending.v1';
  const REVIEW_LIMIT = 3;
  const FRESH_LIMIT = 5;

  /* ---------------- 基础工具 ---------------- */
  function pad2(n) { return String(n).padStart(2, '0'); }

  function isoToday() {
    const d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function plusDaysIso(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.toISOString();
  }

  function tomorrowIso() {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    d.setHours(0, 0, 0, 0);
    return d.toISOString();
  }

  function makeError(message, extra) {
    const err = new Error(message);
    err.name = 'SupaError';
    if (extra) Object.keys(extra).forEach(function (k) { err[k] = extra[k]; });
    return err;
  }

  function errorFromResponse(res, body) {
    let msg = '';
    if (body && typeof body === 'object') {
      msg = body.message || body.details || body.hint || '';
      if (body.code) msg = msg ? msg + '（' + body.code + '）' : body.code;
    } else if (typeof body === 'string') {
      msg = body;
    }
    if (!msg) msg = 'HTTP ' + res.status;
    if (res.status === 404) {
      msg += ' · 表可能还没建，请先执行 assets/data/schema.sql';
    }
    return makeError(msg, { status: res.status, body: body });
  }

  async function request(path, options) {
    options = options || {};
    const headers = Object.assign({
      apikey: CONFIG.key,
      Authorization: 'Bearer ' + CONFIG.key,
      Accept: 'application/json'
    }, options.headers || {});
    if (options.body) headers['Content-Type'] = 'application/json';

    let res;
    try {
      res = await fetch(REST + path, {
        method: options.method || 'GET',
        headers: headers,
        body: options.body
      });
    } catch (e) {
      throw makeError('无法连接 Supabase（网络或 CORS）：' + e.message, { status: 0, network: true });
    }

    const text = await res.text();
    let body = null;
    if (text) {
      try { body = JSON.parse(text); } catch (e) { body = text; }
    }
    if (!res.ok) throw errorFromResponse(res, body);
    return body;
  }

  function select(table, query) {
    return request('/' + table + (query ? '?' + query : ''));
  }

  function insert(table, row, prefer, onConflict) {
    const query = onConflict ? '?on_conflict=' + encodeURIComponent(onConflict) : '';
    return request('/' + table + query, {
      method: 'POST',
      headers: { Prefer: prefer || 'return=representation' },
      body: JSON.stringify(row)
    });
  }

  function update(table, query, patch) {
    return request('/' + table + (query ? '?' + query : ''), {
      method: 'PATCH',
      headers: { Prefer: 'return=representation' },
      body: JSON.stringify(patch)
    });
  }

  /* ---------------- 离线兜底队列 ----------------
     所有答题先写 localStorage（store.dailyAnswer），
     网络失败时把 attempt 放进队列，下次进入 daily 页自动补传。 */
  function readPending() {
    try {
      const raw = localStorage.getItem(PENDING_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }

  function writePending(list) {
    try { localStorage.setItem(PENDING_KEY, JSON.stringify(list)); } catch (e) { /* 隐私模式忽略 */ }
  }

  function queueAnswer(entry) {
    const list = readPending();
    list.push(entry);
    writePending(list);
  }

  /* ---------------- 每日任务 ---------------- */
  async function fetchWords(ids) {
    if (!ids || !ids.length) return [];
    const rows = await select('vocab', 'select=*&id=in.(' + ids.join(',') + ')') || [];
    const byId = {};
    rows.forEach(function (r) { byId[String(r.id)] = r; });
    return ids.map(function (id) { return byId[String(id)]; }).filter(Boolean);
  }

  async function getOrCreateTask(date) {
    const found = await select('daily_task',
      'date=eq.' + date + '&select=id,date,batch,word_ids,completed,created_at');
    if (found && found.length) return found[0];

    // 复习词：非新词、且 next_review_at 已到（含 mastered 到期回炉），最多 3 个
    const nowIso = new Date().toISOString();
    const review = await select('vocab',
      'status=neq.new&next_review_at=lte.' + encodeURIComponent(nowIso) +
      '&select=*&order=next_review_at.asc&limit=' + REVIEW_LIMIT) || [];
    // 新词：status=new，按批次、id 顺序取 5 个
    const fresh = await select('vocab',
      'status=eq.new&select=*&order=batch.asc,id.asc&limit=' + FRESH_LIMIT) || [];

    const words = review.concat(fresh);
    const payload = {
      date: date,
      batch: (fresh[0] && fresh[0].batch) || 1,
      word_ids: words.map(function (w) { return w.id; }),
      completed: false
    };

    // 同一天可能有两个标签页同时生成，用 on_conflict=date + ignore-duplicates 兜住
    const created = await insert('daily_task', payload,
      'resolution=ignore-duplicates,return=representation', 'date');
    if (created && created.length) return created[0];

    const again = await select('daily_task',
      'date=eq.' + date + '&select=id,date,batch,word_ids,completed,created_at');
    if (!again || !again.length) throw makeError('今日任务创建失败，请稍后重试。');
    return again[0];
  }

  function fetchAttempts(date) {
    return select('attempts',
      'date=eq.' + date + '&select=word_id,question_type,is_correct,answered_at');
  }

  /* ---------------- 题目生成（由当天单词确定，可复现） ---------------- */
  const TYPE_CYCLE = ['choice', 'reverse', 'usage'];
  const PAD_WORDS = ['ignore', 'borrow', 'prevent', 'suggest', 'reduce', 'measure', 'replace', 'require'];
  const PAD_MEANINGS = ['忽视', '借入', '阻止', '建议', '减少', '测量', '取代', '需要'];

  function questionKey(q) {
    return (q.type || 'choice') + '::' + (q.prompt || '');
  }

  function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function seededShuffle(list, seed) {
    const arr = list.slice();
    let s = hashStr(String(seed));
    for (let i = arr.length - 1; i > 0; i--) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
      const j = s % (i + 1);
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function escapeReg(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildOptions(answer, pool, pads, seed) {
    const opts = [answer];
    const candidates = seededShuffle(pool.filter(function (v) { return v && v !== answer; }), seed + '::pool');
    candidates.forEach(function (v) {
      if (opts.length < 4 && opts.indexOf(v) < 0) opts.push(v);
    });
    if (opts.length < 4) {
      pads.forEach(function (v) {
        if (opts.length < 4 && opts.indexOf(v) < 0) opts.push(v);
      });
    }
    return seededShuffle(opts, seed + '::opts');
  }

  function buildQuiz(words) {
    const meanings = [];
    const wordPool = [];
    words.forEach(function (w) {
      if (w.meaning && meanings.indexOf(w.meaning) < 0) meanings.push(w.meaning);
      if (w.word && wordPool.indexOf(w.word) < 0) wordPool.push(w.word);
    });

    return words.map(function (w, i) {
      let type = TYPE_CYCLE[i % TYPE_CYCLE.length];
      const canUseExample = w.example && w.word &&
        w.example.toLowerCase().indexOf(String(w.word).toLowerCase()) >= 0;
      if (type === 'usage' && !canUseExample) type = 'choice';

      const meaning = w.meaning || '（暂无释义）';
      let prompt, answer, pool, pads, explain;

      if (type === 'choice') {
        prompt = w.word + ' 的意思是？';
        answer = meaning;
        pool = meanings;
        pads = PAD_MEANINGS;
        explain = w.word + (w.pos ? ' ' + w.pos : '') + ' 表示“' + meaning + '”。' +
          (w.example ? '例句：' + w.example : '');
      } else if (type === 'reverse') {
        prompt = '“' + meaning + '”对应的英文单词是？';
        answer = w.word;
        pool = wordPool;
        pads = PAD_WORDS;
        explain = (w.pos ? w.pos + ' ' : '') + w.word + ' 表示“' + meaning + '”。' +
          (canUseExample ? '例句：' + w.example : '');
      } else {
        prompt = String(w.example).replace(new RegExp(escapeReg(w.word), 'i'), '____');
        answer = w.word;
        pool = wordPool;
        pads = PAD_WORDS;
        explain = '原句：' + w.example + '（' + w.word + '：' + meaning + '）';
      }

      return {
        type: type,
        prompt: prompt,
        options: buildOptions(answer, pool, pads, w.word + '::' + type),
        answer: answer,
        explain: explain,
        wordId: w.id,
        word: w.word
      };
    });
  }

  /* ---------------- 答题写回 ---------------- */
  async function applyVocab(wordId, correct) {
    const rows = await select('vocab', 'id=eq.' + encodeURIComponent(wordId) + '&select=*');
    const v = rows && rows[0];
    if (!v) return;

    const patch = {
      times_seen: (v.times_seen || 0) + 1,
      last_result: correct ? 'correct' : 'wrong'
    };

    if (!correct) {
      // 答错：进入复习，明天再来
      patch.status = 'reviewing';
      patch.next_review_at = tomorrowIso();
    } else if (v.last_result === 'correct') {
      // 连对两次：掌握。首次掌握 3 天后巩固一次；已掌握的再答对则 30 天后回炉
      patch.status = 'mastered';
      patch.next_review_at = plusDaysIso(v.status === 'mastered' ? 30 : 3);
    } else if (v.status === 'mastered') {
      // 已掌握的单词到期后被答对：继续保持掌握，30 天后再回炉
      patch.status = 'mastered';
      patch.next_review_at = plusDaysIso(30);
    } else {
      // 单次答对：进入复习，2 天后再来
      patch.status = 'reviewing';
      patch.next_review_at = plusDaysIso(2);
    }

    await update('vocab', 'id=eq.' + encodeURIComponent(wordId), patch);
  }

  async function flushPending() {
    let remaining = readPending();
    if (!remaining.length) return { flushed: 0, left: 0 };
    let flushed = 0;
    while (remaining.length) {
      const entry = remaining[0];
      try {
        if (!entry.attemptDone) {
          await insert('attempts', entry.payload,
            'resolution=ignore-duplicates,return=representation', 'word_id,date,question_type');
          entry.attemptDone = true;
        }
        await applyVocab(entry.wordId, entry.correct);
        remaining.shift();
        writePending(remaining);
        flushed++;
      } catch (e) {
        break; // 仍失败：保留队列，下次再补
      }
    }
    return { flushed: flushed, left: remaining.length };
  }

  async function submitAnswer(item, correct, date) {
    date = date || isoToday();
    if (!item || !item.wordId) return { skipped: true };
    const payload = {
      word_id: item.wordId,
      date: date,
      question_type: item.type || 'choice',
      is_correct: !!correct
    };

    let inserted;
    try {
      inserted = await insert('attempts', payload,
        'resolution=ignore-duplicates,return=representation', 'word_id,date,question_type');
    } catch (e) {
      queueAnswer({ payload: payload, wordId: item.wordId, correct: !!correct, attemptDone: false });
      throw e;
    }

    try {
      await applyVocab(item.wordId, !!correct);
    } catch (e) {
      // 答题流水已写入，只差复习状态没更新：下次补传时只补状态
      queueAnswer({ payload: payload, wordId: item.wordId, correct: !!correct, attemptDone: true });
      throw e;
    }
    return { synced: true, inserted: inserted };
  }

  function markCompleted(date) {
    return update('daily_task', 'date=eq.' + encodeURIComponent(date || isoToday()), { completed: true });
  }

  /* ---------------- 对外接口 ---------------- */
  async function load(date) {
    date = date || isoToday();
    await flushPending();

    const task = await getOrCreateTask(date);
    const words = await fetchWords(task.word_ids || []);

    let attempts = [];
    try { attempts = await fetchAttempts(date) || []; } catch (e) { attempts = []; }

    const quiz = buildQuiz(words);
    const local = (window.LV && window.LV.store) ? window.LV.store.dailyAnswers(date) : {};
    const answers = {};

    quiz.forEach(function (q) {
      const hit = attempts.find(function (a) {
        return String(a.word_id) === String(q.wordId) && a.question_type === q.type;
      });
      const loc = local[questionKey(q)];
      if (hit) {
        answers[questionKey(q)] = {
          choice: loc ? loc.choice : null,
          correct: !!hit.is_correct,
          at: hit.answered_at
        };
      } else if (loc) {
        answers[questionKey(q)] = loc; // 本地答过但还没同步成功
      }
    });

    if (quiz.length && Object.keys(answers).length >= quiz.length && !task.completed) {
      try { await markCompleted(date); } catch (e) { /* 完成标记失败不影响答题 */ }
    }

    return {
      date: date,
      batch: task.batch,
      generatedAt: task.created_at,
      review: words.filter(function (w) { return w.status !== 'new'; }),
      new: words.filter(function (w) { return w.status === 'new'; }),
      quiz: quiz,
      answers: answers,
      source: 'supabase'
    };
  }

  window.Supa = {
    config: CONFIG,
    request: request,
    select: select,
    insert: insert,
    update: update,
    health: function () { return select('vocab', 'select=id&limit=1'); },
    daily: {
      load: load,
      submitAnswer: submitAnswer,
      markCompleted: markCompleted,
      flushPending: flushPending,
      questionKey: questionKey,
      isoToday: isoToday
    }
  };
})();
