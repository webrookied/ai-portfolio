/* ============================================================
   LINGUA · 语灵纪元 — 互动课堂引擎
   ============================================================ */
(function () {
  'use strict';
  const LV = window.LV;
  const ui = LV.ui;
  const store = LV.store;
  const L = (LV.lesson = {});
  let S = null;

  function rootEl() { return document.getElementById('lesson-root'); }
  function current() { return S.steps[S.idx]; }
  function heartsHtml() {
    let h = '<div class="hearts">';
    for (let i = 0; i < 3; i++) h += '<span class="' + (i < S.hearts ? 'is-on' : '') + '">' + window.ICON('heart') + '</span>';
    return h + '</div>';
  }
  function waveBars(n) {
    let out = '';
    for (let i = 0; i < (n || 12); i++) out += '<i style="--wd:' + (i * 70) + 'ms"></i>';
    return out;
  }

  /* ---------------- 启动 ---------------- */
  L.start = function (langId, lessonId) {
    const meta = LV.getLesson(langId, lessonId);
    if (!meta) { ui.toast('找不到这一关。', 'error'); return; }
    ui.stopSpeak();
    S = {
      langId: langId, lang: meta.lang, unit: meta.unit, lesson: meta.lesson,
      steps: meta.lesson.steps, idx: 0, hearts: 3, combo: 0, bestCombo: 0,
      correct: 0, graded: 0, xp: 0, spoke: 0, speakScores: [],
      answered: false, failed: false, ended: false, build: [], match: null,
      startedAt: Date.now(), hintUsed: false
    };
    document.body.style.overflow = 'hidden';
    const el = rootEl();
    el.classList.remove('hidden');
    el.innerHTML = '<div class="lesson">' +
      '<header class="lesson-top"><button class="lesson-close" data-lc-close aria-label="退出">' + window.ICON('close') + '</button>' +
      '<div class="lprog" id="lprog"></div>' +
      '<div class="lesson-hud"><div class="combo-pill" id="combo-pill">' + window.ICON('bolt') + '<span>连击 ×1</span></div>' + heartsHtml() + '</div></header>' +
      '<main class="lesson-main">' +
      '<aside class="coach"><div class="coach__pet">' + window.spiritArt('happy', LV.views.petColors(store.pet().species.id)) + '</div>' +
      '<div class="coach__bubble" id="coach-bubble">我会陪着你，一题一题来。</div>' +
      '<div class="coach__mood">' + ui.esc(store.pet().name) + ' · ' + (LV.focusMeta[meta.lesson.focus] || {}).name + '</div></aside>' +
      '<div id="q-zone"></div>' +
      '</main>' +
      '<div class="lesson-foot"><div class="lesson-foot__inner" id="foot-inner"></div></div>' +
      '<div class="l-feedback" id="l-feedback"></div>' +
      '</div>';
    el.querySelector('[data-lc-close]').addEventListener('click', function () { closeLesson(); });
    render();
  };

  /* ---------------- 渲染 ---------------- */
  function updateTop() {
    const prog = document.getElementById('lprog');
    if (prog) {
      let out = '';
      for (let i = 0; i < S.steps.length; i++) {
        out += '<span class="lprog__seg ' + (i < S.idx ? 'is-done' : i === S.idx ? 'is-current' : '') + '"></span>';
      }
      prog.innerHTML = out;
    }
    const hud = document.querySelector('.lesson-hud');
    if (hud) hud.querySelector('.hearts').outerHTML = heartsHtml();
    const cp = document.getElementById('combo-pill');
    if (cp) {
      cp.classList.toggle('is-hot', S.combo >= 3);
      cp.querySelector('span').textContent = '连击 ×' + Math.max(1, S.combo);
    }
  }

  function coach(text, mood) {
    const b = document.getElementById('coach-bubble');
    if (!b) return;
    b.textContent = text;
    b.classList.remove('is-celebrate', 'is-worry');
    if (mood === 'good') b.classList.add('is-celebrate');
    if (mood === 'bad') b.classList.add('is-worry');
  }

  function render() {
    const step = current();
    S.answered = false;
    S.failed = false;
    S.hintUsed = false;
    S.build = [];
    S.match = null;
    updateTop();
    hideFeedback();
    const zone = document.getElementById('q-zone');
    zone.innerHTML = stepHtml(step);
    bindStep(step);
    renderFoot();
    coach(step.t === 'note' ? '先读懂它，再出发。' : (step.t === 'spell' || step.t === 'dictation') ? '先听，再写。写错也没关系，我会等你。' : step.t === 'read' ? '先读一遍，再回到问题里找答案。' : step.t === 'speak' ? '按住了再开口，我会听。' : '我会陪着你，一题一题来。');
  }

  function stepHtml(step) {
    if (step.t === 'note') {
      return '<div class="q-card"><div class="q-kicker">' + window.ICON('book') + '知识卷轴</div>' +
        '<div class="note-card"><div class="note-icon">' + window.ICON(step.icon || 'book') + '</div>' +
        '<h2 class="q-title">' + ui.esc(step.title) + '</h2>' +
        '<div class="note-text">' + ui.esc(step.body) + '</div></div></div>';
    }
    if (step.t === 'choice') {
      return '<div class="q-card"><div class="q-kicker">' + window.ICON('layers') + '选择 · ' + (S.idx + 1) + ' / ' + S.steps.length + '</div>' +
        '<div class="q-title">' + ui.esc(step.q) + '</div>' +
        '<div style="margin-top:18px"><div class="q-prompt">' + ui.esc(step.prompt) + '</div>' +
        (step.sub ? '<div class="q-prompt-sub">' + ui.esc(step.sub) + '</div>' : '') + '</div>' +
        '<div class="q-body"><div class="opts" id="opts">' + step.opts.map(function (o, i) {
          return '<button class="opt" data-opt="' + i + '"><span class="opt__key">' + 'ABCD'[i] + '</span><span>' + ui.esc(o) + '</span>' +
            '<span class="opt__mark">' + window.ICON('check') + '</span></button>';
        }).join('') + '</div></div>' +
        (step.say ? '<div class="q-hint" style="margin-top:14px">' + window.ICON('volume') + '<span>点击下方按钮可以听发音</span><button class="btn btn--ghost btn--xs" data-say style="margin-left:auto">' + window.ICON('volume') + '朗读</button></div>' : '') +
        '</div>';
    }
    if (step.t === 'listen') {
      return '<div class="q-card"><div class="q-kicker">' + window.ICON('headphones') + '听力 · ' + (S.idx + 1) + ' / ' + S.steps.length + '</div>' +
        '<div class="listen-ui"><div class="listen-orb" id="listen-orb"><span class="listen-orb__ripple"></span><span class="listen-orb__ripple"></span>' + window.ICON('volume') + '</div>' +
        '<div class="wave" id="listen-wave">' + waveBars(14) + '</div>' +
        '<div class="listen-label">点击声波，仔细听</div>' +
        '<div class="listen-tools"><button class="btn btn--ghost btn--sm" data-listen-play>' + window.ICON('volume') + '正常语速</button>' +
        '<button class="btn btn--ghost btn--sm" data-listen-slow>' + window.ICON('clock') + '慢速</button></div>' +
        '<div class="listen-opts" id="opts">' + step.opts.map(function (o, i) {
          return '<button class="opt" data-opt="' + i + '"><span class="opt__key">' + 'ABCD'[i] + '</span><span>' + ui.esc(o) + '</span>' +
            '<span class="opt__mark">' + window.ICON('check') + '</span></button>';
        }).join('') + '</div></div></div>';
    }
    if (step.t === 'build') {
      return '<div class="q-card"><div class="q-kicker">' + window.ICON('pen') + '拼句 · ' + (S.idx + 1) + ' / ' + S.steps.length + '</div>' +
        '<div class="zh-hint">' + ui.esc(step.zh) + '<span>把下面的词语排成正确的句子</span></div>' +
        '<div class="q-body"><div class="build-answer" id="build-answer"><span style="font-size:11px;color:var(--dim);font-weight:700">点击下方词语开始组句…</span></div>' +
        '<div class="word-bank" id="word-bank">' + step.words.map(function (w, i) {
          return '<button class="word" data-word="' + i + '">' + ui.esc(w) + '</button>';
        }).join('') + '</div></div></div>';
    }
    if (step.t === 'match') {
      const cards = makeMatchCards(step);
      S.match = { cards: cards, picked: null, matched: [], mistakes: 0 };
      return '<div class="q-card"><div class="q-kicker">' + window.ICON('brain') + '配对 · ' + (S.idx + 1) + ' / ' + S.steps.length + '</div>' +
        '<div class="q-title">把词语与含义连在一起</div>' +
        '<div class="q-sub">点击两张卡片完成配对，配错会让连击中断。</div>' +
        '<div class="q-body"><div class="match-meta"><span>已配对</span><b id="match-count">0 / ' + step.pairs.length + '</b></div>' +
        '<div class="match-grid" id="match-grid">' + cards.map(function (c, i) {
          return '<button class="match-card" data-match="' + i + '" style="' + (c.side === 'm' ? 'color:#cfc4ff' : '') + '">' + ui.esc(c.text) + '</button>';
        }).join('') + '</div></div></div>';
    }
    if (step.t === 'speak') {
      return '<div class="q-card"><div class="q-kicker">' + window.ICON('mic') + '口语跟读 · ' + (S.idx + 1) + ' / ' + S.steps.length + '</div>' +
        '<div class="speak-ui"><div class="speak-phrase">' + ui.esc(step.phrase) + '</div>' +
        (step.ipa ? '<div class="speak-ipa">' + ui.esc(step.ipa) + '</div>' : '') +
        '<div class="speak-zh">' + ui.esc(step.zh) + '</div>' +
        (step.tip ? '<div class="speak-tip">' + window.ICON('sparkles') + ' ' + ui.esc(step.tip) + '</div>' : '') +
        '<div class="mic-wrap" id="mic-wrap"><span class="mic-ring"></span><span class="mic-ring"></span>' +
        '<button class="mic-orb" id="mic-orb">' + window.ICON('mic') + '</button></div>' +
        '<div class="mic-live" id="mic-live">' + waveBars(12) + '</div>' +
        '<div class="mic-label" id="mic-label">按住麦克风跟读，松开后语灵会给你打分</div>' +
        '<div class="speak-play"><button class="btn btn--ghost btn--sm" data-demo>' + window.ICON('volume') + '听示范</button>' +
        '<button class="btn btn--ghost btn--sm" data-slow>' + window.ICON('clock') + '慢速示范</button></div>' +
        '<div id="score-zone"></div></div></div>';
    }
    if (step.t === 'spell' || step.t === 'dictation') {
      const isDict = step.t === 'dictation';
      return '<div class="q-card"><div class="q-kicker">' + window.ICON('pen') + (isDict ? '听写' : '拼写') + ' · ' + (S.idx + 1) + ' / ' + S.steps.length + '</div>' +
        '<div class="q-title">' + (isDict ? '听句子，把听到的内容写下来' : '听单词，写出正确拼写') + '</div>' +
        '<div class="q-sub">' + (isDict ? '可以点慢速多听几遍，注意单词顺序和复数。' : '先听完整发音，再按音节拼出来。') + '</div>' +
        '<div class="write-ui">' +
        '<button class="listen-orb listen-orb--sm" id="write-orb" data-write-play>' + window.ICON('volume') + '</button>' +
        '<div class="write-wave" id="write-wave">' + waveBars(10) + '</div>' +
        (step.zh ? '<div class="write-zh">' + ui.esc(step.zh) + '</div>' : '') +
        '<div class="write-tools"><button class="btn btn--ghost btn--sm" data-write-play>' + window.ICON('volume') + '正常语速</button>' +
        '<button class="btn btn--ghost btn--sm" data-write-slow>' + window.ICON('clock') + '慢速</button></div>' +
        (step.hint ? '<div class="write-hint">' + window.ICON('info') + ' 提示：' + ui.esc(step.hint) + '</div>' : '') +
        (isDict ? '<textarea id="write-input" class="write-input" rows="2" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="在这里写下你听到的句子…"></textarea>'
          : '<input id="write-input" class="write-input" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="在这里写下你听到的单词…" />') +
        '<div class="write-result" id="write-result"></div></div></div>';
    }
    if (step.t === 'read') {
      return '<div class="q-card"><div class="q-kicker">' + window.ICON('book') + '阅读 · ' + (S.idx + 1) + ' / ' + S.steps.length + '</div>' +
        '<div class="read-block"><b class="read-title">' + ui.esc(step.title) + '</b>' +
        '<div class="read-passage">' + ui.esc(step.passage) + '</div></div>' +
        '<div class="q-title" style="font-size:19px;margin-top:16px">' + ui.esc(step.q) + '</div>' +
        '<div class="q-body"><div class="opts" id="opts">' + step.opts.map(function (o, i) {
          return '<button class="opt" data-opt="' + i + '"><span class="opt__key">' + 'ABCD'[i] + '</span><span>' + ui.esc(o) + '</span>' +
            '<span class="opt__mark">' + window.ICON('check') + '</span></button>';
        }).join('') + '</div></div></div>';
    }
    return '';
  }

  function makeMatchCards(step) {
    const cards = [];
    step.pairs.forEach(function (p, i) {
      cards.push({ key: i, text: p.w, side: 'w' });
      cards.push({ key: i, text: p.m, side: 'm' });
    });
    for (let i = cards.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = cards[i]; cards[i] = cards[j]; cards[j] = t;
    }
    return cards;
  }

  /* ---------------- 交互绑定 ---------------- */
  function bindStep(step) {
    if (step.t === 'choice' || step.t === 'listen' || step.t === 'read') {
      ui.$$('#opts .opt').forEach(function (btn) {
        btn.addEventListener('click', function () { answerChoice(Number(btn.getAttribute('data-opt')), btn); });
      });
      const sayBtn = document.querySelector('[data-say]');
      if (sayBtn) sayBtn.addEventListener('click', function () { libSpeak(step.prompt, step.lang || S.lang.tts, 1); });
      const orb = document.getElementById('listen-orb');
      if (orb) orb.addEventListener('click', function () { playListen(step, 1); });
      const p = document.querySelector('[data-listen-play]');
      const slow = document.querySelector('[data-listen-slow]');
      if (p) p.addEventListener('click', function () { playListen(step, 1); });
      if (slow) slow.addEventListener('click', function () { playListen(step, 0.68); });
      if (step.t === 'listen') setTimeout(function () { playListen(step, 1); }, 420);
    }
    if (step.t === 'spell' || step.t === 'dictation') {
      bindWriting(step);
    }
    if (step.t === 'build') {
      bindBuild(step);
    }
    if (step.t === 'match') {
      bindMatch(step);
    }
    if (step.t === 'speak') {
      bindSpeak(step);
    }
  }

  function libSpeak(text, lang, rate) {
    const ok = ui.speak(text, lang, rate || 0.94);
    if (!ok) ui.toast('当前浏览器不支持语音合成，已用文字展示句子。', 'info');
  }

  function playListen(step, rate) {
    const orb = document.getElementById('listen-orb');
    if (orb) {
      orb.classList.add('is-playing');
      setTimeout(function () { if (orb) orb.classList.remove('is-playing'); }, Math.min(4200, 900 + step.audio.length * 65));
    }
    libSpeak(step.audio, step.lang, rate || 0.94);
  }

  function playWrite(step, rate) {
    const orb = document.getElementById('write-orb');
    if (orb) {
      orb.classList.add('is-playing');
      setTimeout(function () { if (orb) orb.classList.remove('is-playing'); }, 1100);
    }
    libSpeak(step.t === 'spell' ? step.word : step.audio, step.lang, rate || 0.94);
  }

  function normalizeWrite(str) {
    return String(str || '').toLowerCase()
      .replace(/[’‘]/g, "'")
      .replace(/[.,!?;:"“”…]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function bindWriting(step) {
    const input = document.getElementById('write-input');
    if (!input) return;
    ui.$$('[data-write-play]').forEach(function (b) {
      b.addEventListener('click', function () { playWrite(step, 1); });
    });
    const slow = document.querySelector('[data-write-slow]');
    if (slow) slow.addEventListener('click', function () { playWrite(step, 0.68); });
    input.addEventListener('input', function () {
      const btn = document.querySelector('[data-write-check]');
      if (btn) btn.disabled = !input.value.trim();
    });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && (step.t === 'spell' || e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        checkWriting(step);
      }
    });
    setTimeout(function () { playWrite(step, 1); }, 420);
    if (window.matchMedia && window.matchMedia('(pointer:fine)').matches) {
      setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); } }, 480);
    }
  }

  function checkWriting(step) {
    if (S.answered) return;
    const input = document.getElementById('write-input');
    if (!input || !input.value.trim()) {
      ui.toast('先写下你听到的内容。', 'info');
      return;
    }
    S.answered = true;
    S.graded += 1;
    const target = step.t === 'spell' ? step.word : step.audio;
    const ok = normalizeWrite(input.value) === normalizeWrite(target);
    input.disabled = true;
    input.classList.add(ok ? 'is-ok' : 'is-bad');
    const out = document.getElementById('write-result');
    if (out) {
      out.innerHTML = ok
        ? '<span class="write-ok">' + window.ICON('check') + ' 写对了</span>'
        : '<span class="write-no">' + window.ICON('close') + ' 正确写法：<b>' + ui.esc(target) + '</b></span>';
    }
    if (ok) {
      S.correct += 1;
      onCorrect(step, input);
    } else {
      onWrong(target);
    }
    libSpeak(target, step.lang, 0.92);
    renderFoot();
  }

  function answerChoice(i, btn) {
    if (S.answered) return;
    const step = current();
    S.answered = true;
    S.graded += 1;
    const ok = i === step.a;
    ui.$$('#opts .opt').forEach(function (b, j) {
      b.classList.add('is-static');
      if (j === step.a) b.classList.add('is-correct');
      else if (j === i) b.classList.add('is-wrong');
      else b.classList.add('is-dim');
      const mark = b.querySelector('.opt__mark');
      if (mark) mark.innerHTML = window.ICON(j === step.a ? 'check' : 'close');
    });
    if (ok) {
      S.correct += 1;
      onCorrect(step, btn);
    } else {
      onWrong(step.opts[step.a]);
    }
    renderFoot();
  }

  function onCorrect(step, anchor) {
    S.combo += 1;
    S.bestCombo = Math.max(S.bestCombo, S.combo);
    const gain = 10 + Math.min(6, S.combo) * 2;
    S.xp += gain;
    ui.sfx.correct();
    if (S.combo >= 3) ui.sfx.combo(S.combo);
    coach(LV.views.petLine({}, 'correct'), 'good');
    updateTop();
    const r = anchor ? anchor.getBoundingClientRect() : null;
    ui.confetti.burst(r ? r.left + r.width / 2 : window.innerWidth / 2, r ? r.top + r.height / 2 : window.innerHeight / 2, 20, Math.PI * 2, ['#3ee08f', '#3fe0d0', '#ffd166']);
    showFeedback(true, S.combo >= 5 ? '连击燃烧！' : S.combo >= 3 ? '势不可挡！' : '太棒了！',
      '语灵看到你答对了，尾巴轻轻晃了一下。', '+' + gain + ' XP');
  }

  function onWrong(correctText) {
    S.hearts = Math.max(0, S.hearts - 1);
    S.combo = 0;
    ui.sfx.wrong();
    coach(LV.views.petLine({}, 'wrong'), 'bad');
    updateTop();
    if (S.hearts <= 0) S.failed = true;
    showFeedback(false, '差一点点', '正确答案：<b>' + ui.esc(correctText || '') + '</b>', '');
  }

  function showFeedback(ok, title, desc, xp) {
    const fb = document.getElementById('l-feedback');
    if (!fb) return;
    fb.className = 'l-feedback is-up' + (ok ? '' : ' l-feedback--bad');
    fb.innerHTML = '<div class="l-feedback__inner">' +
      '<span class="lf-icon">' + window.ICON(ok ? 'check' : 'close') + '</span>' +
      '<div class="lf-body"><h3>' + title + '</h3><p>' + desc + '</p></div>' +
      (xp ? '<span class="lf-xp">' + window.ICON('bolt') + xp + '</span>' : '') +
      '<button class="btn btn--primary" data-fb-next>' + (S.failed ? '查看结果' : '继续') + '</button></div>';
    fb.querySelector('[data-fb-next]').addEventListener('click', function () {
      if (S.failed) { fail(); return; }
      nextStep();
    });
  }
  function hideFeedback() {
    const fb = document.getElementById('l-feedback');
    if (fb) { fb.classList.remove('is-up'); fb.innerHTML = ''; }
  }

  function renderFoot() {
    const step = current();
    const host = document.getElementById('foot-inner');
    if (!host) return;
    let html = '';
    if (step.t === 'note') {
      html = '<span style="font-size:11px;color:var(--dim);font-weight:700">卷轴读完就继续吧</span>' +
        '<button class="btn btn--primary" data-foot-next style="margin-left:auto">' + window.ICON('arrowRight') + '我准备好了</button>';
    } else if (step.t === 'build') {
      html = '<button class="btn btn--ghost hint-btn" data-hint>' + window.ICON('info') + '提示</button>' +
        (S.answered
          ? '<button class="btn btn--primary" data-foot-next style="margin-left:auto">' + window.ICON('arrowRight') + '继续</button>'
          : '<button class="btn btn--primary" data-build-check style="margin-left:auto" ' + (S.build.length ? '' : 'disabled') + '>' + window.ICON('check') + '检查语序</button>');
    } else if (step.t === 'spell' || step.t === 'dictation') {
      const input = document.getElementById('write-input');
      const has = input && input.value.trim();
      html = '<button class="btn btn--ghost hint-btn" data-hint>' + window.ICON('info') + '提示</button>' +
        (S.answered
          ? '<button class="btn btn--primary" data-foot-next style="margin-left:auto">' + window.ICON('arrowRight') + '继续</button>'
          : '<button class="btn btn--primary" data-write-check style="margin-left:auto" ' + (has ? '' : 'disabled') + '>' + window.ICON('check') + (step.t === 'dictation' ? '检查听写' : '检查拼写') + '</button>');
    } else if (step.t === 'match') {
      html = '<span class="chip chip--cyan">' + window.ICON('brain') + '配对 ' + (S.match ? S.match.matched.length / 2 : 0) + ' / ' + step.pairs.length + '</span>' +
        '<button class="btn btn--primary" data-foot-next style="margin-left:auto" ' + (S.answered ? '' : 'disabled') + '>' + window.ICON('arrowRight') + '继续</button>';
    } else if (step.t === 'speak') {
      html = '<button class="btn btn--ghost hint-btn" data-hint>' + window.ICON('info') + '发音提示</button>' +
        '<button class="btn btn--primary" data-foot-next style="margin-left:auto" ' + (S.answered ? '' : 'disabled') + '>' + window.ICON('arrowRight') + '继续</button>';
    } else {
      html = '<button class="btn btn--ghost hint-btn" data-hint>' + window.ICON('info') + '提示</button>' +
        '<button class="btn btn--primary" data-foot-next style="margin-left:auto" ' + (S.answered ? '' : 'disabled') + '>' +
        (S.failed ? '查看结果' : '继续') + '</button>';
    }
    host.innerHTML = html;
    const nextBtn = host.querySelector('[data-foot-next]');
    if (nextBtn) nextBtn.addEventListener('click', function () {
      if (S.failed) fail();
      else if (current().t === 'build' && !S.answered) return;
      else if (current().t === 'match' && !S.answered) return;
      else nextStep();
    });
    const hint = host.querySelector('[data-hint]');
    if (hint) hint.addEventListener('click', function () { useHint(step, hint); });
    const check = host.querySelector('[data-build-check]');
    if (check) check.addEventListener('click', function () { checkBuild(step); });
    const wcheck = host.querySelector('[data-write-check]');
    if (wcheck) wcheck.addEventListener('click', function () { checkWriting(step); });
  }

  function useHint(step, btn) {
    if (S.hintUsed) return;
    S.hintUsed = true;
    btn.disabled = true;
    ui.sfx.click();
    if (step.t === 'choice' || step.t === 'listen' || step.t === 'read') {
      const wrongs = ui.$$('#opts .opt').filter(function (b, i) {
        return i !== step.a && !b.classList.contains('is-dim');
      });
      if (wrongs.length) wrongs[0].classList.add('is-dim');
      ui.toast('已经为你排除一个错误选项。', 'info');
    } else if (step.t === 'build') {
      ui.toast('提示：第一个词是「' + step.answer[0] + '」', 'info');
    } else if (step.t === 'spell') {
      ui.toast('提示：' + (step.hint || ('这个单词共 ' + step.word.length + ' 个字母。')), 'info');
    } else if (step.t === 'dictation') {
      ui.toast('提示：' + (step.hint || '先写下第一个词，再一个词一个词补全。'), 'info');
    } else if (step.t === 'speak') {
      ui.toast(step.tip || '先听示范，再跟着节奏读。', 'info');
    }
  }

  /* ---------------- 拼句 ---------------- */
  function bindBuild(step) {
    refreshBuild(step);
  }
  function refreshBuild(step) {
    const ansBox = document.getElementById('build-answer');
    const bank = document.getElementById('word-bank');
    if (!ansBox || !bank) return;
    ansBox.innerHTML = S.build.length
      ? S.build.map(function (b, i) {
        return '<button class="chip-word" data-remove="' + i + '">' + ui.esc(step.words[b]) + '</button>';
      }).join('')
      : '<span style="font-size:11px;color:var(--dim);font-weight:700">点击下方词语开始组句…</span>';
    const used = S.build.slice();
    bank.innerHTML = step.words.map(function (w, i) {
      return '<button class="word ' + (used.indexOf(i) >= 0 ? 'is-used' : '') + '" data-word="' + i + '">' + ui.esc(w) + '</button>';
    }).join('');
    if (S.answered) {
      ansBox.classList.add('is-ok');
      bank.querySelectorAll('.word').forEach(function (b) { b.disabled = true; });
      ansBox.querySelectorAll('[data-remove]').forEach(function (b) { b.disabled = true; });
    }
    bank.querySelectorAll('[data-word]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (S.answered) return;
        S.build.push(Number(b.getAttribute('data-word')));
        ui.sfx.click();
        refreshBuild(step);
        renderFoot();
      });
    });
    ansBox.querySelectorAll('[data-remove]').forEach(function (b) {
      b.addEventListener('click', function () {
        if (S.answered) return;
        S.build.splice(Number(b.getAttribute('data-remove')), 1);
        ui.sfx.click();
        refreshBuild(step);
        renderFoot();
      });
    });
  }
  function checkBuild(step) {
    if (S.answered || !S.build.length) return;
    S.answered = true;
    S.graded += 1;
    const picked = S.build.map(function (i) { return step.words[i]; });
    const ok = picked.join(' ') === step.answer.join(' ');
    if (ok) {
      S.correct += 1;
      const ansBox = document.getElementById('build-answer');
      if (ansBox) ansBox.classList.add('is-ok');
      onCorrect(step, document.getElementById('build-answer'));
    } else {
      const ansBox = document.getElementById('build-answer');
      if (ansBox) ansBox.classList.add('is-bad');
      onWrong(step.answer.join(' '));
    }
    if (step.say) libSpeak(step.say, step.lang || S.lang.tts, 0.92);
    refreshBuild(step);
    renderFoot();
  }

  /* ---------------- 配对 ---------------- */
  function bindMatch(step) {
    ui.$$('#match-grid .match-card').forEach(function (btn) {
      btn.addEventListener('click', function () { pickMatch(Number(btn.getAttribute('data-match')), btn, step); });
    });
  }
  function pickMatch(i, btn, step) {
    if (S.answered || btn.classList.contains('is-matched')) return;
    const m = S.match;
    if (m.picked === null) {
      m.picked = i;
      btn.classList.add('is-picked');
      ui.sfx.click();
      return;
    }
    if (m.picked === i) {
      m.picked = null;
      btn.classList.remove('is-picked');
      return;
    }
    const first = m.picked;
    const firstBtn = document.querySelector('[data-match="' + first + '"]');
    const a = m.cards[first], b = m.cards[i];
    m.picked = null;
    if (firstBtn) firstBtn.classList.remove('is-picked');
    if (a.key === b.key && a.side !== b.side) {
      m.matched.push(first, i);
      if (firstBtn) firstBtn.classList.add('is-matched');
      btn.classList.add('is-matched');
      ui.sfx.correct();
      ui.confetti.burst(btn.getBoundingClientRect().left + 20, btn.getBoundingClientRect().top + 20, 10, Math.PI, ['#3ee08f', '#ffd166']);
      const count = document.getElementById('match-count');
      if (count) count.textContent = (m.matched.length / 2) + ' / ' + step.pairs.length;
      if (m.matched.length === m.cards.length) completeMatch(step);
    } else {
      m.mistakes += 1;
      S.combo = 0;
      ui.sfx.wrong();
      btn.classList.add('is-bad');
      if (firstBtn) firstBtn.classList.add('is-bad');
      setTimeout(function () {
        btn.classList.remove('is-bad');
        if (firstBtn) firstBtn.classList.remove('is-bad');
      }, 420);
      updateTop();
    }
  }
  function completeMatch(step) {
    S.answered = true;
    S.graded += 1;
    const perfect = S.match.mistakes === 0;
    const gain = perfect ? 18 : 10;
    if (perfect) { S.correct += 1; S.combo += 1; S.bestCombo = Math.max(S.bestCombo, S.combo); }
    S.xp += gain;
    ui.sfx.correct();
    coach(perfect ? '全部配对，语灵看得目瞪口呆！' : '配对完成，再复习一次会更稳。', perfect ? 'good' : '');
    updateTop();
    showFeedback(perfect, perfect ? '完美配对！' : '配对完成', perfect ? '每一个词都被你稳稳接住了。' : '语灵帮你记下了这次的犹豫。', '+' + gain + ' XP');
    renderFoot();
  }

  /* ---------------- 口语 ---------------- */
  function bindSpeak(step) {
    const demo = document.querySelector('[data-demo]');
    const slow = document.querySelector('[data-slow]');
    const orb = document.getElementById('mic-orb');
    const wrap = document.getElementById('mic-wrap');
    if (demo) demo.addEventListener('click', function () { libSpeak(step.phrase, step.lang, 0.95); ui.sfx.click(); });
    if (slow) slow.addEventListener('click', function () { libSpeak(step.phrase, step.lang, 0.68); ui.sfx.click(); });
    if (!orb) return;
    let recording = false;
    let startedAt = 0;
    function start(e) {
      if (S.answered || recording) return;
      if (e.cancelable) e.preventDefault();
      recording = true;
      startedAt = Date.now();
      orb.classList.add('is-recording');
      wrap.classList.add('is-live');
      ui.sfx.click();
      const label = document.getElementById('mic-label');
      if (label) label.textContent = '正在聆听…松手即可评分';
      ui.$$('#mic-live i').forEach(function (bar, i) { bar.style.animationDelay = (i * 60) + 'ms'; });
    }
    function stop() {
      if (!recording) return;
      recording = false;
      const dur = Date.now() - startedAt;
      orb.classList.remove('is-recording');
      wrap.classList.remove('is-live');
      if (dur < 500) {
        ui.toast('按住麦克风读完句子，再松开手指。', 'info');
        const label = document.getElementById('mic-label');
        if (label) label.textContent = '按住麦克风跟读，松开后语灵会给你打分';
        return;
      }
      const label = document.getElementById('mic-label');
      if (label) label.textContent = '语灵正在解析你的发音…';
      setTimeout(function () { scoreSpeak(step); }, 550);
    }
    orb.addEventListener('pointerdown', start);
    orb.addEventListener('pointerup', stop);
    orb.addEventListener('pointerleave', stop);
    orb.addEventListener('pointercancel', stop);
  }

  function clamp(n, a, b) { return Math.max(a, Math.min(b, n)); }
  function scoreSpeak(step) {
    const base = step.base || 85;
    const score = clamp(Math.round(base + (Math.random() * 14 - 7)), 58, 98);
    const fluency = clamp(score + Math.round(Math.random() * 8 - 4), 50, 100);
    const accuracy = clamp(score + Math.round(Math.random() * 10 - 5), 50, 100);
    const intonation = clamp(score + Math.round(Math.random() * 10 - 6), 50, 100);
    S.speakScores.push(score);
    S.spoke += 1;
    S.answered = true;
    S.graded += 1;
    const gain = 8 + Math.round(score / 12);
    S.xp += gain;
    if (score >= 70) {
      S.correct += 1;
      S.combo += 1;
      S.bestCombo = Math.max(S.bestCombo, S.combo);
      ui.sfx.correct();
      coach(score >= 88 ? '这一句，已经有本地人的影子了！' : '好听！再来一句就更好。', 'good');
    } else {
      S.combo = 0;
      ui.sfx.wrong();
      coach('别怕，声音本来就需要热身。我听懂你了。', 'bad');
    }
    updateTop();
    const zone = document.getElementById('score-zone');
    if (zone) {
      zone.innerHTML = '<div class="score-panel"><div class="score-total"><b>' + score + '</b><span>发音综合分<br>' +
        (score >= 88 ? '非常地道' : score >= 78 ? '清晰自然' : score >= 68 ? '可以更放松' : '再来一次会更好') + '</span></div>' +
        '<div class="score-bars">' +
        scoreBar('流利度', fluency) + scoreBar('准确度', accuracy) + scoreBar('语调', intonation) +
        '</div><div class="score-verdict">' + window.ICON('sparkles') + ' ' + (step.tip || '语灵会把这次发音记进你的声音档案。') + '</div></div>';
    }
    const label = document.getElementById('mic-label');
    if (label) label.textContent = '评分完成，可以再听一次示范或继续。';
    renderFoot();
  }
  function scoreBar(name, v) {
    return '<div class="score-bar"><span>' + name + '</span><div class="bar ' + (v >= 80 ? 'bar--green' : '') + '"><div class="bar__fill" style="width:' + v + '%"></div></div><b>' + v + '</b></div>';
  }

  /* ---------------- 流程 ---------------- */
  function nextStep() {
    hideFeedback();
    ui.stopSpeak();
    if (S.idx >= S.steps.length - 1) { finish(); return; }
    S.idx += 1;
    render();
  }

  function finish() {
    const graded = Math.max(1, S.graded);
    const acc = Math.round(S.correct / graded * 100);
    const stars = acc >= 90 ? 3 : acc >= 70 ? 2 : 1;
    const xpGain = S.xp + stars * 8 + (S.lesson.boss ? 20 : 0);
    const avgSpeak = S.speakScores.length ? Math.round(S.speakScores.reduce(function (a, b) { return a + b; }, 0) / S.speakScores.length) : 0;
    const res = store.completeLesson(S.langId, S.lesson, S.unit, {
      stars: stars, acc: acc, bestCombo: S.bestCombo, xpGain: xpGain,
      speakScore: avgSpeak, spoke: S.spoke
    });
    S.ended = true;
    renderResult(res, stars, acc, xpGain, avgSpeak);
  }

  function renderResult(res, stars, acc, xpGain, avgSpeak) {
    const pet = store.pet();
    const stage = pet.stage;
    const next = store.nextLesson(S.langId);
    const el = rootEl();
    el.innerHTML = '<div class="result-wrap"><div class="result">' +
      '<div class="result__glow"></div>' +
      '<div class="result__kicker">' + (S.lesson.boss ? '试炼完成' : '课程完成') + ' · ' + ui.esc(S.unit.code) + '</div>' +
      '<h2 class="result__title">' + (stars === 3 ? '完美通关！' : stars === 2 ? '顺利抵达！' : '又前进了一步') + '</h2>' +
      '<p class="result__sub">' + ui.esc(S.lesson.title) + ' · 语灵与你一起吸收了这些星尘。</p>' +
      '<div class="result__stars">' + [0, 1, 2].map(function (i) {
        return '<span class="result__star ' + (i < stars ? 'is-on' : '') + '" style="transition-delay:' + (i * 180 + 200) + 'ms">' + window.ICON('star') + '</span>';
      }).join('') + '</div>' +
      '<div class="result__stats"><div class="result-stat result-stat--xp"><b>+' + xpGain + '</b><span>获得 XP</span></div>' +
      '<div class="result-stat"><b>' + acc + '%</b><span>正确率</span></div>' +
      '<div class="result-stat"><b>×' + Math.max(1, res ? S.bestCombo : 0) + '</b><span>最高连击</span></div>' +
      '<div class="result-stat"><b>' + (avgSpeak ? avgSpeak : '—') + '</b><span>口语均分</span></div></div>' +
      '<div class="result-rewards"><span class="reward-chip">' + window.ICON('bolt') + '经验 +' + xpGain + '</span>' +
      '<span class="reward-chip">' + window.ICON('gem') + '宝石 +' + (res && res.first ? 8 : 2) + '</span>' +
      '<span class="reward-chip reward-chip--food">' + window.ICON('sparkles') + '星果 +' + (res && res.pet ? res.pet.foodGain : 0) + '</span>' +
      '<span class="reward-chip reward-chip--pet">' + window.ICON('potion') + '成长 +' + (res && res.pet ? res.pet.growthGain : 0) + '</span></div>' +
      '<div class="result__pet">' + window.spiritArt('star', LV.views.petColors(pet.species.id)) +
      '<div style="flex:1"><b>' + ui.esc(pet.name) + ' · ' + stage.name + '</b><span>' + (res && res.pet && res.pet.stageUp ? '进化之光出现了！' : '“' + LV.views.petLine(pet, 'afterLesson') + '”') + '</span>' +
      '<div class="bar mini-bar"><div class="bar__fill" style="width:' + stage.pct + '%"></div></div>' +
      '<span style="font-size:9px;color:var(--dim);font-weight:700">' + (stage.next ? '距离' + stage.nextName + '还差 ' + stage.toNext + ' 成长' : '已达最高形态') + '</span></div></div>' +
      (res && res.levelUp ? '<div class="reward-chip" style="margin-bottom:12px">' + window.ICON('crown') + '旅者等级提升到 Lv.' + res.levelAfter + '</div>' : '') +
      (res && res.newAchievements && res.newAchievements.length ? '<div class="result__ach">' + res.newAchievements.map(function (a) {
        return '<div class="ach-toast">' + ui.medal(a, 34) + '<div><b>成就解锁 · ' + ui.esc(a.name) + '</b><span>+' + a.xp + ' XP · 语灵成长 +12</span></div></div>';
      }).join('') + '</div>' : '') +
      '<div class="result__actions">' +
      (next ? '<button class="btn btn--primary" data-r-next>' + window.ICON('play') + '继续下一课</button>' : '<button class="btn btn--primary" data-r-back>' + window.ICON('map') + '返回冒险地图</button>') +
      '<button class="btn btn--ghost" data-r-back>' + window.ICON('map') + '回到地图</button>' +
      '<button class="btn btn--ghost" data-r-share>' + window.ICON('share') + '晒到公会</button></div>' +
      '</div></div>';
    ui.sfx.levelup();
    ui.confetti.rain();
    setTimeout(function () { ui.confetti.burst(window.innerWidth / 2, window.innerHeight * 0.28, 90, Math.PI * 2); }, 320);
    const zr = rootEl();
    const nextBtn = zr.querySelector('[data-r-next]');
    if (nextBtn) nextBtn.addEventListener('click', function () {
      const langId = S.langId;
      const nextId = next.lesson.id;
      closeLesson(null, true);
      LV.lesson.start(langId, nextId);
    });
    zr.querySelectorAll('[data-r-back]').forEach(function (b) {
      b.addEventListener('click', function () { closeLesson('#/home'); });
    });
    const share = zr.querySelector('[data-r-share]');
    if (share) share.addEventListener('click', function () {
      store.prefillCompose = '刚刚在「' + S.lesson.title + '」拿到 ' + stars + ' 颗星，' + pet.name + ' 又长大了一点。今天的星果特别甜。';
      closeLesson('#/guild');
    });
    if (res && res.pet && res.pet.stageUp) {
      setTimeout(function () { V.evolutionModal(res.pet.stage); }, 1400);
    }
    S.result = res;
    window.__lastResult = res;
  }

  function fail() {
    const pet = store.pet();
    const el = rootEl();
    ui.stopSpeak();
    el.innerHTML = '<div class="result-wrap"><div class="result"><div class="result__glow"></div>' +
      '<div class="result__kicker" style="color:#ff9db3">HEARTS EMPTY</div>' +
      '<h2 class="result__title">心用完了</h2>' +
      '<p class="result__sub">别担心，语灵把这次练习都记住了。</p>' +
      '<div class="fail-hearts">' + [0, 1, 2].map(function () { return window.ICON('heart'); }).join('') + '</div>' +
      '<div class="result__pet" style="margin-top:6px">' + window.spiritArt('calm', LV.views.petColors(pet.species.id)) +
      '<div style="flex:1"><b>' + ui.esc(pet.name) + '</b><span>“' + LV.views.petLine(pet, 'wrong') + '”</span></div></div>' +
      '<div class="result__actions"><button class="btn btn--primary" data-retry>' + window.ICON('refresh') + '再试一次</button>' +
      '<button class="btn btn--ghost" data-back>' + window.ICON('map') + '回到地图</button></div></div></div>';
    ui.sfx.wrong();
    el.querySelector('[data-retry]').addEventListener('click', function () {
      const langId = S.langId, lessonId = S.lesson.id;
      closeLesson(null, true);
      L.start(langId, lessonId);
    });
    el.querySelector('[data-back]').addEventListener('click', function () { closeLesson('#/home'); });
  }

  function closeLesson(goHash, silent) {
    if (!silent && S && !S.ended) {
      const hasProgress = S.idx > 0 || S.answered;
      if (hasProgress) {
        ui.confirm({ title: '要离开课堂吗？', text: '本关的答题进度不会保存，但语灵会记得你来过。', ok: '离开课堂', sub: '离开后可以重新挑战' }).then(function (yes) {
          if (yes) doClose(goHash);
        });
        return;
      }
    }
    doClose(goHash);
  }
  function doClose(goHash) {
    ui.stopSpeak();
    const el = rootEl();
    if (el) { el.classList.add('hidden'); el.innerHTML = ''; }
    document.body.style.overflow = '';
    const prev = S;
    S = null;
    if (goHash) {
      if (location.hash === goHash) LV.app.render();
      else location.hash = goHash;
    } else {
      LV.app.render();
    }
    if (prev) window.setTimeout(function () { /* 保持引用清理 */ }, 0);
  }
  L.close = closeLesson;
})();
