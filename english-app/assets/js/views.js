/* ============================================================
   LINGUA · 语灵纪元 — 视图层
   ============================================================ */
(function () {
  'use strict';
  const LV = window.LV;
  const ui = LV.ui;
  const store = LV.store;
  const V = (LV.views = {});
  const esc = ui.esc;

  /* ---------------- 通用 ---------------- */
  V.navItems = [
    { key: 'home', label: '冒险', icon: 'map', route: '#/home' },
    { key: 'daily', label: '今日', icon: 'calendar', route: '#/daily' },
    { key: 'academy', label: '书架', icon: 'book', route: '#/academy' },
    { key: 'memory', label: '记忆', icon: 'brain', route: '#/memory' },
    { key: 'journey', label: '轨迹', icon: 'chart', route: '#/journey' },
    { key: 'quest', label: '指引', icon: 'compass', route: '#/quest' },
    { key: 'guild', label: '公会', icon: 'users', route: '#/guild' },
    { key: 'trophies', label: '成就', icon: 'trophy', route: '#/trophies' }
  ];

  V.petColors = function (speciesId) {
    const s = LV.PET_SPECIES_BY_ID(speciesId);
    return [s.c1, s.c2, s.c3];
  };
  V.spirit = function (mood, speciesId, cls) {
    return '<span class="pet-figure ' + (cls || '') + '">' + window.spiritArt(mood, V.petColors(speciesId)) + '</span>';
  };
  V.langBadge = ui.langBadge;
  V.petLine = function (pet, key) {
    const arr = LV.PET_LINES[key] || LV.PET_LINES.calm;
    return arr[Math.floor(Math.random() * arr.length)];
  };
  V.moodKey = function (pet) {
    if (pet.fullness < 30) return 'hungry';
    if (pet.mood === 'sleepy') return 'sleepy';
    if (pet.mood === 'happy') return 'happy';
    return 'calm';
  };
  V.dayLabel = function () {
    const d = new Date();
    const w = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][d.getDay()];
    return (d.getMonth() + 1) + ' 月 ' + d.getDate() + ' 日 · ' + w;
  };
  V.focusChip = function (focus) {
    const f = ui.focusMeta(focus);
    const cls = focus === 'speaking' ? 'chip--pink' : focus === 'listening' ? 'chip--cyan' : focus === 'grammar' ? 'chip--gold' : focus === 'boss' ? 'chip--red' : 'chip--violet';
    return '<span class="chip ' + cls + '">' + window.ICON(f.icon) + f.name + '</span>';
  };
  V.xpTrack = function (level) {
    return '<div class="xp-track"><div class="xp-track__top"><span>Lv.' + level.level + ' ' + level.title + '</span><b>' + level.xpInLevel + ' / ' + level.xpForNext + ' XP</b></div><div class="bar"><div class="bar__fill" style="width:' + Math.min(100, Math.round(level.xpInLevel / level.xpForNext * 100)) + '%"></div></div></div>';
  };

  /* ---------------- 今日任务 ---------------- */
  let dailyCache = null;
  const DAILY_PLAN_CACHE_KEY = 'linguaverse.daily.plan.v1';

  function todayIso() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dailyKey(q) { return (q.type || 'choice') + '::' + (q.prompt || ''); }
  function dailyTypeLabel(t) {
    return { choice: '词义选择', reverse: '英文选择', usage: '用法填空', spell: '拼写', listen: '听音选词' }[t] || '选择题';
  }

  // 最近一次成功加载的今日计划，断网/接口故障时兜底展示
  function cachePlan(data) {
    try {
      localStorage.setItem(DAILY_PLAN_CACHE_KEY, JSON.stringify({
        date: data.date, batch: data.batch, generatedAt: data.generatedAt,
        review: data.review, new: data.new, quiz: data.quiz, answers: data.answers
      }));
    } catch (e) { /* 隐私模式忽略 */ }
  }
  function readPlanCache() {
    try {
      const raw = localStorage.getItem(DAILY_PLAN_CACHE_KEY);
      const data = raw ? JSON.parse(raw) : null;
      if (!data || !Array.isArray(data.quiz) || data.date !== todayIso()) return null;
      data.source = 'cache';
      return data;
    } catch (e) { return null; }
  }

  // 数据库不可用时的最后兜底：内置示例数据
  function fetchDailyJson() {
    return fetch('assets/data/daily.json', { cache: 'no-store' }).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      if (!data || !Array.isArray(data.review) || !Array.isArray(data.new) || !Array.isArray(data.quiz)) {
        throw new Error('daily.json 格式不正确');
      }
      data.source = 'static';
      data.answers = store.dailyAnswers(data.date || todayIso());
      return data;
    });
  }

  // 数据来源：Supabase 优先，失败时由调用方退回本地缓存 / 示例数据
  function loadDailyPlan() {
    if (window.Supa && window.Supa.daily) {
      return window.Supa.daily.load(todayIso()).then(function (data) {
        cachePlan(data);
        return data;
      });
    }
    return fetchDailyJson();
  }
  function dailyLoadingHtml() {
    return '<div class="daily-loading"><span class="daily-spinner"></span><p>正在读取今天的单词计划…</p></div>';
  }
  function dailyErrorHtml(msg) {
    return '<div class="daily-error"><span class="daily-error__ico">' + window.ICON('info') + '</span><b>今天的计划还没加载出来</b><p>' + esc(msg) + '</p>' +
      '<button class="btn btn--primary btn--sm" data-daily-retry>' + window.ICON('refresh') + '重新加载</button>' +
      '<p class="daily-error__tip">如果直接双击打开 index.html，请改用本地服务器，例如 python3 -m http.server。</p></div>';
  }
  function dailyWordCard(w, kind) {
    const tag = kind === 'review'
      ? '<span class="chip chip--gold">' + window.ICON('refresh') + '复习</span>'
      : '<span class="chip chip--cyan">' + window.ICON('sparkles') + '新词</span>';
    return '<article class="daily-word daily-word--' + kind + '">' +
      '<div class="daily-word__top">' + tag +
      '<button class="daily-word__say" data-say="' + esc(w.word) + '" title="朗读">' + window.ICON('volume') + '</button></div>' +
      '<div class="daily-word__head"><b>' + esc(w.word) + '</b><span class="daily-word__ipa">' + esc(w.ipa || '') + '</span></div>' +
      '<div class="daily-word__meaning"><em>' + esc(w.pos || '') + '</em>' + esc(w.meaning || '') + '</div>' +
      '<p class="daily-word__example">' + esc(w.example || '') + '</p></article>';
  }
  function dailyQuizCard(q, idx, rec) {
    const key = dailyKey(q);
    const answered = !!rec;
    const opts = (q.options || []).map(function (opt) {
      let cls = '';
      if (answered) {
        if (opt === q.answer) cls = ' is-correct';
        else if (opt === rec.choice) cls = ' is-wrong';
        else cls = ' is-dim';
      }
      const mark = answered ? (opt === q.answer ? window.ICON('check') : (opt === rec.choice ? window.ICON('close') : '')) : '';
      return '<button class="daily-opt' + cls + '" data-qkey="' + esc(key) + '" data-opt="' + esc(opt) + '"' + (answered ? ' disabled' : '') + '>' +
        '<span class="daily-opt__mark">' + mark + '</span><span>' + esc(opt) + '</span></button>';
    }).join('');
    const explain = '<div class="daily-quiz__explain' + (answered ? ' is-show' : '') + '">' +
      (answered ? '<b class="' + (rec.correct ? 'is-ok' : 'is-no') + '">' + (rec.correct ? '答对了' : '答错了，正确答案：' + esc(q.answer)) + '</b>' : '') +
      '<span>' + esc(q.explain || '') + '</span></div>';
    return '<article class="daily-quiz' + (answered ? ' is-done' : '') + '" data-qcard="' + esc(key) + '">' +
      '<div class="daily-quiz__top"><span class="chip chip--violet">' + dailyTypeLabel(q.type) + '</span><span class="daily-quiz__idx">Q' + (idx + 1) + '</span></div>' +
      '<p class="daily-quiz__prompt">' + esc(q.prompt) + '</p>' +
      '<div class="daily-quiz__opts">' + opts + '</div>' + explain + '</article>';
  }
  function bindDailyEvents(data, root) {
    const dateKey = data.date || todayIso();
    const quiz = data.quiz || [];
    if (!data.answers) data.answers = {};
    const map = {};
    quiz.forEach(function (q) { map[dailyKey(q)] = q; });
    ui.$$('[data-say]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.sfx.click();
        ui.speak(btn.getAttribute('data-say'), 'en-US', 0.9);
      });
    });
    ui.$$('[data-qkey]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const key = btn.getAttribute('data-qkey');
        const q = map[key];
        if (!q) return;
        if (data.answers[key]) return;
        const opt = btn.getAttribute('data-opt');
        const correct = opt === q.answer;
        // 先写 localStorage，保证断网也不丢
        store.dailyAnswer(dateKey, key, opt, correct);
        data.answers[key] = { choice: opt, correct: correct, at: new Date().toISOString() };
        const card = btn.closest('.daily-quiz');
        if (card) {
          card.classList.add('is-done');
          ui.$$('[data-qkey]', card).forEach(function (b) {
            b.disabled = true;
            const value = b.getAttribute('data-opt');
            b.classList.remove('is-correct', 'is-wrong', 'is-dim');
            if (value === q.answer) b.classList.add('is-correct');
            else if (value === opt) b.classList.add('is-wrong');
            else b.classList.add('is-dim');
            const mark = b.querySelector('.daily-opt__mark');
            if (mark) mark.innerHTML = value === q.answer ? window.ICON('check') : (value === opt ? window.ICON('close') : '');
          });
          const explain = card.querySelector('.daily-quiz__explain');
          if (explain) {
            explain.classList.add('is-show');
            explain.innerHTML = '<b class="' + (correct ? 'is-ok' : 'is-no') + '">' + (correct ? '答对了' : '答错了，正确答案：' + esc(q.answer)) + '</b><span>' + esc(q.explain || '') + '</span>';
          }
        }
        const stat = dailyStats(data);
        const score = document.getElementById('daily-score');
        if (score) score.innerHTML = window.ICON('target') + '答对 ' + stat.correct + ' / ' + quiz.length;
        if (correct) {
          ui.sfx.correct();
          const rect = btn.getBoundingClientRect();
          ui.confetti.burst(rect.left + rect.width / 2, rect.top + rect.height / 2, 26, Math.PI * 1.2);
          ui.toast('答对了，继续！', 'success');
        } else {
          ui.sfx.wrong();
          ui.toast('这题答错了，看看解析再记一遍。', 'error');
        }
        // 写入 Supabase（attempts + vocab 复习状态）；失败时已在 Supa 内部排队
        if (window.Supa && window.Supa.daily && q.wordId) {
          window.Supa.daily.submitAnswer(q, correct, dateKey).catch(function () {
            ui.toast('答题已存在本机，联网后会自动同步到云端。', 'info');
          });
        }
        if (stat.answered >= quiz.length) {
          if (window.Supa && window.Supa.daily && data.source === 'supabase') {
            window.Supa.daily.markCompleted(dateKey).catch(function () {});
          }
          setTimeout(function () {
            ui.toast('今天的 ' + quiz.length + ' 道题都完成了，答对 ' + stat.correct + ' 题。', 'success');
          }, 500);
        }
      });
    });
  }

  function dailyStats(data) {
    const answers = data.answers || {};
    const keys = Object.keys(answers);
    return {
      answered: keys.length,
      correct: keys.filter(function (k) { return answers[k] && answers[k].correct; }).length,
      total: (data.quiz || []).length
    };
  }

  function renderDaily(data) {
    const root = document.getElementById('daily-root');
    if (!root) return;
    dailyCache = data;
    const dateKey = data.date || todayIso();
    const stats = dailyStats(data);
    const isToday = dateKey === todayIso();
    const review = data.review || [];
    const fresh = data.new || [];
    const quiz = data.quiz || [];
    const dateChip = '<span class="chip ' + (isToday ? 'chip--cyan' : 'chip--red') + '">' + window.ICON('calendar') + dateKey + (isToday ? '' : ' · 非今日') + '</span>';
    const scoreChip = '<span class="chip chip--gold" id="daily-score">' + window.ICON('target') + '答对 ' + stats.correct + ' / ' + quiz.length + '</span>';
    const noteText = data.source === 'supabase'
      ? '答题结果会同步到 Supabase（attempts），并按规则更新单词复习状态；本机仍保留一份离线记录。'
      : '当前为离线数据，答题只保存在本机浏览器（localStorage），恢复联网后会重新从数据库读取。';
    const footText = data.source === 'supabase'
      ? '数据来自 Supabase · vocab / daily_task / attempts'
      : '离线兜底 · 本机缓存或 assets/data/daily.json';
    root.innerHTML =
      '<div class="academy-head"><div><div class="academy-head__title">今日任务<span>DAILY REVIEW</span></div></div>' +
      '<div class="academy-head__meta">' + dateChip + scoreChip + '</div></div>' +
      '<p class="daily-note">' + window.ICON('sparkles') + '先过复习词，再学新词，最后完成 ' + quiz.length + ' 道题。' + noteText + '</p>' +
      (isToday ? '' : '<div class="daily-warn">' + window.ICON('info') + '这份计划的日期是 ' + esc(dateKey) + '，不是今天，先按它练习。</div>') +
      '<section class="daily-block"><div class="sec-head"><div class="sec-head__title">' + window.ICON('refresh') + '复习词</div><span class="sec-head__sub">' + review.length + ' 个 · 优先唤醒记忆</span></div>' +
      '<div class="daily-words">' + (review.map(function (w) { return dailyWordCard(w, 'review'); }).join('') || '<p class="empty-note">今天没有复习词。</p>') + '</div></section>' +
      '<section class="daily-block"><div class="sec-head"><div class="sec-head__title">' + window.ICON('sparkles') + '新词</div><span class="sec-head__sub">' + fresh.length + ' 个 · 今日首次出现</span></div>' +
      '<div class="daily-words">' + (fresh.map(function (w) { return dailyWordCard(w, 'new'); }).join('') || '<p class="empty-note">今天没有新词。</p>') + '</div></section>' +
      '<section class="daily-block"><div class="sec-head"><div class="sec-head__title">' + window.ICON('target') + '小测</div><span class="sec-head__sub">选一个答案，立即判分</span></div>' +
      '<div class="daily-quiz-grid">' + (quiz.map(function (q, i) { return dailyQuizCard(q, i, (data.answers || {})[dailyKey(q)]); }).join('') || '<p class="empty-note">今天没有题目。</p>') + '</div></section>' +
      '<p class="daily-foot">数据生成于 ' + esc(data.generatedAt || '未知时间') + ' · ' + footText + '</p>';
    bindDailyEvents(data, root);
  }

  V.daily = function () {
    return '<div id="daily-root" class="daily-view">' + dailyLoadingHtml() + '</div>';
  };
  V.bindDaily = function () {
    const root = document.getElementById('daily-root');
    if (!root) return;
    if (dailyCache && dailyCache.date === todayIso()) renderDaily(dailyCache);
    loadDailyPlan().then(function (data) {
      if (!document.getElementById('daily-root')) return;
      renderDaily(data);
    }).catch(function (err) {
      const host = document.getElementById('daily-root');
      if (!host) return;
      const cached = readPlanCache();
      if (cached) {
        renderDaily(cached);
        ui.toast('云端暂时不可用，已显示本机缓存：' + (err && err.message ? err.message : '网络错误'), 'info');
        return;
      }
      fetchDailyJson().then(function (data) {
        if (document.getElementById('daily-root')) renderDaily(data);
        ui.toast('云端暂时不可用，已切回内置示例数据。', 'info');
      }).catch(function (err2) {
        if (!document.getElementById('daily-root')) return;
        host.innerHTML = dailyErrorHtml(err2 && err2.message ? err2.message : '网络请求失败');
        const retry = host.querySelector('[data-daily-retry]');
        if (retry) retry.addEventListener('click', function () { V.bindDaily(); });
      });
    });
    V.bindChrome();
  };

  /* ---------------- 顶栏 / 侧栏 ---------------- */
  V.rail = function (active) {
    const st = store.get();
    const pet = store.pet();
    const lv = LV.levelInfo(st.stats.totalXp);
    return '<a href="#/home" class="rail__logo" title="LINGUA 语灵纪元">' + window.ICON('sparkles') + '</a>' +
      '<nav class="rail__nav">' + V.navItems.map(function (n) {
        return '<a class="nav-item ' + (n.key === active ? 'is-active' : '') + '" href="' + n.route + '">' +
          (n.key === 'guild' ? '<i class="nav-item__dot"></i>' : '') +
          window.ICON(n.icon) + '<span>' + n.label + '</span></a>';
      }).join('') + '</nav>' +
      '<div class="rail__spacer"></div>' +
      '<button class="rail__pet" data-open-pet title="查看语灵">' +
      ui.avatar(st.profile.avatar, 34) +
      '<span>' + esc(pet.name) + '</span><b class="mini-lv">Lv.' + lv.level + '</b></button>';
  };

  V.topbar = function (title, sub) {
    const st = store.get();
    const pet = store.pet();
    const lv = LV.levelInfo(st.stats.totalXp);
    return '<div class="topbar__crumb"><div class="topbar__title">' + title + '<small>' + sub + '</small></div></div>' +
      '<div class="topbar__hud">' +
      '<button class="hud-pill hud-pill--streak" data-streak title="连续学习">' + window.ICON('flame') + '<span>' + st.stats.streak + ' 天</span></button>' +
      '<button class="hud-pill hud-pill--food" data-open-pet title="星果 · 喂养语灵">' + window.ICON('sparkles') + '<span>' + pet.food + '</span></button>' +
      '<button class="hud-pill hud-pill--gem" data-gems title="星辉宝石">' + window.ICON('gem') + '<span>' + ui.fmt(st.stats.gems) + '</span></button>' +
      '<div class="level-mini">' + V.xpTrack(lv) + '</div>' +
      '<div class="hud-sep"></div>' +
      '<button class="hud-icon" data-sound title="音效">' + window.ICON(st.profile.sound ? 'volume' : 'mute') + '</button>' +
      '<button class="hud-icon" data-bell title="通知">' + window.ICON('bell') + '</button>' +
      '<button class="hud-user" data-profile>' + ui.avatar(st.profile.avatar, 32) +
      '<span class="hud-user__meta"><b>' + esc(st.profile.name) + '</b><span>Lv.' + lv.level + ' · ' + lv.title + '</span></span></button>' +
      '</div>';
  };

  V.bindChrome = function () {
    const st = store.get();
    if (!st) return;
    const petBtn = document.querySelector('[data-open-pet]');
    if (petBtn) petBtn.addEventListener('click', function () { V.petDetailModal(); });
    const profileBtn = document.querySelector('[data-profile]');
    if (profileBtn) profileBtn.addEventListener('click', function () { V.profileModal(); });
    const soundBtn = document.querySelector('[data-sound]');
    if (soundBtn) soundBtn.addEventListener('click', function () {
      st.profile.sound = !st.profile.sound;
      ui.sfx.setEnabled(st.profile.sound);
      store.save();
      soundBtn.innerHTML = window.ICON(st.profile.sound ? 'volume' : 'mute');
      ui.toast(st.profile.sound ? '音效已开启' : '音效已静音', 'info');
      if (st.profile.sound) ui.sfx.click();
    });
    const bell = document.querySelector('[data-bell]');
    if (bell) bell.addEventListener('click', function () { V.notificationsModal(); });
    const streak = document.querySelector('[data-streak]');
    if (streak) streak.addEventListener('click', function () { V.streakModal(); });
    const gems = document.querySelector('[data-gems]');
    if (gems) gems.addEventListener('click', function () { ui.toast('星辉商店正在编织中，宝石先替你保管。', 'info'); });
  };

  /* ---------------- 登录 / 注册 ---------------- */
  let authDraft = {
    mode: 'login', step: 0,
    email: '', password: '', name: '',
    lang: 'en', goal: 50, avatar: 'aria', species: 'star', petName: ''
  };
  let authError = '';

  V.auth = function () {
    const root = document.getElementById('auth-screen');
    const d = authDraft;
    const petSpecies = LV.PET_SPECIES_BY_ID(d.species);
    const langCards = LV.LANGUAGES.map(function (l) {
      return '<button class="lang-tab ' + (d.lang === l.id ? 'is-active' : '') + '" data-lang="' + l.id + '">' +
        ui.langBadge(l, 32) + '<span><b>' + l.name + '</b><span>' + l.native + '</span></span></button>';
    }).join('');
    const goals = [15, 30, 50, 80].map(function (g) {
      return '<button class="goal-opt ' + (d.goal === g ? 'is-active' : '') + '" data-goal="' + g + '"><b>' + g + '</b><span>XP / 天</span></button>';
    }).join('');
    const avatars = LV.AVATARS.map(function (a) {
      return '<button class="avatar-opt ' + (d.avatar === a.id ? 'is-active' : '') + '" data-avatar="' + a.id + '" title="' + a.name + '">' + ui.avatar(a.id, 40) + '</button>';
    }).join('');
    const species = LV.PET_SPECIES.map(function (s) {
      return '<button class="pet-choice ' + (d.species === s.id ? 'is-active' : '') + '" data-species="' + s.id + '">' +
        '<span class="pet-choice__tick">' + window.ICON('check') + '</span>' +
        window.spiritArt('happy', [s.c1, s.c2, s.c3]) +
        '<span><b>' + s.name + '</b><span>' + s.trait + ' · ' + s.tagline + '</span></span></button>';
    }).join('');

    root.innerHTML = '<div class="auth__hero">' +
      '<div class="auth__brand"><span class="auth__brand-mark">' + window.ICON('sparkles') + '</span><span><span class="auth__brand-name">LINGUA</span><span class="auth__brand-sub">语灵纪元</span></span></div>' +
      '<div class="auth__headline"><span class="auth__kicker">' + window.ICON('potion') + 'PET × LANGUAGE ADVENTURE</span>' +
      '<h1>把语言，<br>养成一只会发光的小兽</h1>' +
      '<p>每背一个单词，就喂它一颗星果；每练一次口语，就听它发出一声新的音节。在多语种的浮空群岛间旅行，语灵会跟着你一起长大、进化，也陪你开口说出第一句话。</p></div>' +
      '<div class="auth__stage">' +
      '<div class="auth__orbit auth__orbit--1"></div><div class="auth__orbit auth__orbit--2"></div>' +
      '<div class="auth__float-card auth__float-card--a">' + window.ICON('star') + ' 亲密度 +2</div>' +
      '<div class="auth__float-card auth__float-card--b">' + window.ICON('sparkles') + ' 进化：灵使 →</div>' +
      '<div class="auth__bubble"><b>' + esc(d.petName || '小语灵') + '：</b>' + V.petLine({}, d.mode === 'register' ? 'calm' : 'happy') + '</div>' +
      '<div class="auth__pet">' + window.spiritArt('happy', [petSpecies.c1, petSpecies.c2, petSpecies.c3]) + '</div>' +
      '</div>' +
      '<div class="auth__care">' +
      '<div class="auth__care-item">' + window.ICON('book') + '学习即喂养</div>' +
      '<div class="auth__care-item">' + window.ICON('potion') + '5 段进化形态</div>' +
      '<div class="auth__care-item">' + window.ICON('heart') + '语灵陪你开口</div>' +
      '</div></div>' +
      '<div class="auth__panel"><div class="auth__card" id="auth-card">' + authPanel(d) + '</div></div>';
    bindAuth(root);
  };

  function authPanel(d) {
    if (d.mode === 'login') {
      return '<div class="auth__card-head">欢迎回来，旅者</div>' +
        '<div class="auth__card-sub">你的语灵已经在岛上等你了。</div>' +
        '<div class="auth-tabs"><button class="is-active" data-mode="login">登录</button><button data-mode="register">注册</button></div>' +
        '<form id="login-form" novalidate>' +
        '<div class="field"><label class="field__label">邮箱<span>旅者凭证</span></label><div class="input-wrap">' + window.ICON('mail') +
        '<input class="input" id="lg-email" type="email" placeholder="traveler@linguaverse.app" value="' + esc(d.email) + '" autocomplete="username" data-field="email"></div></div>' +
        '<div class="field"><label class="field__label">密码<span>至少 6 位</span></label><div class="input-wrap">' + window.ICON('key') +
        '<input class="input" id="lg-pass" type="password" placeholder="••••••" value="' + esc(d.password) + '" autocomplete="current-password" data-field="password">' +
        '<button type="button" class="input__eye" data-toggle-pass>' + window.ICON('eye') + '</button></div></div>' +
        '<div class="form-err" id="auth-err">' + (authError ? window.ICON('info') + '<span>' + esc(authError) + '</span>' : '') + '</div>' +
        '<button class="btn btn--primary btn--block btn--lg" type="submit">' + window.ICON('door') + '踏入语灵纪元</button>' +
        '</form>' +
        '<div class="auth-demo">' + window.ICON('sparkles') +
        '<div>演示账号：<b>traveler@linguaverse.app</b> / <b>123456</b><br>已养大一只语灵，进度完整。</div>' +
        '<button data-demo>一键填入</button></div>' +
        '<div class="auth-alt">还没有账号？<button data-mode="register">领养一只语灵</button></div>' +
        '<div class="auth-legal">登录即表示同意《旅者公约》与《星尘隐私守则》<br>本原型数据仅保存在你的浏览器本地</div>';
    }
    if (d.step === 0) {
      return '<button class="auth__back" data-back="' + window.ICON('arrowLeft') + ' 返回登录">' + window.ICON('arrowLeft') + ' 返回登录</button>' +
        '<div class="auth__card-head">成为新的旅者</div>' +
        '<div class="auth__card-sub">第一步：留下你的名字与通行证。</div>' +
        '<div class="auth-steps"><i class="auth-steps__dot is-on"></i><i class="auth-steps__dot"></i><i class="auth-steps__dot"></i></div>' +
        '<form id="reg-form" novalidate>' +
        '<div class="field"><label class="field__label">旅者昵称</label><div class="input-wrap">' + window.ICON('user') +
        '<input class="input" id="rg-name" placeholder="例如 Aria" value="' + esc(d.name) + '" data-field="name" maxlength="16"></div></div>' +
        '<div class="field"><label class="field__label">邮箱</label><div class="input-wrap">' + window.ICON('mail') +
        '<input class="input" id="rg-email" type="email" placeholder="you@example.com" value="' + esc(d.email) + '" data-field="email" autocomplete="username"></div></div>' +
        '<div class="field"><label class="field__label">密码<span>至少 6 位</span></label><div class="input-wrap">' + window.ICON('key') +
        '<input class="input" id="rg-pass" type="password" placeholder="设置一个只有你知道的咒语" value="' + esc(d.password) + '" data-field="password" autocomplete="new-password">' +
        '<button type="button" class="input__eye" data-toggle-pass>' + window.ICON('eye') + '</button></div></div>' +
        '<div class="form-err" id="auth-err">' + (authError ? window.ICON('info') + '<span>' + esc(authError) + '</span>' : '') + '</div>' +
        '<button class="btn btn--primary btn--block btn--lg" type="submit">下一步 · 选择语言</button>' +
        '</form>' +
        '<div class="auth-alt">已经有语灵了？<button data-mode="login">直接登录</button></div>';
    }
    if (d.step === 1) {
      return '<button class="auth__back" data-step="0">' + window.ICON('arrowLeft') + ' 上一步</button>' +
        '<div class="auth__card-head">选择你的第一座岛</div>' +
        '<div class="auth__card-sub">第二步：决定先和哪种语言结缘，以及每天的冒险时长。</div>' +
        '<div class="auth-steps"><i class="auth-steps__dot is-on"></i><i class="auth-steps__dot is-on"></i><i class="auth-steps__dot"></i></div>' +
        '<div class="lang-tabs" style="flex-wrap:wrap;overflow:visible;padding-bottom:10px">' + LV.LANGUAGES.map(function (l) {
          return '<button class="lang-tab ' + (d.lang === l.id ? 'is-active' : '') + '" data-lang="' + l.id + '">' +
            ui.langBadge(l, 30) + '<span><b>' + l.name + '</b><span>' + l.realm + '</span></span></button>';
        }).join('') + '</div>' +
        '<div class="field" style="margin-top:6px"><label class="field__label">每日目标<span>可随时调整</span></label>' +
        '<div class="goal-grid">' + [15, 30, 50, 80].map(function (g) {
          return '<button type="button" class="goal-opt ' + (d.goal === g ? 'is-active' : '') + '" data-goal="' + g + '"><b>' + g + '</b><span>XP / 天</span></button>';
        }).join('') + '</div></div>' +
        '<button class="btn btn--primary btn--block btn--lg" data-next style="margin-top:8px">下一步 · 领养语灵</button>';
    }
    return '<button class="auth__back" data-step="1">' + window.ICON('arrowLeft') + ' 上一步</button>' +
      '<div class="auth__card-head">领养你的语灵</div>' +
      '<div class="auth__card-sub">第三步：选一只小兽，给它起名。它会陪你走完整个旅程。</div>' +
      '<div class="auth-steps"><i class="auth-steps__dot is-on"></i><i class="auth-steps__dot is-on"></i><i class="auth-steps__dot is-on"></i></div>' +
      '<div class="pet-choice-grid">' + LV.PET_SPECIES.map(function (s) {
        return '<button type="button" class="pet-choice ' + (d.species === s.id ? 'is-active' : '') + '" data-species="' + s.id + '">' +
          '<span class="pet-choice__tick">' + window.ICON('check') + '</span>' +
          window.spiritArt('happy', [s.c1, s.c2, s.c3]) +
          '<span><b>' + s.name + '</b><span>' + s.trait + ' · ' + s.tagline + '</span></span></button>';
      }).join('') + '</div>' +
      '<div class="field" style="margin-top:12px"><label class="field__label">语灵名字</label><div class="input-wrap">' + window.ICON('heart') +
      '<input class="input" id="rg-pet" placeholder="例如 墨可" value="' + esc(d.petName) + '" data-field="petName" maxlength="10"></div></div>' +
      '<div class="field"><label class="field__label">旅者形象</label><div class="avatar-grid">' + LV.AVATARS.map(function (a) {
        return '<button type="button" class="avatar-opt ' + (d.avatar === a.id ? 'is-active' : '') + '" data-avatar="' + a.id + '" title="' + a.name + '">' + ui.avatar(a.id, 40) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="form-err" id="auth-err">' + (authError ? window.ICON('info') + '<span>' + esc(authError) + '</span>' : '') + '</div>' +
      '<button class="btn btn--primary btn--block btn--lg" data-register style="margin-top:4px">' + window.ICON('sparkles') + '与 ' + esc(d.petName || '语灵') + ' 一起出发</button>' +
      '<div class="auth-alt">注册后可以随时切换其他语言世界</div>';
  }

  function bindAuth(root) {
    const d = authDraft;
    ui.$$('[data-field]', root).forEach(function (inp) {
      inp.addEventListener('input', function () {
        d[inp.getAttribute('data-field')] = inp.value;
        if (inp.getAttribute('data-field') !== 'petName') authError = '';
      });
    });
    ui.$$('[data-toggle-pass]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        const input = btn.parentNode.querySelector('input');
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        btn.innerHTML = window.ICON(show ? 'eyeOff' : 'eye');
      });
    });
    ui.$$('[data-mode]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        authDraft.mode = btn.getAttribute('data-mode');
        authDraft.step = 0;
        authError = '';
        V.auth();
      });
    });
    ui.$$('[data-back]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        authDraft.mode = 'login';
        authDraft.step = 0;
        authError = '';
        V.auth();
      });
    });
    ui.$$('[data-step]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        authDraft.step = Number(btn.getAttribute('data-step'));
        authError = '';
        V.auth();
      });
    });
    ui.$$('[data-lang]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        authDraft.lang = btn.getAttribute('data-lang');
        V.auth();
      });
    });
    ui.$$('[data-goal]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        authDraft.goal = Number(btn.getAttribute('data-goal'));
        V.auth();
      });
    });
    ui.$$('[data-avatar]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        authDraft.avatar = btn.getAttribute('data-avatar');
        V.auth();
      });
    });
    ui.$$('[data-species]', root).forEach(function (btn) {
      btn.addEventListener('click', function () {
        authDraft.species = btn.getAttribute('data-species');
        V.auth();
      });
    });
    const demoBtn = root.querySelector('[data-demo]');
    if (demoBtn) demoBtn.addEventListener('click', function () {
      authDraft.email = 'traveler@linguaverse.app';
      authDraft.password = '123456';
      V.auth();
      ui.toast('演示账号已填入，直接出发吧。', 'success');
    });
    const login = root.querySelector('#login-form');
    if (login) login.addEventListener('submit', function (e) {
      e.preventDefault();
      const email = (root.querySelector('#lg-email').value || '').trim();
      const pass = root.querySelector('#lg-pass').value;
      const res = store.login(email, pass);
      if (!res.ok) {
        authError = res.error;
        V.auth();
        ui.sfx.wrong();
        const card = document.getElementById('auth-card');
        if (card) { card.style.animation = 'none'; void card.offsetWidth; card.style.animation = 'shake .4s'; }
        return;
      }
      ui.sfx.levelup();
      LV.app.enter();
    });
    const reg = root.querySelector('#reg-form');
    if (reg) reg.addEventListener('submit', function (e) {
      e.preventDefault();
      const name = (root.querySelector('#rg-name').value || '').trim();
      const email = (root.querySelector('#rg-email').value || '').trim();
      const pass = root.querySelector('#rg-pass').value;
      if (!name) return failAuth('先给旅者起一个名字吧。');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return failAuth('邮箱格式看起来不太对。');
      if (!pass || pass.length < 6) return failAuth('密码至少需要 6 位字符。');
      d.name = name; d.email = email; d.password = pass;
      authError = '';
      d.step = 1;
      V.auth();
    });
    const nextBtn = root.querySelector('[data-next]');
    if (nextBtn) nextBtn.addEventListener('click', function () {
      authError = '';
      d.step = 2;
      V.auth();
    });
    const regBtn = root.querySelector('[data-register]');
    if (regBtn) regBtn.addEventListener('click', function () {
      if (!d.petName.trim()) return failAuth('给语灵起个名字，它才会醒来。');
      const res = store.register({
        name: d.name, email: d.email, password: d.password,
        lang: d.lang, dailyGoal: d.goal, avatar: d.avatar,
        petSpecies: d.species, petName: d.petName
      });
      if (!res.ok) return failAuth(res.error);
      ui.sfx.levelup();
      ui.confetti.burst(window.innerWidth / 2, window.innerHeight / 2, 90, Math.PI * 2);
      LV.app.enter();
      setTimeout(function () {
        ui.toast('领养成功！' + d.petName + ' 正式住进你的小窝。', 'achievement');
      }, 500);
    });
  }
  function failAuth(msg) {
    authError = msg;
    V.auth();
    ui.sfx.wrong();
  }

  /* ---------------- 首页 ---------------- */
  function mapPositions(n) {
    const sets = {
      1: [[50, 58]],
      2: [[28, 64], [72, 34]],
      3: [[18, 70], [50, 58], [82, 30]],
      4: [[15, 72], [38, 54], [62, 66], [84, 36]],
      5: [[12, 74], [31, 57], [50, 67], [69, 44], [85, 24]],
      6: [[10, 76], [27, 58], [45, 68], [63, 48], [79, 58], [90, 28]],
      7: [[9, 76], [24, 60], [40, 70], [56, 50], [70, 64], [84, 42], [92, 22]],
      8: [[8, 78], [22, 60], [37, 70], [52, 52], [66, 64], [80, 44], [90, 54], [94, 22]]
    };
    return sets[n] || sets[5];
  }
  function mapPath(pts) {
    const p = pts.map(function (pt) { return { x: pt[0] * 10, y: pt[1] * 4.4 }; });
    let d = 'M' + p[0].x + ' ' + p[0].y;
    for (let i = 1; i < p.length; i++) {
      const prev = p[i - 1];
      const cur = p[i];
      const mx = (prev.x + cur.x) / 2;
      d += ' Q ' + prev.x + ' ' + prev.y + ' ' + mx + ' ' + (prev.y + cur.y) / 2 +
        ' T ' + cur.x + ' ' + cur.y;
    }
    return d;
  }

  V.home = function () {
    const st = store.get();
    const profile = st.profile;
    const pet = store.pet();
    const lang = LV.getLanguage(profile.currentLang);
    const book = store.currentBook(lang.id);
    const nextLesson = book ? store.bookNextLesson(lang.id, book.id) : null;
    const next = nextLesson ? { lesson: nextLesson, unit: book } : null;
    const unit = book;
    const lv = LV.levelInfo(st.stats.totalXp);
    const goal = profile.dailyGoal || 50;
    const goalPct = Math.min(1, st.stats.xpToday / goal);
    const moodKey = V.moodKey(pet);
    const petLine = V.petLine(pet, moodKey);
    const stage = pet.stage;
    const nextStart = next ? next.lesson : null;
    const unitState = store.unitState(lang.id, unit);
    const langState = store.langState(lang.id);
    const week = store.last7();
    const quests = LV.DAILY_QUESTS.map(function (q) {
      return Object.assign({}, q, { value: st.stats[q.metric] || 0 });
    });

    const mapLessons = unit.lessons;
    const pts = mapPositions(mapLessons.length);
    const currentIdx = mapLessons.findIndex(function (l) { return !st.progress[l.id] && store.isLessonUnlocked(lang.id, unit, l); });
    const donePts = currentIdx >= 0 ? pts.slice(0, currentIdx + 1) : (mapLessons.every(function (l) { return st.progress[l.id]; }) ? pts : pts.slice(0, 1));
    const svgPath = pts.length ? mapPath(pts) : '';
    const svgDone = donePts.length > 1 ? mapPath(donePts) : '';
    const nodes = mapLessons.map(function (l, i) {
      const rec = st.progress[l.id];
      const unlocked = store.isLessonUnlocked(lang.id, unit, l);
      const state = rec ? 'is-done' : (!unlocked ? 'is-locked' : (i === currentIdx ? 'is-current' : 'is-open'));
      return '<button class="map-node ' + state + (l.boss ? ' is-boss' : '') + '" style="left:' + pts[i][0] + '%;top:' + pts[i][1] + '%" data-lesson="' + l.id + '" data-locked="' + (!unlocked && !rec) + '">' +
        '<span class="map-node__disc">' + window.ICON(rec ? (l.boss ? 'crown' : 'check') : (unlocked ? (l.boss ? 'skull' : l.icon) : 'lock')) + '</span>' +
        '<span class="map-node__stars">' + (rec ? '★'.repeat(rec.stars) : '') + '</span>' +
        '<span class="map-node__label">' + esc(l.title) + '</span>' +
        '</button>';
    }).join('');

    const realmCards = LV.LANGUAGES.map(function (l) {
      const ls = store.langState(l.id);
      return '<button class="realm-card ' + (l.id === lang.id ? 'is-active' : '') + '" style="--rc1:' + l.c1 + ';--rc2:' + l.c2 + '" data-realm="' + l.id + '">' +
        '<div class="realm-card__top">' + ui.langBadge(l, 38) +
        '<span class="realm-card__name"><b>' + l.name + '</b><span>' + l.realm + '</span></span>' +
        '<span class="realm-card__check">' + window.ICON('check') + '</span></div>' +
        '<div class="realm-card__foot"><div class="realm-card__meta"><span>' + ls.done + ' / ' + ls.total + ' 课</span><b>' + ls.pct + '%</b></div>' +
        '<div class="bar"><div class="bar__fill" style="width:' + ls.pct + '%"></div></div></div></button>';
    }).join('');

    const questRows = quests.map(function (q) {
      const done = q.value >= q.target;
      return '<div class="quest-row ' + (done ? 'is-done' : '') + '"><span class="quest-row__icon">' + window.ICON(done ? 'check' : q.icon) + '</span>' +
        '<span class="quest-row__meta"><b>' + q.title + '</b><span>' + q.desc + '</span></span>' +
        '<span class="quest-row__val">' + Math.min(q.value, q.target) + '/' + q.target + '</span></div>';
    }).join('');

    const leadRows = LV.LEADERBOARD.slice(0, 3).map(function (p) {
      return '<div class="mini-lead__row"><span class="rank">' + p.rank + '</span>' + ui.avatar(p.avatar, 24) +
        '<span class="mini-lead__name">' + p.name + '<span class="mini-lead__pet"> · ' + p.pet + '</span></span>' +
        '<span class="mini-lead__xp">' + ui.fmt(p.xp) + '</span></div>';
    }).join('') + '<div class="mini-lead__row is-me"><span class="rank">12</span>' + ui.avatar(profile.avatar, 24) +
      '<span class="mini-lead__name">' + esc(profile.name) + '（你）</span><span class="mini-lead__xp">' + ui.fmt(store.weeklyXp()) + '</span></div>';

    const weekStrip = week.map(function (d) {
      return '<div class="week-day ' + (d.active ? 'is-on' : '') + ' ' + (d.today ? 'is-today' : '') + '">' +
        '<span class="week-day__dot">' + (d.active ? window.ICON('flame') : '') + '</span><span>' + d.label + '</span></div>';
    }).join('');

    return '<div class="home-grid">' +
      '<div class="home-col">' +
      '<section class="card card--glow hero-card">' +
      '<div class="habitat">' +
      '<div class="habitat__stars"></div><div class="habitat__moon"></div>' +
      '<div class="habitat__islet habitat__islet--a"></div><div class="habitat__islet habitat__islet--b"></div><div class="habitat__islet habitat__islet--c"></div>' +
      '<div class="habitat__crystal habitat__crystal--a"></div><div class="habitat__crystal habitat__crystal--b"></div>' +
      '<div class="habitat__island"></div>' +
      '<div class="habitat__plate">' + ui.avatar(profile.avatar, 30) + '<span><b>' + esc(profile.name) + ' 的小窝</b><span>' + esc(pet.name) + ' · ' + pet.species.name + '</span></span></div>' +
      '<div class="habitat__stage"><span class="chip chip--gold">' + window.ICON('potion') + stage.name + ' · ' + pet.growth + ' 成长</span></div>' +
      '<div class="pet-bubble" id="pet-bubble">' + esc(petLine) + '<span class="pet-bubble__tag">' + esc(pet.name) + '</span></div>' +
      '<div class="pet-glowdisc"></div><div class="pet-shadow"></div>' +
      '<div class="habitat__center"><button class="pet-figure" data-pet-figure aria-label="和语灵互动">' + window.spiritArt(moodKey === 'hungry' ? 'calm' : 'happy', V.petColors(pet.species.id)) + '</button></div>' +
      '<button class="habitat__bowl" data-feed title="喂食">' + '<span class="bowl"></span><span class="bowl-label">星果 × ' + pet.food + '</span></button>' +
      '<button class="habitat__toy" data-play title="陪它玩"></button>' +
      '<div class="questmap__compass" style="right:18px;bottom:14px;position:absolute"><span style="position:absolute">' + window.ICON('compass') + '</span></div>' +
      '</div>' +
      '<div class="pet-panel">' +
      '<div class="pet-meters">' +
      '<div class="pet-meter"><span class="pet-meter__label">饱食</span><div class="bar bar--gold"><div class="bar__fill" style="width:' + pet.fullness + '%"></div></div><span class="pet-meter__val">' + pet.fullness + '</span></div>' +
      '<div class="pet-meter"><span class="pet-meter__label">羁绊</span><div class="bar bar--pink"><div class="bar__fill" style="width:' + pet.bond + '%"></div></div><span class="pet-meter__val">' + pet.bond + '</span></div>' +
      '<div class="pet-meter"><span class="pet-meter__label">成长</span><div class="bar"><div class="bar__fill" style="width:' + stage.pct + '%"></div></div><span class="pet-meter__val">' + (stage.next ? stage.toNext + '→' + stage.nextName : 'MAX') + '</span></div>' +
      '</div>' +
      '<div class="pet-care">' +
      '<button class="care-btn care-btn--feed" data-feed title="消耗 1 颗星果">' + window.ICON('sparkles') + '<b>喂食</b><span>星果 ' + pet.food + '</span>' + (pet.food > 0 ? '<i class="care-btn__badge">' + pet.food + '</i>' : '') + '</button>' +
      '<button class="care-btn" data-pet>' + window.ICON('heart') + '<b>抚摸</b><span>' + Math.max(0, 5 - pet.pettedToday) + ' 次</span></button>' +
      '<button class="care-btn" data-play>' + window.ICON('star') + '<b>玩耍</b><span>' + (pet.playedToday ? '明天再来' : '一次') + '</span></button>' +
      '<button class="care-btn" data-open-pet-detail>' + window.ICON('info') + '<b>详情</b><span>图鉴</span></button>' +
      '</div></div></section>' +

      '<div class="sec-head"><div class="sec-head__title">' + window.ICON('globe') + '语言世界</div><span class="sec-head__sub">选择一个世界，语灵会跟着你搬家</span>' +
      '<a class="sec-head__link" href="#/academy">全部课程' + window.ICON('chevronRight') + '</a></div>' +
      '<div class="realm-strip">' + realmCards + '</div>' +

      '<div class="sec-head"><div class="sec-head__title">' + window.ICON('book') + '正在读的书</div><span class="sec-head__sub">' + lang.realm + ' · ' + (unit.stage ? unit.stage + ' · ' : '') + unit.code + ' ' + unit.title + '</span>' +
      '<a class="sec-head__link" href="#/academy/' + lang.id + '">换一本书' + window.ICON('chevronRight') + '</a></div>' +
      '<section class="card map-card">' +
      '<div class="map-card__head">' + ui.langBadge(lang, 44) +
      '<div class="map-card__title"><b>' + unit.title + ' · ' + unit.sub + '</b><span>' + unit.desc + '</span></div>' +
      '<div class="map-card__stats"><span class="map-stat">' + window.ICON('star') + '<b>' + unitState.stars + '</b>/' + unitState.maxStars + '</span>' +
      '<span class="map-stat">' + window.ICON('check') + '<b>' + unitState.done + '</b>/' + unitState.total + '</span>' +
      '<span class="map-stat">' + window.ICON('bolt') + '<b>' + langState.pct + '%</b></span></div></div>' +
      '<div class="questmap">' +
      (pts.length ? '<svg class="questmap__bg" viewBox="0 0 1000 440" preserveAspectRatio="none"><path class="questmap__path" d="' + svgPath + '"/><path class="questmap__path--done" d="' + svgDone + '"/></svg>' : '') +
      '<div class="map-deco__cloud" style="width:260px;height:120px;left:6%;top:6%"></div>' +
      '<div class="map-deco__cloud" style="width:200px;height:90px;right:8%;bottom:16%"></div>' +
      nodes +
      '<div class="questmap__compass">' + window.ICON('compass') + '</div>' +
      '</div></section>' +

      '<div class="sec-head"><div class="sec-head__title">' + window.ICON('sparkles') + '今日推荐</div><span class="sec-head__sub">根据语灵感知到的学习状态生成</span>' +
      '<a class="sec-head__link" href="#/quest">语灵指引' + window.ICON('chevronRight') + '</a></div>' +
      '<div class="quick-cards">' +
      '<a class="quick-card" href="#/daily" style="--qc:rgba(63,224,208,.4)"><span class="quick-card__icon">' + window.ICON('calendar') + '</span><b>今日单词任务</b><span>最多 3 个复习词、5 个新词，再当场做题。</span></a>' +
      '<a class="quick-card" href="#/quest" style="--qc:rgba(123,108,255,.4)"><span class="quick-card__icon">' + window.ICON('compass') + '</span><b>让语灵为你排课</b><span>它发现你的口语是最需要补的一块。</span></a>' +
      '<a class="quick-card" href="#/journey" style="--qc:rgba(63,224,208,.35)"><span class="quick-card__icon">' + window.ICON('chart') + '</span><b>查看成长曲线</b><span>经验、正确率与语灵成长都在这里。</span></a>' +
      '<a class="quick-card" href="#/memory" style="--qc:rgba(255,200,88,.35)"><span class="quick-card__icon">' + window.ICON('brain') + '</span><b>词根记忆 & 推荐复习</b><span>把同根词串成网，按掌握情况复习。</span></a>' +
      '<a class="quick-card" href="#/book/en/en-w1" style="--qc:rgba(255,143,177,.35)"><span class="quick-card__icon">' + window.ICON('pen') + '</span><b>听写读特训</b><span>拼写、听写、阅读，动手练一遍。</span></a>' +
      '</div>' +
      '</div>' +

      '<aside class="home-side">' +
      '<section class="card hub">' +
      '<div class="hub__head"><div><div class="hub__hi">' + ui.greet() + '，旅者</div><div class="hub__name"><em>' + esc(profile.name) + '</em></div></div>' +
      '<div class="hub__day"><b>' + V.dayLabel() + '</b>第 ' + (st.stats.streak || 0) + ' 天连续冒险</div></div>' +
      '<div class="goal-ring">' + ui.ring(goalPct, 132, '#ffc858', 10).replace('class="ring"', 'class="ring" style="width:132px;height:132px"') +
      '<div class="goal-ring__in"><b>' + st.stats.xpToday + '</b><span>今日 XP</span><em>/ ' + goal + ' 目标</em></div></div>' +
      '<div class="hub__streak">' + window.ICON('flame') + '<div><b>' + st.stats.streak + ' 天</b> <span>火焰未灭</span><em>最佳 ' + st.stats.streakBest + ' 天</em></div></div>' +
      '<div class="week-strip">' + weekStrip + '</div>' +
      '<div class="hub__cta">' +
      (nextStart ? '<div class="hub__next">' + ui.langBadge(lang, 38) +
        '<div class="hub__next-meta"><b>' + esc(nextStart.title) + '</b><span>' + (unit.stage ? unit.stage + ' · ' : '') + unit.code + ' · ' + (LV.focusMeta[nextStart.focus] || {}).name + ' · +' + nextStart.xp + ' XP</span></div>' +
        '<span class="chip chip--gold">' + window.ICON('bolt') + '继续</span></div>' :
        '<div class="hub__next">' + ui.langBadge(lang, 38) + '<div class="hub__next-meta"><b>这本书已全部读完</b><span>去书架换一本，随时可以重读</span></div></div>') +
      '<button class="btn btn--primary btn--block" data-continue>' + window.ICON('play') + (nextStart ? '继续冒险' : '查看学院') + '</button>' +
      '<div style="margin-top:2px">' + V.xpTrack(lv) + '</div>' +
      '</div></section>' +

      '<section class="card quest-mini"><div class="quest-mini__head">' + window.ICON('target') + '<b>每日委托</b><span>' + quests.filter(function (q) { return q.value >= q.target; }).length + ' / 3 已完成</span></div>' + questRows + '</section>' +

      '<section class="card mini-lead"><div class="quest-mini__head">' + window.ICON('trophy') + '<b>语灵亲密度榜</b><span>周榜</span></div>' + leadRows + '</section>' +

      '<section class="card guild-news"><div class="guild-news__banner">' + window.ICON('sword') + '<b>' + LV.EVENTS[0].title + '</b><span>' + LV.EVENTS[0].desc + '</span></div>' +
      '<div class="guild-news__foot"><span>星辉旅团 · 328 位旅者</span><b>' + LV.EVENTS[0].reward + '</b></div></section>' +
      '</aside></div>';
  };

  function heartBurst(n) {
    const host = document.querySelector('.habitat__center');
    if (!host) return;
    for (let i = 0; i < (n || 3); i++) {
      const h = document.createElement('span');
      h.className = 'heart-float';
      h.style.left = (35 + Math.random() * 30) + '%';
      h.style.bottom = (40 + Math.random() * 30) + '%';
      h.style.animationDelay = (i * 90) + 'ms';
      h.innerHTML = window.ICON('heart');
      host.appendChild(h);
      setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, 1300);
    }
  }

  function afterPetCare(res, okMsg) {
    if (!res.ok) { ui.toast(res.error, 'error'); ui.sfx.wrong(); return; }
    ui.sfx.coin();
    heartBurst(3);
    if (!res.achievements || !res.achievements.length || res.achievements.length === 0) ui.sfx.correct();
    ui.toast(okMsg, 'success');
    if (res.achievements && res.achievements.length) {
      res.achievements.forEach(function (a, i) { setTimeout(function () { ui.achievementToast(a); }, 350 + i * 300); });
    }
    setTimeout(function () {
      LV.app.render();
      if (res.stageUp) V.evolutionModal(res.stage);
    }, 520);
  }

  V.bindHome = function () {
    ui.$$('[data-lesson]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const lessonId = btn.getAttribute('data-lesson');
        if (btn.getAttribute('data-locked') === 'true') {
          ui.toast('先完成前面的课程，才能点亮这一关。', 'error');
          ui.sfx.wrong();
          return;
        }
        LV.lesson.start(store.get().profile.currentLang, lessonId);
      });
    });
    const cont = document.querySelector('[data-continue]');
    if (cont) cont.addEventListener('click', function () {
      const lang = store.get().profile.currentLang;
      const book = store.currentBook(lang);
      const nextLesson = book ? store.bookNextLesson(lang, book.id) : null;
      if (nextLesson) LV.lesson.start(lang, nextLesson.id);
      else location.hash = '#/academy/' + lang;
    });
    ui.$$('[data-realm]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-realm');
        store.update({ profile: { currentLang: id } });
        ui.toast('语灵已随你搬进「' + LV.getLanguage(id).realm + '」。', 'success');
        ui.sfx.swoosh();
        LV.app.render();
      });
    });
    ui.$$('[data-feed]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        afterPetCare(store.feedPet(), '喂下一颗星果，' + store.pet().name + '的饱食度恢复了。');
      });
    });
    ui.$$('[data-pet]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const res = store.petPet();
        if (res.ok) {
          heartBurst(2);
          ui.sfx.correct();
          const b = document.getElementById('pet-bubble');
          if (b) b.innerHTML = esc(V.petLine(store.pet(), 'pet')) + '<span class="pet-bubble__tag">' + esc(store.pet().name) + '</span>';
          setTimeout(function () { LV.app.render(); }, 900);
        }
        if (!res.ok) ui.toast(res.error, 'info');
      });
    });
    ui.$$('[data-play]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        afterPetCare(store.playWithPet(), '你和语灵玩了一会儿，羁绊 +2。');
      });
    });
    const fig = document.querySelector('[data-pet-figure]');
    if (fig) fig.addEventListener('click', function () { V.petDetailModal(); });
    const detail = document.querySelector('[data-open-pet-detail]');
    if (detail) detail.addEventListener('click', function () { V.petDetailModal(); });
    V.bindChrome();
  };

  /* ---------------- 学院 ---------------- */
  V.academy = function (langId) {
    const st = store.get();
    const lang = LV.getLanguage(langId || st.profile.currentLang);
    const langState = store.langState(lang.id);
    const selected = store.currentBook(lang.id);
    const selectedId = selected ? selected.id : null;
    const nextInBook = selected ? store.bookNextLesson(lang.id, selected.id) : null;
    const tabs = LV.LANGUAGES.map(function (l) {
      const ls = store.langState(l.id);
      return '<button class="lang-tab ' + (l.id === lang.id ? 'is-active' : '') + '" data-lang-tab="' + l.id + '">' +
        ui.langBadge(l, 32) + '<span><b>' + l.name + '</b><span>' + ls.done + '/' + ls.total + ' 课</span></span></button>';
    }).join('');

    const books = lang.units.map(function (unit) {
      const s = store.unitState(lang.id, unit);
      const coming = unit.comingSoon || !unit.lessons.length;
      const isSelected = unit.id === selectedId;
      const pct = s.total ? Math.round(s.done / s.total * 100) : 0;
      return '<button class="book-card ' + (isSelected ? 'is-selected' : '') + ' ' + (coming ? 'is-coming' : '') + '"' +
        (coming ? ' disabled' : ' data-open-book="' + unit.id + '"') + ' style="--bk1:' + lang.c1 + ';--bk2:' + lang.c2 + '">' +
        '<span class="book-card__spine"></span>' +
        '<span class="book-card__top"><span class="unit-code">' + (unit.stage ? esc(unit.stage) + ' · ' : '') + unit.code + '</span>' +
        (coming ? '<span class="chip chip--violet">' + window.ICON('hourglass') + '编织中</span>' :
          isSelected ? '<span class="chip chip--green">' + window.ICON('check') + '正在读</span>' :
          s.complete ? '<span class="chip chip--gold">' + window.ICON('star') + '已读完</span>' :
          '<span class="chip chip--cyan">' + window.ICON('book') + '独立书籍</span>') + '</span>' +
        '<b class="book-card__title">' + esc(unit.title) + '</b>' +
        '<span class="book-card__sub">' + esc(unit.sub) + '</span>' +
        '<span class="book-card__desc">' + esc(unit.desc) + '</span>' +
        (coming ? '<span class="book-card__meta"><span>即将上架</span><span>—</span></span>' :
          '<span class="book-card__meta"><span>' + s.done + ' / ' + s.total + ' 节</span><span>' + s.stars + ' / ' + s.maxStars + ' ★</span></span>' +
          '<span class="bar" style="display:block;height:5px;margin:2px 0 6px"><span class="bar__fill" style="width:' + pct + '%"></span></span>' +
          '<span class="book-card__cta">' + (s.complete ? '重读这本书' : (s.done ? '继续读这本书' : '打开这本书')) + window.ICON('chevronRight') + '</span>') +
        '</button>';
    }).join('');

    return '<div class="academy-head"><div><div class="academy-head__title">我的书架<span>CHOOSE A BOOK</span></div></div>' +
      '<div class="academy-head__meta"><span class="chip chip--gold">' + window.ICON('star') + '总星数 ' + store.totalStars() + '</span>' +
      '<span class="chip chip--cyan">' + window.ICON('globe') + '已探索 ' + LV.LANGUAGES.filter(function (l) { return store.langState(l.id).done > 0; }).length + ' 种语言</span></div></div>' +
      '<div class="lang-tabs">' + tabs + '</div>' +
      '<section class="course-banner" style="--cb1:' + lang.c1 + '33">' + ui.langBadge(lang, 64) +
      '<div class="course-banner__meta"><h2>' + lang.realm + '<span class="chip chip--violet">' + lang.native + '</span></h2><p>' + lang.tagline + ' · ' + lang.desc + '</p></div>' +
      '<div class="course-banner__stats">' +
      '<div class="course-banner__stat"><b>' + langState.done + '</b><span>已通关</span></div>' +
      '<div class="course-banner__stat"><b>' + langState.stars + '</b><span>获得星星</span></div>' +
      '<div class="course-banner__stat"><b>' + langState.pct + '%</b><span>世界进度</span></div>' +
      '<div class="course-banner__stat"><b>' + lang.learners + '</b><span>同行旅者</span></div></div>' +
      (nextInBook ? '<button class="btn btn--primary" data-continue style="position:relative">' + window.ICON('play') + '继续读《' + esc(selected.title) + '》</button>' :
        '<span class="chip chip--green">' + window.ICON('check') + '这本书已读完</span>') +
      '</section>' +
      '<div class="sec-head" style="margin-top:6px"><div class="sec-head__title">' + window.ICON('book') + '独立书籍</div><span class="sec-head__sub">每本书单独开始，不需要完成其他书</span></div>' +
      '<div class="bookshelf">' + books + '</div>';
  };

  V.book = function (langId, unitId) {
    const st = store.get();
    const lang = LV.getLanguage(langId || st.profile.currentLang);
    const unit = LV.getUnit(lang.id, unitId) || store.currentBook(lang.id);
    if (!unit || !unit.lessons.length) return '<div class="sec-head"><div class="sec-head__title">这本书还没有内容</div></div>';
    const s = store.unitState(lang.id, unit);
    const nextLesson = store.bookNextLesson(lang.id, unit.id);
    const counts = { vocab: 0, grammar: 0, listening: 0, speaking: 0, reading: 0, writing: 0, boss: 0 };
    unit.lessons.forEach(function (l) { if (counts[l.focus] != null) counts[l.focus]++; });
    const tags = ['vocab', 'grammar', 'listening', 'speaking', 'reading', 'writing', 'boss'].filter(function (k) { return counts[k] > 0; }).map(function (k) {
      const f = LV.focusMeta[k];
      return '<span class="chip" style="border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.03)">' + window.ICON(f.icon) + f.name + ' ' + counts[k] + '</span>';
    }).join('');
    const rows = unit.lessons.map(function (l, i) {
      const rec = st.progress[l.id];
      const f = LV.focusMeta[l.focus] || LV.focusMeta.vocab;
      return '<button class="book-lesson" data-book-lesson="' + l.id + '">' +
        '<span class="book-lesson__idx">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="book-lesson__disc" style="color:' + f.color + '">' + window.ICON(l.boss ? 'skull' : l.icon) + '</span>' +
        '<span class="book-lesson__meta"><b>' + esc(l.title) + '</b><span>' + esc(l.sub) + ' · ' + f.name + ' · ' + l.minutes + ' 分钟</span></span>' +
        '<span class="book-lesson__stars">' + (rec ? '★★★'.slice(0, rec.stars) + '☆☆☆'.slice(0, 3 - rec.stars) : '未开始') + '</span>' +
        '<span class="book-lesson__xp">+' + l.xp + ' XP</span>' +
        '</button>';
    }).join('');

    return '<div class="book-view">' +
      '<a class="book-back" href="#/academy/' + lang.id + '">' + window.ICON('arrowLeft') + ' 返回书架</a>' +
      '<section class="book-hero" style="--bk1:' + lang.c1 + ';--bk2:' + lang.c2 + '">' +
      '<div class="book-hero__spine"></div>' +
      '<div class="book-hero__meta"><span class="unit-code">' + (unit.stage ? esc(unit.stage) + ' · ' : '') + unit.code + '</span>' +
      '<h2>' + esc(unit.title) + '</h2><span class="book-hero__sub">' + esc(unit.sub) + '</span>' +
      '<p>' + esc(unit.desc) + '</p><div class="book-tags">' + tags + '</div></div>' +
      '<div class="book-hero__stats">' +
      '<div><b>' + s.done + '/' + s.total + '</b><span>章节</span></div>' +
      '<div><b>' + s.stars + '</b><span>星星</span></div>' +
      '<div><b>' + (s.total ? Math.round(s.done / s.total * 100) : 0) + '%</b><span>进度</span></div>' +
      '</div></section>' +
      (nextLesson ? '<button class="btn btn--primary" data-book-start="' + unit.id + '">' + window.ICON('play') + '从第 ' + (unit.lessons.indexOf(nextLesson) + 1) + ' 节继续</button>' :
        '<span class="chip chip--green" style="margin:14px 0 2px">' + window.ICON('check') + '这本书已全部读完，可随时重读</span>') +
      '<div class="sec-head" style="margin-top:10px"><div class="sec-head__title">' + window.ICON('layers') + '目录</div><span class="sec-head__sub">所有章节已解锁，可自由选择</span></div>' +
      '<div class="book-lessons">' + rows + '</div>' +
      '</div>';
  };

  V.bindAcademy = function () {
    ui.$$('[data-lang-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-lang-tab');
        store.update({ profile: { currentLang: id } });
        location.hash = '#/academy/' + id;
      });
    });
    ui.$$('[data-open-book]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const lang = location.hash.split('/')[2] || store.get().profile.currentLang;
        const unitId = btn.getAttribute('data-open-book');
        store.selectBook(lang, unitId);
        location.hash = '#/book/' + lang + '/' + unitId;
      });
    });
    const cont = document.querySelector('[data-continue]');
    if (cont) cont.addEventListener('click', function () {
      const lang = location.hash.split('/')[2] || store.get().profile.currentLang;
      const book = store.currentBook(lang);
      const nextLesson = book ? store.bookNextLesson(lang, book.id) : null;
      if (nextLesson) LV.lesson.start(lang, nextLesson.id);
      else ui.toast('这本书已经读完，去书架换一本吧。', 'info');
    });
    V.bindChrome();
  };

  V.bindBook = function () {
    const parts = (location.hash || '').replace(/^#\/?/, '').split('/').filter(Boolean);
    const lang = parts[1] || store.get().profile.currentLang;
    const unitId = parts[2];
    ui.$$('[data-book-lesson]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (unitId) store.selectBook(lang, unitId);
        LV.lesson.start(lang, btn.getAttribute('data-book-lesson'));
      });
    });
    const start = document.querySelector('[data-book-start]');
    if (start) start.addEventListener('click', function () {
      const unit = (unitId && store.selectBook(lang, unitId)) || store.currentBook(lang);
      const lesson = store.bookNextLesson(lang, unit.id) || unit.lessons[0];
      if (lesson) LV.lesson.start(lang, lesson.id);
    });
    V.bindChrome();
  };

  /* ---------------- 记忆星图 ---------------- */
  V.memory = function () {
    const st = store.get();
    const mem = st.memory || {};
    const rec = store.recommendedWords(8);
    const stats = store.memoryStats();
    const pct = stats.total ? Math.round(stats.known / stats.total * 100) : 0;
    const recCards = rec.map(function (w) {
      const m = mem[w.id];
      const state = m ? (m.known ? '已掌握' : '待复习') : '新词';
      const stateCls = m ? (m.known ? 'is-known' : 'is-again') : 'is-new';
      return '<article class="mem-card">' +
        '<div class="mem-card__top"><span class="mem-root">' + esc(w.root) + '</span><span class="mem-state ' + stateCls + '">' + state + '</span></div>' +
        '<b class="mem-word">' + esc(w.w) + '</b><span class="mem-ipa">' + esc(w.ipa) + '</span>' +
        '<span class="mem-zh">' + esc(w.zh) + '</span>' +
        '<span class="mem-stage">' + esc(w.stage) + ' · ' + esc(w.rootMeaning) + '</span>' +
        '<div class="mem-actions">' +
        '<button class="btn btn--ghost btn--xs" data-word-speak="' + esc(w.w) + '">' + window.ICON('volume') + '发音</button>' +
        '<button class="btn btn--primary btn--xs" data-word-known="' + w.id + '">' + window.ICON('check') + '记住了</button>' +
        '<button class="btn btn--ghost btn--xs" data-word-again="' + w.id + '">' + window.ICON('refresh') + '再复习</button>' +
        '</div></article>';
    }).join('');
    const roots = LV.ROOT_FAMILIES.map(function (f) {
      const words = f.words.map(function (w) {
        return '<button class="root-word" data-word-speak="' + esc(w.w) + '"><b>' + esc(w.w) + '</b><span>' + esc(w.zh) + '</span><em>' + esc(w.stage) + '</em></button>';
      }).join('');
      return '<div class="root-card"><button class="root-card__head" data-root-toggle>' +
        '<span class="root-badge">' + esc(f.root) + '</span><span class="root-meaning">' + esc(f.meaning) + '</span>' +
        '<span class="root-count">' + f.words.length + ' 词</span>' + window.ICON('chevronDown') + '</button>' +
        '<div class="root-card__body"><p>' + esc(f.note) + '</p><div class="root-words">' + words + '</div></div></div>';
    }).join('');

    return '<div class="academy-head"><div><div class="academy-head__title">记忆星图<span>ROOT & REVIEW</span></div></div>' +
      '<div class="academy-head__meta"><span class="chip chip--cyan">' + window.ICON('brain') + '已掌握 ' + stats.known + ' / ' + stats.total + '</span>' +
      '<span class="chip chip--gold">' + window.ICON('refresh') + '待复习 ' + stats.again + '</span></div></div>' +
      '<section class="panel"><div class="panel__head">' + window.ICON('sparkles') + '<b>推荐记忆</b><span class="chip chip--cyan">掌握度 ' + pct + '%</span></div>' +
      '<div class="panel__sub">根据你正在读的书、学段与标记情况，挑出最值得现在复习的词。</div>' +
      '<div class="rec-grid">' + (recCards || '<p class="empty-note">完成一节课后，这里会出现推荐词。</p>') + '</div></section>' +
      '<section class="panel"><div class="panel__head">' + window.ICON('layers') + '<b>词根关联</b><span class="chip chip--violet">' + LV.ROOT_FAMILIES.length + ' 个词根 · ' + LV.MEMORY_WORDS.length + ' 个词</span></div>' +
      '<div class="panel__sub">点开一个词根，把同根词串起来记。点单词可以听发音。</div>' +
      '<div class="root-grid">' + roots + '</div></section>';
  };

  V.bindMemory = function () {
    ui.$$('[data-word-speak]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.sfx.click();
        ui.speak(btn.getAttribute('data-word-speak'), 'en-US', 0.9);
      });
    });
    ui.$$('[data-word-known]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.markWord(btn.getAttribute('data-word-known'), true);
        ui.sfx.correct();
        ui.toast('记住了，推荐列表已更新。', 'success');
        const y = window.scrollY; LV.app.render(); window.scrollTo(0, y);
      });
    });
    ui.$$('[data-word-again]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        store.markWord(btn.getAttribute('data-word-again'), false);
        ui.sfx.click();
        ui.toast('已放进待复习，稍后会再提醒你。', 'info');
        const y = window.scrollY; LV.app.render(); window.scrollTo(0, y);
      });
    });
    ui.$$('[data-root-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        btn.parentElement.classList.toggle('is-open');
        ui.sfx.click();
      });
    });
    V.bindChrome();
  };

  /* ---------------- 学习轨迹 ---------------- */
  function xpChartSvg(daily) {
    const w = 620, h = 190, padL = 34, padR = 16, padT = 18, padB = 26;
    const max = Math.max(100, Math.ceil(Math.max.apply(null, daily) / 50) * 50);
    const n = daily.length;
    const innerW = w - padL - padR, innerH = h - padT - padB;
    const pts = daily.map(function (v, i) {
      return {
        x: padL + (n <= 1 ? innerW / 2 : i * innerW / (n - 1)),
        y: padT + innerH - (v / max) * innerH,
        v: v
      };
    });
    let line = 'M' + pts[0].x + ' ' + pts[0].y;
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], c = pts[i];
      const mx = (p.x + c.x) / 2;
      line += ' C' + mx + ' ' + p.y + ' ' + mx + ' ' + c.y + ' ' + c.x + ' ' + c.y;
    }
    const area = line + ' L' + pts[n - 1].x + ' ' + (h - padB) + ' L' + pts[0].x + ' ' + (h - padB) + ' Z';
    let grid = '';
    for (let i = 0; i <= 3; i++) {
      const y = padT + innerH * i / 3;
      grid += '<line class="xpchart__grid" x1="' + padL + '" y1="' + y + '" x2="' + (w - padR) + '" y2="' + y + '"/>';
      grid += '<text class="xpchart__label" x="' + (padL - 7) + '" y="' + (y + 3) + '" text-anchor="end">' + Math.round(max - max * i / 3) + '</text>';
    }
    let labels = '';
    for (let i = 0; i < n; i += 2) {
      const d = new Date();
      d.setDate(d.getDate() - (n - 1 - i));
      labels += '<text class="xpchart__label" x="' + pts[i].x + '" y="' + (h - 8) + '" text-anchor="middle">' + (d.getMonth() + 1) + '/' + d.getDate() + '</text>';
    }
    let dots = pts.map(function (p, i) {
      if (i !== n - 1 && i !== n - 2 && p.v < max * 0.4) return '';
      return '<circle class="xpchart__dot' + (i === n - 1 ? ' xpchart__dot--hi' : '') + '" cx="' + p.x + '" cy="' + p.y + '" r="' + (i === n - 1 ? 4.4 : 3) + '"><title>' + p.v + ' XP</title></circle>';
    }).join('');
    return '<div class="xpchart"><svg viewBox="0 0 ' + w + ' ' + h + '" preserveAspectRatio="none">' +
      '<defs><linearGradient id="xpLine" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#8d7bff"/><stop offset=".6" stop-color="#5b8bff"/><stop offset="1" stop-color="#3fe0d0"/></linearGradient>' +
      '<linearGradient id="xpArea" x1="0" y1="0" x2="0" y2="1"><stop stop-color="rgba(123,108,255,.32)"/><stop offset="1" stop-color="rgba(123,108,255,0)"/></linearGradient></defs>' +
      grid + '<path class="xpchart__area" d="' + area + '"/><path class="xpchart__line" d="' + line + '"/>' + dots + labels + '</svg></div>';
  }

  function radarSvg(skills) {
    const order = [
      { key: 'vocab', name: '词汇' }, { key: 'grammar', name: '语法' },
      { key: 'listening', name: '听力' }, { key: 'speaking', name: '口语' }
    ];
    const cx = 110, cy = 112, R = 64;
    let webs = '', axes = '', labels = '';
    for (let ring = 1; ring <= 4; ring++) {
      const r = R * ring / 4;
      const pts = order.map(function (o, i) {
        const a = -Math.PI / 2 + i * Math.PI / 2;
        return (cx + Math.cos(a) * r) + ',' + (cy + Math.sin(a) * r);
      });
      webs += '<polygon class="radar__web" points="' + pts.join(' ') + '"/>';
    }
    const shape = order.map(function (o, i) {
      const a = -Math.PI / 2 + i * Math.PI / 2;
      const v = Math.max(0, Math.min(100, skills[o.key] || 0));
      const r = R * v / 100;
      axes += '<line class="radar__axis" x1="' + cx + '" y1="' + cy + '" x2="' + (cx + Math.cos(a) * R) + '" y2="' + (cy + Math.sin(a) * R) + '"/>';
      labels += '<text class="radar__label" x="' + (cx + Math.cos(a) * (R + 17)) + '" y="' + (cy + Math.sin(a) * (R + 17) + 4) + '" text-anchor="middle">' + o.name + '</text>';
      return (cx + Math.cos(a) * r) + ',' + (cy + Math.sin(a) * r);
    }).join(' ');
    const dots = order.map(function (o, i) {
      const a = -Math.PI / 2 + i * Math.PI / 2;
      const v = Math.max(0, Math.min(100, skills[o.key] || 0));
      const r = R * v / 100;
      return '<circle class="radar__dot" cx="' + (cx + Math.cos(a) * r) + '" cy="' + (cy + Math.sin(a) * r) + '" r="3"/>';
    }).join('');
    return '<div class="radar"><svg viewBox="0 0 220 224">' + webs + axes +
      '<polygon class="radar__shape" points="' + shape + '"/>' + dots + labels + '</svg></div>';
  }

  function heatCells(daily) {
    return daily.map(function (v, i) {
      const lv = v <= 0 ? 0 : v < 35 ? 1 : v < 65 ? 2 : v < 95 ? 3 : 4;
      return '<span class="heat__cell ' + (lv ? 'lv' + lv : '') + ' ' + (i === daily.length - 1 ? 'is-today' : '') + '" title="' + v + ' XP"></span>';
    }).join('');
  }

  V.journey = function () {
    const st = store.get();
    const stats = st.stats;
    const pet = store.pet();
    const lv = LV.levelInfo(stats.totalXp);
    const skills = st.skills;
    const order = [
      { key: 'vocab', name: '词汇', color: '#8f7bff' },
      { key: 'grammar', name: '语法', color: '#5b8bff' },
      { key: 'listening', name: '听力', color: '#3fe0d0' },
      { key: 'speaking', name: '口语', color: '#ff8fb1' }
    ];
    const accs = Object.keys(st.progress).map(function (k) { return st.progress[k].acc; });
    const avgAcc = accs.length ? Math.round(accs.reduce(function (a, b) { return a + b; }, 0) / accs.length) : 0;
    const weekly = store.weeklyXp();
    const stage = pet.stage;
    const timeline = Object.keys(st.progress).map(function (id) {
      const parts = id.split('-');
      const langId = parts[0];
      const rec = st.progress[id];
      const meta = LV.getLesson(langId, id);
      return { id: id, rec: rec, meta: meta, langId: langId };
    }).filter(function (x) { return x.meta; }).sort(function (a, b) { return (b.rec.at || '').localeCompare(a.rec.at || ''); }).slice(0, 5);

    const tl = timeline.map(function (x) {
      return '<div class="tl-item"><span class="tl-icon ' + (x.rec.stars === 3 ? 'tl-icon--gold' : '') + '">' + window.ICON(x.meta.lesson.boss ? 'crown' : 'check') + '</span>' +
        '<div class="tl-body"><b>' + esc(x.meta.lesson.title) + ' · ' + x.rec.stars + ' 星</b>' +
        '<span>' + esc(x.meta.lang.name) + ' · ' + esc(x.meta.unit.title) + ' · 正确率 ' + x.rec.acc + '%</span></div>' +
        '<span class="tl-time">' + esc(x.rec.at || '') + '</span></div>';
    }).join('') || '<div class="empty">' + window.ICON('map') + '<span>还没有冒险记录，去完成第一节课吧。</span></div>';

    const mastery = LV.LANGUAGES.map(function (l) {
      const ls = store.langState(l.id);
      return '<div class="mastery-row">' + ui.langBadge(l, 32) +
        '<div class="mastery-row__meta"><div class="mastery-row__top"><b>' + l.name + ' · ' + l.realm + '</b><span>' + ls.done + '/' + ls.total + '</span></div>' +
        '<div class="bar"><div class="bar__fill" style="width:' + ls.pct + '%;background:linear-gradient(90deg,' + l.c1 + ',' + l.c2 + ')"></div></div></div></div>';
    }).join('');

    return '<div class="page-head"><div><h1>成长轨迹</h1><p>经验、技能与语灵的每一次呼吸都被记录在这里。</p></div>' +
      '<div class="page-head__actions"><span class="chip chip--gold">' + window.ICON('bolt') + 'Lv.' + lv.level + ' ' + lv.title + '</span>' +
      '<span class="chip chip--cyan">' + window.ICON('calendar') + '共学习 ' + stats.minutes + ' 分钟</span></div></div>' +

      '<div class="stat-grid">' +
      '<div class="stat-tile" style="--st:rgba(255,200,88,.45)"><span class="stat-tile__icon">' + window.ICON('bolt') + '</span><span class="stat-tile__label">累计经验</span>' +
      '<div class="stat-tile__value"><b>' + ui.fmt(stats.totalXp) + '</b><span>XP</span></div><span class="stat-tile__trend">' + window.ICON('chart') + '本周 +' + weekly + ' XP</span></div>' +
      '<div class="stat-tile" style="--st:rgba(255,150,90,.4)"><span class="stat-tile__icon">' + window.ICON('flame') + '</span><span class="stat-tile__label">连续学习</span>' +
      '<div class="stat-tile__value"><b>' + stats.streak + '</b><span>天</span></div><span class="stat-tile__trend ' + (stats.streak ? '' : 'stat-tile__trend--muted') + '">' + window.ICON('trophy') + '最佳 ' + stats.streakBest + ' 天</span></div>' +
      '<div class="stat-tile" style="--st:rgba(63,224,208,.4)"><span class="stat-tile__icon">' + window.ICON('book') + '</span><span class="stat-tile__label">掌握单词</span>' +
      '<div class="stat-tile__value"><b>' + stats.wordsMastered + '</b><span>个</span></div><span class="stat-tile__trend ' + (stats.wordsMastered ? '' : 'stat-tile__trend--muted') + '">' + window.ICON('target') + '平均正确率 ' + avgAcc + '%</span></div>' +
      '<div class="stat-tile" style="--st:rgba(255,143,177,.4)"><span class="stat-tile__icon">' + window.ICON('heart') + '</span><span class="stat-tile__label">语灵羁绊</span>' +
      '<div class="stat-tile__value"><b>' + pet.bond + '</b><span>/ 100</span></div><span class="stat-tile__trend">' + window.ICON('potion') + esc(pet.name) + ' · ' + stage.name + '</span></div>' +
      '</div>' +

      '<div class="journey-grid">' +
      '<section class="panel"><div class="panel__head">' + window.ICON('chart') + '<b>经验曲线</b><span class="chip chip--violet">近 14 天</span></div>' +
      '<div class="panel__sub">每一天的学习都会变成语灵成长的能量。</div>' + xpChartSvg(st.dailyXp) +
      '<div class="chart-legend"><span><i></i>每日获得 XP</span><span><i class="gold"></i>今天</span><span style="margin-left:auto">峰值 ' + Math.max.apply(null, st.dailyXp) + ' XP</span></div></section>' +
      '<section class="panel"><div class="panel__head">' + window.ICON('target') + '<b>技能雷达</b><span class="chip chip--pink">' + LV.focusMeta[store.weakSkill()].name + '待强化</span></div>' +
      '<div class="radar">' + radarSvg(skills) + '</div>' +
      '<div class="skill-legend">' + order.map(function (o) {
        return '<div class="skill-row" style="--sc:' + o.color + '"><i class="dot"></i>' + o.name + '<div class="bar"><div class="bar__fill" style="width:' + skills[o.key] + '%"></div></div><b>' + skills[o.key] + '</b></div>';
      }).join('') + '</div></section>' +
      '</div>' +

      '<section class="panel" style="margin-bottom:16px">' +
      '<div class="panel__head">' + window.ICON('potion') + '<b>语灵成长手记</b><span class="chip chip--gold">' + esc(pet.name) + ' · ' + stage.name + '</span>' +
      '<button class="btn btn--ghost btn--xs" data-pet-detail style="margin-left:auto">查看图鉴</button></div>' +
      '<div class="pet-journey">' +
      '<div class="pet-journey__art">' + window.spiritArt('happy', V.petColors(pet.species.id)) + '</div>' +
      '<div class="pet-journey__meta"><h3>' + esc(pet.name) + '<span class="chip chip--violet">' + pet.species.trait + '</span></h3>' +
      '<p>' + stage.desc + '</p>' +
      '<div class="pet-meter" style="margin-bottom:2px"><span class="pet-meter__label">成长</span><div class="bar"><div class="bar__fill" style="width:' + stage.pct + '%"></div></div><span class="pet-meter__val">' + (stage.next ? stage.toNext + ' → ' + stage.nextName : 'MAX') + '</span></div>' +
      '<div class="stage-track">' + LV.PET_STAGES.map(function (s, i) {
        return '<div class="stage-step ' + (i < stage.index ? 'is-done' : i === stage.index ? 'is-current' : '') + '"><div class="stage-step__chip"></div><span>' + s.name + '</span></div>';
      }).join('') + '</div>' +
      '<div class="care-stats"><span class="care-stat"><b>' + pet.feeds + '</b>次喂食</span><span class="care-stat"><b>' + pet.pets + '</b>次抚摸</span><span class="care-stat"><b>' + pet.plays + '</b>次玩耍</span><span class="care-stat"><b>' + stats.speakAvg + '</b>口语均分</span></div>' +
      '</div></div></section>' +

      '<div class="journey-grid">' +
      '<section class="panel heat-card"><div class="panel__head">' + window.ICON('calendar') + '<b>学习热度</b><span class="chip chip--cyan">14 天</span></div>' +
      '<div class="panel__sub">颜色越亮，说明那天喂养语灵的星尘越多。</div>' +
      '<div class="heat">' + heatCells(st.dailyXp) + '</div>' +
      '<div class="heat-legend"><span>少</span><i style="background:rgba(255,255,255,.06)"></i><i style="background:rgba(123,108,255,.25)"></i><i style="background:rgba(123,108,255,.5)"></i><i style="background:rgba(160,140,255,.75)"></i><i style="background:linear-gradient(140deg,#a98cff,#3fe0d0)"></i><span>多</span></div>' +
      '<div style="display:flex;justify-content:space-between;margin-top:14px;padding-top:12px;border-top:1px dashed rgba(255,255,255,.07)">' +
      '<span class="care-stat"><b>' + weekly + '</b>本周 XP</span><span class="care-stat"><b>' + store.totalStars() + '</b>累计星星</span><span class="care-stat"><b>' + Object.keys(st.progress).length + '</b>完成课程</span></div></section>' +
      '<section class="panel"><div class="panel__head">' + window.ICON('globe') + '<b>语言掌握度</b><span class="chip chip--violet">5 个世界</span></div>' +
      '<div class="panel__sub">完成章节与试炼，语灵会记住每一种语言的形状。</div>' +
      '<div class="lang-mastery">' + mastery + '</div></section>' +
      '</div>' +

      '<div class="journey-grid" style="grid-template-columns:1.5fr 1fr">' +
      '<section class="panel"><div class="panel__head">' + window.ICON('clock') + '<b>最近足迹</b><span class="chip">时间线</span></div>' + tl + '</section>' +
      '<section class="panel"><div class="panel__head">' + window.ICON('trophy') + '<b>本周小结</b></div>' +
      '<div class="insight" style="padding:0"><h4>你在稳定变强</h4><p>本周获得 ' + weekly + ' XP，正确率保持在 ' + avgAcc + '% 左右。语灵已经长出 ' + stage.name + ' 的羽光。</p></div>' +
      '<div class="weak-bars" style="margin-top:14px">' + order.map(function (o) {
        const weak = store.weakSkill() === o.key;
        return '<div class="weak-row ' + (weak ? 'is-weak' : '') + '"><span>' + o.name + '</span><div class="bar"><div class="bar__fill" style="width:' + skills[o.key] + '%;background:' + o.color + '"></div></div><b>' + skills[o.key] + '</b></div>';
      }).join('') + '</div>' +
      '<p style="font-size:10.5px;color:var(--dim);line-height:1.6;margin-top:12px">' + window.ICON('info') + ' 语灵建议：把最弱的一项 × 3 次短练习，比一次长练习更有效。</p>' +
      '<a class="btn btn--soft btn--block btn--sm" href="#/quest" style="margin-top:12px">' + window.ICON('compass') + '让语灵安排下一课</a></section>' +
      '</div>';
  };

  V.bindJourney = function () {
    const btn = document.querySelector('[data-pet-detail]');
    if (btn) btn.addEventListener('click', function () { V.petDetailModal(); });
    V.bindChrome();
  };

  /* ---------------- 语灵指引 ---------------- */
  let questMode = 'weak';
  let interests = ['旅行', '影视'];
  const WEAK_QUOTES = {
    speaking: '我听见你的声音里，有一点点犹豫。今天先练三句口语吧，我会在每一个音节旁边替你加油。',
    listening: '你总是想听懂每一个词，其实可以先抓住语调。今天做两段短听力，我陪你一起竖起耳朵。',
    grammar: '语法不是锁，是门轴。今天把最常转动的那一扇门修好，之后句子就会自己打开。',
    vocab: '记忆像星果，要一口一口吃。今天先收下一小把新词，剩下的交给梦里的星尘。'
  };

  V.quest = function () {
    const st = store.get();
    const pet = store.pet();
    const lang = LV.getLanguage(st.profile.currentLang);
    const weak = store.weakSkill();
    const skills = st.skills;
    const orderName = { vocab: '词汇', grammar: '语法', listening: '听力', speaking: '口语' };
    let plan = store.recommendPlan(lang.id);
    if (questMode === 'main') {
      const rank = { main: 0, weak: 1, review: 2, speak: 3, extra: 4 };
      plan = plan.slice().sort(function (a, b) { return (rank[a.kind] || 9) - (rank[b.kind] || 9); });
    } else if (questMode === 'speak') {
      const rank = { speak: 0, weak: 1, main: 2, review: 3, extra: 4 };
      plan = plan.slice().sort(function (a, b) { return (rank[a.kind] || 9) - (rank[b.kind] || 9); });
    }
    const tagIcons = { main: 'flag', weak: 'target', review: 'refresh', speak: 'mic', extra: 'sparkles' };
    const tagClass = { main: 'chip--violet', weak: 'chip--gold', review: 'chip--cyan', speak: 'chip--pink', extra: 'chip--green' };

    const cards = plan.length ? plan.map(function (t, i) {
      const f = LV.focusMeta[t.lesson.focus] || LV.focusMeta.vocab;
      return '<div class="plan-card" style="--pc:' + f.color + '">' +
        '<span class="plan-card__num">' + String(i + 1).padStart(2, '0') + '</span>' +
        '<span class="plan-card__icon" style="color:' + f.color + '">' + window.ICON(t.lesson.boss ? 'skull' : t.lesson.icon) + '</span>' +
        '<div class="plan-card__meta"><div class="plan-card__top"><b>' + esc(t.lesson.title) + '</b><span class="chip ' + (tagClass[t.kind] || 'chip--violet') + '">' + window.ICON(tagIcons[t.kind] || 'sparkles') + t.tag + '</span></div>' +
        '<p>' + esc(t.reason) + '</p>' +
        '<small><i>' + window.ICON('layers') + esc(t.unit.title) + '</i><i>' + window.ICON('bolt') + '+' + t.lesson.xp + ' XP</i><i>' + window.ICON('clock') + '约 ' + t.lesson.minutes + ' 分钟</i></small></div>' +
        '<button class="btn btn--primary btn--sm plan-card__go" data-start-lesson="' + t.lesson.id + '" data-lang="' + lang.id + '">' + window.ICON('play') + (t.kind === 'review' ? '复习' : '开始') + '</button></div>';
    }).join('') : '<div class="card plan-done">' + window.ICON('crown') + '<b>这个世界的课程都被你点亮了</b><span>去其他语言世界，或等语灵编织新章节。</span></div>';

    const interestList = ['旅行', '影视', '商务', '音乐', '美食', '游戏'];
    const rows = [
      { label: '今天', title: plan[0] ? '主线 · ' + plan[0].lesson.title : '自由复习', desc: '+' + (plan[0] ? plan[0].lesson.xp : 20) + ' XP · 语灵陪伴', state: 'is-active' },
      { label: '明天', title: plan[1] ? plan[1].lesson.title : '复习已学词汇', desc: plan[1] ? plan[1].tag : '巩固记忆', state: '' },
      { label: '周三', title: '口语跟读 × 1', desc: '维持发声记忆', state: '' },
      { label: '周四', title: plan[2] ? plan[2].lesson.title : '听力小练习', desc: plan[2] ? plan[2].tag : '约 5 分钟', state: '' },
      { label: '周五', title: '公会听力挑战', desc: '20:00 · 与旅者一起', state: '' },
      { label: '周六', title: '自由探索', desc: '任选一个语言世界', state: '' },
      { label: '周日', title: '复盘与喂养', desc: '给语灵一个完整周末', state: '' }
    ];
    const schedule = rows.map(function (r) {
      return '<div class="sch-row ' + r.state + '"><span class="sch-day">' + r.label + '</span><span class="sch-dot"></span>' +
        '<div class="sch-body"><b>' + esc(r.title) + '</b><span>' + esc(r.desc) + '</span></div></div>';
    }).join('');

    return '<div class="page-head"><div><h1>语灵指引</h1><p>' + esc(pet.name) + ' 会根据你的答题表现、记忆曲线和兴趣，每天重新写一份学习剧本。</p></div>' +
      '<div class="page-head__actions"><div class="seg" id="quest-mode">' +
      '<button class="seg__btn ' + (questMode === 'weak' ? 'is-active' : '') + '" data-qmode="weak">弱项优先</button>' +
      '<button class="seg__btn ' + (questMode === 'main' ? 'is-active' : '') + '" data-qmode="main">主线推进</button>' +
      '<button class="seg__btn ' + (questMode === 'speak' ? 'is-active' : '') + '" data-qmode="speak">口语冲刺</button></div></div></div>' +

      '<section class="mentor-card"><div class="mentor-card__pet">' + window.spiritArt(weak === 'speaking' ? 'star' : 'happy', V.petColors(pet.species.id)) + '</div>' +
      '<div class="mentor-card__body"><div class="mentor-card__tag">' + window.ICON('sparkles') + '今日语灵观察 · ' + orderName[weak] + '最需要你</div>' +
      '<div class="mentor-card__quote">“' + esc(WEAK_QUOTES[weak]) + '”</div>' +
      '<div class="mentor-card__meta"><span class="chip chip--gold">' + window.ICON('bolt') + '今日目标 ' + st.profile.dailyGoal + ' XP</span>' +
      '<span class="chip chip--pink">' + window.ICON('heart') + '羁绊 ' + pet.bond + '</span>' +
      '<span class="chip chip--cyan">' + window.ICON('clock') + '预计 ' + plan.reduce(function (s, t) { return s + t.lesson.minutes; }, 0) + ' 分钟</span></div>' +
      '</div></section>' +

      '<div class="plan-layout"><div class="plan-list">' + cards + '</div>' +
      '<div class="insight-stack">' +
      '<section class="card insight"><div class="insight__head">' + window.ICON('target') + '能力切片</div>' +
      '<div class="weak-bars">' + Object.keys(orderName).map(function (k) {
        return '<div class="weak-row ' + (k === weak ? 'is-weak' : '') + '"><span>' + orderName[k] + '</span><div class="bar"><div class="bar__fill" style="width:' + skills[k] + '%;background:' + (k === weak ? 'var(--gold)' : 'var(--grad-brand)') + '"></div></div><b>' + skills[k] + '</b></div>';
      }).join('') + '</div>' +
      '<p style="margin-top:9px">' + window.ICON('info') + ' 评分来自最近 8 次练习，语灵会随表现实时更新。</p></section>' +

      '<section class="card insight"><div class="insight__head">' + window.ICON('brain') + '学习画像</div>' +
      '<div class="tag-cloud"><span class="chip chip--violet">视觉型记忆</span><span class="chip chip--cyan">夜行型</span><span class="chip chip--gold">连击偏好</span><span class="chip chip--pink">开口需要陪伴</span></div>' +
      '<p style="margin-top:10px">你在晚间 21:00 - 23:00 的正确率比早晨高 12%，语灵会优先把新词安排在这个时段。</p></section>' +

      '<section class="card insight"><div class="insight__head">' + window.ICON('pin') + '兴趣词库</div>' +
      '<p style="margin-bottom:9px">选择你感兴趣的主题，语灵会把例句换成你的世界。</p>' +
      '<div class="interest-list">' + interestList.map(function (t) {
        return '<button class="interest ' + (interests.indexOf(t) >= 0 ? 'is-on' : '') + '" data-interest="' + t + '">' +
          window.ICON(interests.indexOf(t) >= 0 ? 'check' : 'plus') + t + '<b>' + (interests.indexOf(t) >= 0 ? '已加入' : '选择') + '</b></button>';
      }).join('') + '</div></section>' +

      '<section class="card insight"><div class="insight__head">' + window.ICON('calendar') + '七日计划</div>' +
      '<div class="schedule">' + schedule + '</div></section>' +
      '</div></div>';
  };

  V.bindQuest = function () {
    ui.$$('[data-qmode]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        questMode = btn.getAttribute('data-qmode');
        ui.sfx.click();
        LV.app.render();
      });
    });
    ui.$$('[data-start-lesson]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        LV.lesson.start(btn.getAttribute('data-lang'), btn.getAttribute('data-start-lesson'));
      });
    });
    ui.$$('[data-interest]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const t = btn.getAttribute('data-interest');
        const idx = interests.indexOf(t);
        if (idx >= 0) interests.splice(idx, 1);
        else interests.push(t);
        ui.sfx.click();
        ui.toast(idx >= 0 ? '已移除兴趣：' + t : '语灵记下了：你喜欢' + t, 'success');
        LV.app.render();
      });
    });
    V.bindChrome();
  };

  /* ---------------- 公会 ---------------- */
  let feedTab = '推荐';
  let composeTag = '分享';
  let composeText = '';
  let openComments = {};

  V.guild = function () {
    if (store.prefillCompose) {
      composeText = store.prefillCompose;
      store.prefillCompose = null;
    }
    const st = store.get();
    const profile = st.profile;
    const posts = store.posts();
    const filtered = posts.filter(function (p) {
      if (feedTab === '关注') return ['u_night', 'u_kenji', 'u_luna', 'u_momo'].indexOf(p.userId) >= 0;
      if (feedTab === '最新') return true;
      return true;
    });
    const users = LV.COMMUNITY_USERS;

    const postHtml = filtered.map(function (p) {
      const isMine = p.userId === 'me';
      const u = isMine ? { name: profile.name, avatar: profile.avatar, level: LV.levelInfo(st.stats.totalXp).level, streak: st.stats.streak } : (users[p.userId] || { name: '旅者', avatar: 'aria', level: 10 });
      const liked = store.isLiked(p.id);
      const comments = p.comments || [];
      const showC = !!openComments[p.id];
      const ach = p.achievement;
      return '<article class="post" data-post="' + p.id + '">' +
        '<div class="post__head">' + ui.avatar(u.avatar, 38) +
        '<div class="post__user"><b>' + esc(u.name) + '<span class="lvl">Lv.' + (u.level || 10) + '</span></b>' +
        '<span>' + esc(p.time) + ' · ' + (u.streak ? '连续 ' + u.streak + ' 天' : '刚刚加入') + '</span></div>' +
        '<span class="post__tag">' + esc(p.tag || '分享') + '</span></div>' +
        '<div class="post__text">' + esc(p.text) + '</div>' +
        (ach ? '<div class="post-ach">' + ui.medal({ icon: ach.icon, rarity: ach.rarity }, 40) +
          '<div><b>' + esc(ach.name) + '</b><span>成就解锁 · ' + (LV.RARITY[ach.rarity] || {}).name + '</span></div>' +
          '<span class="chip chip--gold">' + window.ICON('trophy') + '已收藏</span></div>' : '') +
        '<div class="post__actions">' +
        '<button class="post-act ' + (liked ? 'is-liked' : '') + '" data-like="' + p.id + '">' + window.ICON('like') + '<span>' + p.likes + '</span></button>' +
        '<button class="post-act" data-comment="' + p.id + '">' + window.ICON('message') + '<span>' + comments.length + '</span></button>' +
        '<button class="post-act post-act--share" data-share="' + p.id + '">' + window.ICON('share') + '<span>分享</span></button></div>' +
        (showC ? '<div class="post-comments">' + comments.map(function (c) {
          return '<div class="comment">' + ui.avatar(c.avatar, 26) + '<div class="comment__body"><b>' + esc(c.user) + '</b>' + esc(c.text) + '<span>' + esc(c.time) + '</span></div></div>';
        }).join('') +
        '<form class="comment-input" data-comment-form="' + p.id + '"><input class="input" placeholder="写下你的回应…" maxlength="120"><button class="btn btn--primary btn--xs" type="submit">' + window.ICON('send') + '</button></form></div>' : '') +
        '</article>';
    }).join('');

    const leadRows = LV.LEADERBOARD.map(function (p) {
      return '<div class="lead-row"><span class="lead-row__rank">' + p.rank + '</span>' + ui.avatar(p.avatar, 26) +
        '<div class="lead-row__meta"><b>' + esc(p.name) + '</b><span>' + esc(p.pet) + ' · Lv.' + p.level + '</span></div>' +
        '<span class="lead-row__trend ' + (p.change > 0 ? 'up' : p.change < 0 ? 'down' : '') + '">' + (p.change > 0 ? '↑' : p.change < 0 ? '↓' : '–') + '</span>' +
        '<span class="lead-row__xp">' + ui.fmt(p.xp) + '</span></div>';
    }).join('');
    const myRank = '<div class="lead-row is-me"><span class="lead-row__rank">12</span>' + ui.avatar(profile.avatar, 26) +
      '<div class="lead-row__meta"><b>' + esc(profile.name) + '（你）</b><span>' + esc(store.pet().name) + ' · 亲密度 ' + store.pet().bond + '</span></div>' +
      '<span class="lead-row__trend up">↑</span><span class="lead-row__xp">' + ui.fmt(store.weeklyXp()) + '</span></div>';

    const gallery = LV.PET_GALLERY.map(function (p) {
      const s = LV.PET_SPECIES_BY_ID(p.species);
      return '<div class="pet-mini" title="' + p.vibe + '">' + window.spiritArt('happy', [s.c1, s.c2, s.c3]) +
        '<b>' + p.name + '</b><span>' + p.owner + ' · ' + (LV.PET_STAGES[p.stage - 1] || {}).name + '</span><i>羁绊 ' + p.bond + '</i></div>';
    }).join('');

    const events = LV.EVENTS.map(function (e) {
      return '<div class="event" data-event="' + e.id + '"><div class="event__date"><b>' + e.day + '</b><span>' + e.month + '月</span></div>' +
        '<div class="event__body"><b>' + e.title + '</b><span>' + e.desc + '</span></div>' +
        '<span class="event__reward">' + e.reward + '</span></div>';
    }).join('');

    return '<div class="page-head"><div><h1>星辉公会</h1><p>和 328 位旅者一起，把语言练成一场有回声的冒险。</p></div>' +
      '<div class="page-head__actions"><span class="chip chip--gold">' + window.ICON('flame') + '本周公会榜 #' + LV.GUILD.rank + '</span>' +
      '<span class="chip chip--cyan">' + window.ICON('users') + LV.GUILD.members + ' 位旅者</span></div></div>' +

      '<section class="guild-banner"><div class="guild-emblem">' + window.ICON('sword') + '</div>' +
      '<div class="guild-banner__meta"><h2>' + LV.GUILD.name + '<span class="chip chip--gold">' + window.ICON('crown') + '第 12 名</span></h2><p>公会将共同喂养一只「团魂语灵」，本周已连续点亮 ' + LV.GUILD.streak + ' 天。</p></div>' +
      '<div class="guild-banner__stats"><div class="guild-stat"><b>' + LV.GUILD.members + '</b><span>旅者</span></div><div class="guild-stat"><b>' + ui.fmt(LV.GUILD.weeklyXp) + '</b><span>本周 XP</span></div></div>' +
      '<div class="guild-goal"><div class="guild-goal__top"><span>公会周目标</span><b>' + Math.round(LV.GUILD.weeklyXp / LV.GUILD.goal * 100) + '%</b></div>' +
      '<div class="bar"><div class="bar__fill" style="width:' + Math.round(LV.GUILD.weeklyXp / LV.GUILD.goal * 100) + '%"></div></div>' +
      '<div class="guild-goal__top" style="margin-top:5px"><span>' + ui.fmt(LV.GUILD.weeklyXp) + ' / ' + ui.fmt(LV.GUILD.goal) + ' XP</span><span>还差 ' + ui.fmt(LV.GUILD.goal - LV.GUILD.weeklyXp) + '</span></div></div>' +
      '</section>' +

      '<div class="guild-layout"><div class="feed">' +
      '<div class="feed-toolbar"><b>旅者动态</b><div class="seg">' + ['推荐', '关注', '最新'].map(function (t) {
        return '<button class="seg__btn ' + (feedTab === t ? 'is-active' : '') + '" data-feed-tab="' + t + '">' + t + '</button>';
      }).join('') + '</div><span class="chip chip--violet" style="margin-left:auto">' + window.ICON('sparkles') + '语灵广场</span></div>' +

      '<form class="composer" id="composer"><div class="composer__top">' + ui.avatar(profile.avatar, 36) +
      '<textarea id="compose-text" placeholder="分享今天的战绩、疑问，或者晒一晒你的语灵…" maxlength="300">' + esc(composeText) + '</textarea></div>' +
      '<div class="composer__foot">' + ['分享', '求助', '战绩', '组队'].map(function (t) {
        return '<button type="button" class="composer__tag ' + (composeTag === t ? 'is-active' : '') + '" data-compose-tag="' + t + '">#' + t + '</button>';
      }).join('') +
      '<button class="btn btn--primary btn--sm" type="submit">' + window.ICON('send') + '发布</button></div></form>' +

      '<div class="posts">' + postHtml + '</div>' +
      '<div class="load-more"><button class="btn btn--ghost btn--sm" data-load-more>' + window.ICON('refresh') + '加载更多动态</button></div>' +
      '</div>' +

      '<aside class="guild-side">' +
      '<section class="side-card"><div class="side-card__head">' + window.ICON('trophy') + '<b>本周亲密度榜</b><span class="chip chip--gold">黄金联盟</span></div>' +
      '<div class="lead-list">' + leadRows + myRank + '</div>' +
      '<div class="rank-note"><span>距离上一名还差 <b>' + ui.fmt(Math.max(0, 2310 - store.weeklyXp())) + ' XP</b></span><span>剩余 2 天</span></div></section>' +

      '<section class="side-card"><div class="side-card__head">' + window.ICON('potion') + '<b>语灵图鉴</b><span class="chip chip--violet">人气 Top 6</span></div>' +
      '<div class="pet-gallery">' + gallery + '</div></section>' +

      '<section class="side-card"><div class="side-card__head">' + window.ICON('calendar') + '<b>公会日程</b><span class="chip chip--cyan">12 月</span></div>' +
      '<div class="event-list">' + events + '</div></section>' +

      '<section class="side-card" style="background:linear-gradient(150deg,rgba(255,143,177,.12),rgba(123,108,255,.08));border-color:rgba(255,143,177,.2)">' +
      '<div class="side-card__head">' + window.ICON('sword') + '<b>公会挑战</b></div>' +
      '<h4 style="font-family:var(--disp);font-size:15px;margin-bottom:3px">今晚 20:00 · 听力接力</h4>' +
      '<p style="font-size:10.5px;color:var(--dim);line-height:1.6">与公会成员接力完成 50 段听力，达成后全员获得 300 宝石。</p>' +
      '<button class="btn btn--soft btn--block btn--sm" style="margin-top:10px" data-event="guild">' + window.ICON('bell') + '报名参加</button></section>' +
      '</aside></div>';
  };

  V.bindGuild = function () {
    ui.$$('[data-feed-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        feedTab = btn.getAttribute('data-feed-tab');
        ui.sfx.click();
        LV.app.render();
      });
    });
    const text = document.getElementById('compose-text');
    if (text) text.addEventListener('input', function () { composeText = text.value; });
    ui.$$('[data-compose-tag]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        composeTag = btn.getAttribute('data-compose-tag');
        ui.$$('[data-compose-tag]').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
      });
    });
    const composer = document.getElementById('composer');
    if (composer) composer.addEventListener('submit', function (e) {
      e.preventDefault();
      const val = (document.getElementById('compose-text').value || '').trim();
      if (!val) { ui.toast('先写点什么再发布吧。', 'error'); return; }
      store.addPost(val, composeTag);
      composeText = '';
      ui.sfx.correct();
      const achs = store.grantAchievements();
      ui.toast('动态已发布到语灵广场。', 'success');
      achs.forEach(function (a, i) { setTimeout(function () { ui.achievementToast(a); }, 300 + i * 260); });
      LV.app.render();
    });
    ui.$$('[data-like]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const liked = store.toggleLike(btn.getAttribute('data-like'));
        ui.sfx.click();
        LV.app.render();
        if (liked) ui.confetti.burst(window.innerWidth - 100, window.innerHeight - 140, 16, Math.PI, ['#ff8fb1', '#ff5f7e']);
      });
    });
    ui.$$('[data-comment]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const id = btn.getAttribute('data-comment');
        openComments[id] = !openComments[id];
        ui.sfx.click();
        LV.app.render();
      });
    });
    ui.$$('[data-comment-form]').forEach(function (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        const id = form.getAttribute('data-comment-form');
        const input = form.querySelector('input');
        const c = store.addComment(id, input.value);
        if (!c) return;
        openComments[id] = true;
        ui.toast('回应已送达。', 'success');
        LV.app.render();
      });
    });
    ui.$$('[data-share]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.toast('链接已复制（演示模式不会真的写剪贴板）。', 'info');
        ui.sfx.click();
      });
    });
    ui.$$('[data-event]').forEach(function (el) {
      el.addEventListener('click', function () {
        ui.toast('已为你留好位置，记得准时上线。', 'success');
        ui.sfx.coin();
      });
    });
    const more = document.querySelector('[data-load-more]');
    if (more) more.addEventListener('click', function () {
      ui.toast('没有更多动态了，去发一条吧。', 'info');
      ui.sfx.click();
    });
    V.bindChrome();
  };

  /* ---------------- 成就 ---------------- */
  let achFilter = 'all';
  V.trophies = function () {
    const all = store.achievements();
    const unlocked = all.filter(function (a) { return a.unlocked; });
    const legend = unlocked.filter(function (a) { return a.rarity === 'legendary'; }).length;
    const filtered = all.filter(function (a) {
      if (achFilter === 'unlocked') return a.unlocked;
      if (achFilter === 'locked') return !a.unlocked;
      if (achFilter === 'pet') return a.cat === '语灵';
      return true;
    });
    const cards = filtered.map(function (a) {
      const r = LV.RARITY[a.rarity] || LV.RARITY.common;
      const pct = Math.min(100, Math.round((a.rawValue || 0) / a.target * 100));
      return '<button class="ach-card ' + (a.unlocked ? '' : 'is-locked') + '" style="--am:' + r.c1 + '" data-ach="' + a.id + '">' +
        ui.medal(a, 52, !a.unlocked) +
        '<div class="ach-card__body"><h4>' + esc(a.name) + '<span class="ach-card__rarity" style="--am:' + r.c1 + '">' + r.name + '</span></h4>' +
        '<p>' + esc(a.desc) + '</p>' +
        '<div class="ach-card__foot"><div class="bar"><div class="bar__fill" style="width:' + (a.unlocked ? 100 : pct) + '%;background:linear-gradient(90deg,' + r.c1 + ',' + r.c2 + ')"></div></div>' +
        '<div class="ach-card__meta"><span>' + (a.unlocked ? '已完成' : (a.value + ' / ' + a.target)) + '</span><span>+' + a.xp + ' XP</span></div></div>' +
        (a.unlockedAt ? '<div class="ach-card__date">' + window.ICON('check') + a.unlockedAt + ' 解锁</div>' : '') +
        '</div></button>';
    }).join('');

    return '<div class="trophy-head"><div class="trophy-head__medal">' + ui.medal({ icon: 'crown', rarity: 'legendary' }, 92, false) + '</div>' +
      '<div class="trophy-head__meta"><h1>成就殿堂</h1><p>每一次坚持、每一句开口，都会在这里凝成一枚徽记。</p>' +
      '<div class="trophy-head__bar"><b>' + unlocked.length + '</b><span>/ ' + all.length + '</span><div class="bar"><div class="bar__fill" style="width:' + Math.round(unlocked.length / all.length * 100) + '%"></div></div><span>' + Math.round(unlocked.length / all.length * 100) + '%</span></div></div>' +
      '<div class="trophy-head__stats"><div class="trophy-stat"><b>' + unlocked.length + '</b><span>已解锁</span></div>' +
      '<div class="trophy-stat"><b>' + legend + '</b><span>传说徽记</span></div>' +
      '<div class="trophy-stat"><b>' + store.totalStars() + '</b><span>累计星星</span></div></div></div>' +

      '<div class="filter-row"><div class="seg">' +
      [['all', '全部'], ['unlocked', '已解锁'], ['locked', '待解锁'], ['pet', '语灵']].map(function (f) {
        return '<button class="seg__btn ' + (achFilter === f[0] ? 'is-active' : '') + '" data-ach-filter="' + f[0] + '">' + f[1] + '</button>';
      }).join('') + '</div><span class="chip chip--gold" style="margin-left:8px">' + window.ICON('bolt') + '成就奖励会直接喂养语灵</span></div>' +

      '<div class="ach-grid">' + (cards || '<div class="empty">' + window.ICON('trophy') + '<span>这里还没有徽记，去完成一节课吧。</span></div>') + '</div>';
  };

  V.bindTrophies = function () {
    ui.$$('[data-ach-filter]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        achFilter = btn.getAttribute('data-ach-filter');
        ui.sfx.click();
        LV.app.render();
      });
    });
    ui.$$('[data-ach]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const a = store.achievementById(btn.getAttribute('data-ach'));
        if (a) V.achievementModal(a);
      });
    });
    V.bindChrome();
  };

  /* ---------------- 弹窗集合 ---------------- */
  V.achievementModal = function (a) {
    const r = LV.RARITY[a.rarity] || LV.RARITY.common;
    ui.modal({
      title: '成就徽记',
      sub: (a.unlocked ? '已于 ' + a.unlockedAt + ' 解锁' : '继续学习即可解锁'),
      className: 'modal--confirm',
      body: '<div style="display:flex;flex-direction:column;align-items:center;gap:12px;padding:8px 0 4px">' +
        ui.medal(a, 104, !a.unlocked) +
        '<div style="text-align:center"><div style="font-family:var(--disp);font-size:22px;font-weight:800">' + esc(a.name) + '</div>' +
        '<span class="chip" style="margin-top:6px;color:' + r.c1 + ';border-color:' + r.c1 + '55;background:' + r.c1 + '14">' + r.name + '</span>' +
        '<p style="font-size:12px;color:var(--muted);margin-top:10px;line-height:1.7">' + esc(a.desc) + '</p></div>' +
        '<div class="bar" style="width:100%"><div class="bar__fill" style="width:' + (a.unlocked ? 100 : Math.round(a.rawValue / a.target * 100)) + '%;background:linear-gradient(90deg,' + r.c1 + ',' + r.c2 + ')"></div></div>' +
        '<div style="display:flex;justify-content:space-between;width:100%;font-size:10px;color:var(--dim);font-weight:800"><span>进度 ' + a.value + ' / ' + a.target + '</span><span>奖励 +' + a.xp + ' XP · 语灵成长 +12</span></div>' +
        '</div>',
      actions: '<button class="btn btn--primary" data-close>' + window.ICON('check') + '收下徽记</button>'
    });
  };

  V.petDetailModal = function () {
    const pet = store.pet();
    const stage = pet.stage;
    const st = store.get();
    const stages = LV.PET_STAGES.map(function (s, i) {
      const cur = i === stage.index;
      const done = i < stage.index;
      return '<div class="stage-item ' + (cur ? 'is-current' : '') + ' ' + (done ? 'is-done' : '') + ' ' + (i > stage.index ? 'is-locked' : '') + '">' +
        '<span class="stage-item__no">' + (i + 1) + '</span><div style="flex:1"><b>' + s.name + '</b><span>' + s.desc + '</span></div>' +
        window.ICON(done ? 'check' : cur ? 'sparkles' : 'lock') + '</div>';
    }).join('');
    ui.modal({
      title: '语灵图鉴',
      sub: '学习即喂养 · 每节课都会让 ' + esc(pet.name) + ' 长大一点',
      className: 'modal--wide',
      body: '<div class="pet-detail">' +
        '<div class="pet-detail__hero"><div class="pet-detail__art">' + window.spiritArt(pet.mood === 'hungry' ? 'calm' : 'happy', V.petColors(pet.species.id)) + '</div>' +
        '<div><div class="pet-detail__name">' + esc(pet.name) + '<span class="chip chip--violet">' + pet.species.name + '</span><span class="chip chip--gold">' + stage.name + '</span></div>' +
        '<div class="pet-detail__sub">' + esc(pet.species.desc) + '</div>' +
        '<div class="pet-detail__meters">' +
        '<div class="pd-meter"><span>饱食</span><div class="bar bar--gold"><div class="bar__fill" style="width:' + pet.fullness + '%"></div></div><b>' + pet.fullness + '</b></div>' +
        '<div class="pd-meter"><span>羁绊</span><div class="bar bar--pink"><div class="bar__fill" style="width:' + pet.bond + '%"></div></div><b>' + pet.bond + '</b></div>' +
        '<div class="pd-meter"><span>成长</span><div class="bar"><div class="bar__fill" style="width:' + stage.pct + '%"></div></div><b>' + stage.pct + '%</b></div>' +
        '</div>' +
        '<div class="pd-note">' + window.ICON('sparkles') + ' 下一阶段：' + (stage.next ? '<b>' + stage.nextName + '</b> · 还差 ' + stage.toNext + ' 成长' : '已达到最高形态') + '<br>' + stage.perk + '</div>' +
        '</div></div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn--gold btn--sm" data-pd-feed>' + window.ICON('sparkles') + '喂星果（' + pet.food + '）</button>' +
        '<button class="btn btn--ghost btn--sm" data-pd-pet>' + window.ICON('heart') + '抚摸（' + Math.max(0, 5 - pet.pettedToday) + '）</button>' +
        '<button class="btn btn--ghost btn--sm" data-pd-play>' + window.ICON('star') + '玩耍</button>' +
        '<span class="chip chip--cyan" style="margin-left:auto">今日已喂养 ' + pet.fedToday + ' 次</span></div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:4px">' +
        '<div><div class="panel__head" style="margin-bottom:9px">' + window.ICON('potion') + '<b style="font-size:13px">进化阶段</b></div><div class="stage-list">' + stages + '</div></div>' +
        '<div><div class="panel__head" style="margin-bottom:9px">' + window.ICON('sparkles') + '<b style="font-size:13px">成长档案</b></div>' +
        '<div class="perks">' +
        '<div class="perk">' + window.ICON('check') + '<span>累计喂养 <b>' + pet.feeds + '</b> 次，抚摸 <b>' + pet.pets + '</b> 次，一起玩了 <b>' + pet.plays + '</b> 次。</span></div>' +
        '<div class="perk">' + window.ICON('check') + '<span>收养于 ' + esc(pet.adopted) + '，与你相伴 ' + Math.max(1, Math.round((Date.now() - new Date(pet.adopted).getTime()) / 86400000)) + ' 天。</span></div>' +
        '<div class="perk">' + window.ICON('sparkles') + '<span>当前形态被动：' + stage.perk + '</span></div>' +
        '<div class="perk">' + window.ICON('bolt') + '<span>完成一节课可获得 星果 +2~3、成长 +22~55、羁绊 +2。</span></div>' +
        '</div>' +
        '<div style="margin-top:12px;padding:10px 12px;border-radius:12px;background:rgba(123,108,255,.07);border:1px solid rgba(123,108,255,.16)">' +
        '<div style="font-size:9.5px;color:var(--dim);font-weight:800;margin-bottom:4px">羁绊等级 · ' + (pet.bond >= 80 ? '灵魂共鸣' : pet.bond >= 60 ? '形影不离' : pet.bond >= 30 ? '逐渐亲近' : '刚刚熟悉') + '</div>' +
        '<div class="bar bar--pink"><div class="bar__fill" style="width:' + pet.bond + '%"></div></div></div>' +
        '</div></div></div>',
      onMount: function (wrap) {
        wrap.querySelector('[data-pd-feed]').addEventListener('click', function () { V.petModalAction('feed'); });
        wrap.querySelector('[data-pd-pet]').addEventListener('click', function () { V.petModalAction('pet'); });
        wrap.querySelector('[data-pd-play]').addEventListener('click', function () { V.petModalAction('play'); });
      }
    });
  };

  V.petModalAction = function (kind) {
    const res = kind === 'feed' ? store.feedPet() : kind === 'pet' ? store.petPet() : store.playWithPet();
    if (!res.ok) { ui.toast(res.error, 'error'); ui.sfx.wrong(); return; }
    ui.sfx.correct();
    ui.closeModal();
    if (res.achievements) res.achievements.forEach(function (a, i) { setTimeout(function () { ui.achievementToast(a); }, 250 + i * 260); });
    setTimeout(function () {
      LV.app.render();
      if (res.stageUp) V.evolutionModal(res.stage);
      else V.petDetailModal();
    }, 300);
  };

  V.evolutionModal = function (stage) {
    const pet = store.pet();
    ui.sfx.levelup();
    ui.confetti.rain();
    ui.modal({
      className: 'modal--wide',
      closable: false,
      body: '<div class="evolve-stage">' + window.spiritArt('star', V.petColors(pet.species.id)) +
        '<h3>进化之光</h3>' +
        '<div class="evolve-arrow">' + pet.species.name + ' <span class="ico">' + window.ICON('arrowRight') + '</span> ' + stage.name + '</div>' +
        '<p>' + esc(stage.desc) + '<br><b style="color:#ffd982">' + esc(stage.perk) + '</b></p>' +
        '<button class="btn btn--gold btn--lg" data-close style="margin-top:6px">' + window.ICON('sparkles') + '抱抱长大的 ' + esc(pet.name) + '</button></div>'
    });
  };

  V.profileModal = function () {
    const st = store.get();
    const lv = LV.levelInfo(st.stats.totalXp);
    const pet = store.pet();
    ui.modal({
      title: '旅者档案',
      className: 'modal--wide',
      body: '<div class="profile-head">' + ui.avatar(st.profile.avatar, 60) +
        '<div><b>' + esc(st.profile.name) + '</b><span>' + esc(st.profile.email) + '</span>' +
        '<span class="chip chip--gold" style="margin-top:4px">' + window.ICON('bolt') + 'Lv.' + lv.level + ' ' + lv.title + '</span></div>' +
        '<div style="margin-left:auto;text-align:right"><div style="font-size:9px;color:var(--dim);font-weight:800">语灵伙伴</div><b style="font-family:var(--disp);font-size:15px">' + esc(pet.name) + '</b><div style="font-size:9px;color:var(--gold);font-weight:800">羁绊 ' + pet.bond + '</div></div></div>' +
        '<div class="stat-line"><span>加入时间</span><b>' + st.profile.joined + '</b></div>' +
        '<div class="stat-line"><span>累计经验</span><b>' + ui.fmt(st.stats.totalXp) + ' XP</b></div>' +
        '<div class="stat-line"><span>完成课程</span><b>' + Object.keys(st.progress).length + ' 节</b></div>' +
        '<div class="stat-line"><span>连续学习</span><b>' + st.stats.streak + ' 天（最佳 ' + st.stats.streakBest + '）</b></div>' +
        '<div class="field" style="margin-top:16px"><label class="field__label">更换旅者形象</label><div class="avatar-grid">' + LV.AVATARS.map(function (a) {
          return '<button class="avatar-opt ' + (st.profile.avatar === a.id ? 'is-active' : '') + '" data-pa="' + a.id + '">' + ui.avatar(a.id, 40) + '</button>';
        }).join('') + '</div></div>' +
        '<div class="settings-row"><span class="settings-row__icon">' + window.ICON('volume') + '</span><div class="settings-row__body"><b>游戏音效</b><span>答题、升级与喂养的合成音效</span></div><button class="switch ' + (st.profile.sound ? 'is-on' : '') + '" data-switch-sound></button></div>' +
        '<div class="settings-row"><span class="settings-row__icon">' + window.ICON('target') + '</span><div class="settings-row__body"><b>每日目标</b><span>语灵会按这个目标安排学习量</span></div>' +
        '<div class="seg">' + [15, 30, 50, 80].map(function (g) {
          return '<button class="seg__btn ' + (st.profile.dailyGoal === g ? 'is-active' : '') + '" data-goal-set="' + g + '">' + g + '</button>';
        }).join('') + '</div></div>' +
        '<div class="settings-row"><span class="settings-row__icon">' + window.ICON('download') + '</span><div class="settings-row__body"><b>导出学习数据</b><span>备份账号、进度、语灵与记忆；文件含账号信息，请勿公开分享</span></div><button class="btn btn--ghost btn--xs" data-export>导出</button></div>' +
        '<div class="settings-row"><span class="settings-row__icon">' + window.ICON('upload') + '</span><div class="settings-row__body"><b>导入备份</b><span>从 JSON 文件恢复，会覆盖本机当前数据</span></div><button class="btn btn--ghost btn--xs" data-import>导入</button></div>' +
        '<input type="file" id="backup-file" accept="application/json,.json" hidden>' +
        '<div class="settings-row"><span class="settings-row__icon">' + window.ICON('refresh') + '</span><div class="settings-row__body"><b>重置学习进度</b><span>清空课程与成就，语灵会回到幼灵形态</span></div><button class="btn btn--ghost btn--xs" data-reset>重置</button></div>' +
        '<div class="settings-row"><span class="settings-row__icon">' + window.ICON('logout') + '</span><div class="settings-row__body"><b>退出登录</b><span>数据会保留在这台设备上</span></div><button class="btn btn--danger btn--xs" data-logout>退出</button></div>',
      onMount: function (wrap) {
        ui.$$('[data-pa]', wrap).forEach(function (btn) {
          btn.addEventListener('click', function () {
            store.update({ profile: { avatar: btn.getAttribute('data-pa') } });
            ui.closeModal();
            LV.app.render();
            ui.toast('形象已更新。', 'success');
          });
        });
        wrap.querySelector('[data-switch-sound]').addEventListener('click', function (e) {
          const on = !store.get().profile.sound;
          store.update({ profile: { sound: on } });
          ui.sfx.setEnabled(on);
          e.currentTarget.classList.toggle('is-on', on);
          if (on) ui.sfx.click();
        });
        ui.$$('[data-goal-set]', wrap).forEach(function (btn) {
          btn.addEventListener('click', function () {
            store.update({ profile: { dailyGoal: Number(btn.getAttribute('data-goal-set')) } });
            ui.$$('[data-goal-set]', wrap).forEach(function (b) { b.classList.toggle('is-active', b === btn); });
            ui.toast('每日目标已更新。', 'success');
            LV.app.render();
          });
        });
        const fileInput = wrap.querySelector('#backup-file');
        wrap.querySelector('[data-export]').addEventListener('click', function () {
          const payload = store.exportBackup();
          const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          const d = new Date();
          const stamp = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
          a.href = url;
          a.download = 'linguaverse-backup-' + stamp + '.json';
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
          ui.toast('备份已导出，请妥善保存这个 JSON 文件。', 'success');
        });
        wrap.querySelector('[data-import]').addEventListener('click', function () { fileInput.click(); });
        fileInput.addEventListener('change', function () {
          const f = fileInput.files && fileInput.files[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = function () {
            ui.confirm({ title: '导入这份备份？', text: '导入会覆盖本机当前所有账号与学习数据，建议先导出一份当前数据。确定继续吗？', ok: '确认导入' }).then(function (yes) {
              if (!yes) { fileInput.value = ''; return; }
              try {
                const r = store.importBackup(String(reader.result));
                if (typeof ui.closeAllModals === 'function') ui.closeAllModals();
                else { ui.closeModal(); ui.closeModal(); }
                LV.app.render();
                ui.toast('备份已恢复：' + r.users + ' 个账号。', 'success');
              } catch (e) {
                ui.toast(e.message || '导入失败，请检查文件。', 'error');
              }
              fileInput.value = '';
            });
          };
          reader.onerror = function () { fileInput.value = ''; ui.toast('读取文件失败，请重试。', 'error'); };
          reader.readAsText(f);
        });
        wrap.querySelector('[data-reset]').addEventListener('click', function () {
          ui.closeModal();
          ui.confirm({ title: '重置学习进度？', text: '课程、成就、语灵成长都会被清空，但账号会保留。此操作无法撤销。', ok: '确认重置' }).then(function (yes) {
            if (!yes) return;
            store.resetProgress();
            LV.app.render();
            ui.toast('进度已重置，和语灵重新出发吧。', 'info');
          });
        });
        wrap.querySelector('[data-logout]').addEventListener('click', function () {
          store.logout();
          ui.closeModal();
          LV.app.showAuth();
        });
      }
    });
  };

  V.notificationsModal = function () {
    const items = [
      { icon: 'potion', title: '语灵的状态', text: '它看起来有点饿，或许想要一颗星果。', time: '刚刚', color: '#ffc858' },
      { icon: 'trophy', title: '成就即将解锁', text: '「星级食谱」还差 3 次喂养就能点亮。', time: '12 分钟前', color: '#cfc4ff' },
      { icon: 'users', title: '公会邀请', text: '夜航星邀请你参加今晚 20:00 的听力接力。', time: '1 小时前', color: '#3fe0d0' },
      { icon: 'flame', title: '连续学习', text: '火焰已经燃烧 12 天，明天记得回来。', time: '今天', color: '#ffb27a' }
    ];
    ui.modal({
      title: '星尘信箱',
      sub: '来自语灵、公会与岛屿的消息',
      body: items.map(function (n) {
        return '<div class="settings-row"><span class="settings-row__icon" style="color:' + n.color + '">' + window.ICON(n.icon) + '</span>' +
          '<div class="settings-row__body"><b>' + n.title + '</b><span>' + n.text + '</span></div><span class="tl-time">' + n.time + '</span></div>';
      }).join(''),
      actions: '<button class="btn btn--ghost" data-close>知道了</button>'
    });
  };

  V.streakModal = function () {
    const st = store.get();
    const week = store.last7();
    ui.modal({
      title: '连续火焰',
      sub: '每天学习至少一节课，火焰就不会熄灭',
      className: 'modal--confirm',
      body: '<div style="text-align:center;padding:6px 0 10px"><div style="font-family:var(--disp);font-size:54px;font-weight:800;color:#ffb27a;line-height:1;text-shadow:0 0 30px rgba(255,150,80,.5)">' + st.stats.streak + '<span style="font-size:16px;color:var(--muted)"> 天</span></div>' +
        '<p style="font-size:11px;color:var(--dim);margin-top:6px">最佳记录 ' + st.stats.streakBest + ' 天 · 连续学习会提升语灵的共鸣</p></div>' +
        '<div class="week-strip">' + week.map(function (d) {
          return '<div class="week-day ' + (d.active ? 'is-on' : '') + ' ' + (d.today ? 'is-today' : '') + '"><span class="week-day__dot">' + (d.active ? window.ICON('flame') : '') + '</span><span>' + d.label + '</span></div>';
        }).join('') + '</div>' +
        '<div class="pd-note" style="margin-top:16px">' + window.ICON('info') + ' 今天还需要 ' + Math.max(0, (st.profile.dailyGoal - st.stats.xpToday)) + ' XP 就能完成每日目标，继续保持。</div>',
      actions: '<button class="btn btn--primary" data-close>继续燃烧</button>'
    });
  };
})();
