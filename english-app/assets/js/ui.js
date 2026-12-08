/* ============================================================
   LINGUA · 语灵纪元 — UI 基础能力
   音效 / 彩带 / Toast / 弹窗 / 语音合成 / 常用渲染组件
   ============================================================ */
(function () {
  'use strict';
  const LV = window.LV;
  const ui = (LV.ui = {});

  /* ---------------- 基础工具 ---------------- */
  ui.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  ui.$ = function (sel, root) { return (root || document).querySelector(sel); };
  ui.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  ui.fmt = function (n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); };
  ui.greet = function () {
    const h = new Date().getHours();
    if (h < 5) return '夜深了';
    if (h < 9) return '早上好';
    if (h < 12) return '上午好';
    if (h < 14) return '中午好';
    if (h < 18) return '下午好';
    return '晚上好';
  };

  /* ---------------- 头像 / 星星 / 徽章 ---------------- */
  ui.avatar = function (avId, size, extra) {
    const av = LV.AVATARS.find(function (a) { return a.id === avId; }) || LV.AVATARS[0];
    return '<span class="avatar ' + (extra || '') + '" style="width:' + size + 'px;height:' + size + 'px">' + window.avatarArt(av) + '</span>';
  };
  ui.stars = function (n, max, cls) {
    const total = max || 3;
    let out = '<span class="stars ' + (cls || '') + '">';
    for (let i = 0; i < total; i++) {
      out += '<span class="stars__i ' + (i < n ? 'is-on' : '') + '">' + window.ICON('star') + '</span>';
    }
    return out + '</span>';
  };
  ui.medal = function (a, size, locked) {
    const r = LV.RARITY[a.rarity] || LV.RARITY.common;
    return '<div class="medal ' + (locked ? 'is-locked' : '') + '" style="--m1:' + r.c1 + ';--m2:' + r.c2 + ';width:' + size + 'px;height:' + size + 'px">' +
      '<div class="medal__glow"></div><div class="medal__hex"><div class="medal__in">' +
      window.ICON(a.icon) + '</div></div>' +
      (locked ? '<div class="medal__lock">' + window.ICON('lock') + '</div>' : '') +
      '</div>';
  };
  ui.ring = function (pct, size, color, stroke, track) {
    const r = (size - (stroke || 8)) / 2;
    const c = 2 * Math.PI * r;
    const off = c * (1 - Math.max(0, Math.min(1, pct)));
    return '<svg class="ring" width="' + size + '" height="' + size + '" viewBox="0 0 ' + size + ' ' + size + '">' +
      '<circle cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (track || 'rgba(255,255,255,.08)') + '" stroke-width="' + (stroke || 8) + '"/>' +
      '<circle class="ring__bar" cx="' + size / 2 + '" cy="' + size / 2 + '" r="' + r + '" fill="none" stroke="' + (color || 'url(#none)') + '" stroke-width="' + (stroke || 8) + '" stroke-linecap="round" stroke-dasharray="' + c + '" stroke-dashoffset="' + off + '" transform="rotate(-90 ' + size / 2 + ' ' + size / 2 + ')"/>' +
      '</svg>';
  };
  ui.langBadge = function (lang, size) {
    return '<span class="lang-badge" style="--lb1:' + lang.c1 + ';--lb2:' + lang.c2 + ';width:' + (size || 44) + 'px;height:' + (size || 44) + 'px">' + window.crestArt(lang.id) + '</span>';
  };
  ui.focusMeta = function (f) { return LV.focusMeta[f] || LV.focusMeta.vocab; };

  /* ---------------- 音效（WebAudio 合成） ---------------- */
  let ac = null;
  let soundOn = true;
  function ctx() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; }
    }
    if (ac.state === 'suspended') ac.resume();
    return ac;
  }
  function tone(freq, dur, type, gainVal, delay, slide) {
    if (!soundOn) return;
    const a = ctx();
    if (!a) return;
    const t0 = a.currentTime + (delay || 0);
    const osc = a.createOscillator();
    const gain = a.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(gainVal || 0.07, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(a.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }
  ui.sfx = {
    setEnabled: function (v) { soundOn = !!v; },
    isEnabled: function () { return soundOn; },
    click: function () { tone(620, 0.06, 'sine', 0.04); },
    hover: function () { tone(880, 0.03, 'sine', 0.015); },
    correct: function () {
      tone(659.25, 0.1, 'sine', 0.055); tone(783.99, 0.12, 'sine', 0.06, 0.08); tone(1046.5, 0.16, 'sine', 0.05, 0.16);
    },
    wrong: function () { tone(196, 0.16, 'sawtooth', 0.05, 0, 130); tone(146, 0.2, 'triangle', 0.04, 0.08, 100); },
    coin: function () { tone(988, 0.07, 'triangle', 0.05); tone(1319, 0.14, 'triangle', 0.05, 0.06); },
    swoosh: function () { tone(320, 0.16, 'sine', 0.03, 0, 720); },
    levelup: function () {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) { tone(f, 0.28, 'triangle', 0.055, i * 0.1); });
      tone(1318.5, 0.5, 'sine', 0.04, 0.45);
    },
    combo: function (n) { tone(520 + Math.min(n, 10) * 60, 0.09, 'triangle', 0.04); }
  };

  /* ---------------- 彩带 ---------------- */
  const canvas = document.getElementById('fx-canvas');
  let cctx = null;
  let parts = [];
  let rafId = null;
  const COLORS = ['#8f7bff', '#3fe0d0', '#ffc858', '#ff8fb1', '#5b8bff', '#ff6b6b', '#ffffff'];
  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    cctx = canvas.getContext('2d');
    cctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', resize);
  function loop() {
    if (!cctx) return;
    cctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    parts.forEach(function (p) {
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= 0.992; p.rot += p.vr; p.life -= 1;
      cctx.save();
      cctx.translate(p.x, p.y);
      cctx.rotate(p.rot);
      cctx.globalAlpha = Math.max(0, Math.min(1, p.life / 30));
      cctx.fillStyle = p.color;
      if (p.round) {
        cctx.beginPath(); cctx.arc(0, 0, p.size / 2, 0, Math.PI * 2); cctx.fill();
      } else {
        cctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
      }
      cctx.restore();
    });
    parts = parts.filter(function (p) { return p.life > 0 && p.y < window.innerHeight + 60; });
    if (parts.length) rafId = requestAnimationFrame(loop);
    else { rafId = null; cctx.clearRect(0, 0, window.innerWidth, window.innerHeight); }
  }
  ui.confetti = {
    burst: function (x, y, count, spread, colors) {
      if (!canvas) return;
      if (!cctx) resize();
      const n = count || 60;
      const cx = x == null ? window.innerWidth / 2 : x;
      const cy = y == null ? window.innerHeight * 0.34 : y;
      const palette = colors || COLORS;
      for (let i = 0; i < n; i++) {
        const ang = (spread ? -Math.PI / 2 + (Math.random() - 0.5) * spread : Math.random() * Math.PI * 2);
        const sp = 3 + Math.random() * 7;
        parts.push({
          x: cx + (Math.random() - 0.5) * 40, y: cy + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - (spread ? 4 : 2),
          g: 0.16 + Math.random() * 0.1, size: 5 + Math.random() * 7,
          rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.3,
          color: palette[Math.floor(Math.random() * palette.length)],
          life: 70 + Math.random() * 50, round: Math.random() > 0.7
        });
      }
      if (!rafId) rafId = requestAnimationFrame(loop);
    },
    rain: function () {
      ui.confetti.burst(window.innerWidth * 0.2, -20, 50, Math.PI, COLORS);
      ui.confetti.burst(window.innerWidth * 0.8, -20, 50, Math.PI, COLORS);
    }
  };

  /* ---------------- Toast ---------------- */
  ui.toast = function (msg, type, opts) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const t = document.createElement('div');
    t.className = 'toast toast--' + (type || 'info');
    const icons = { success: 'check', error: 'close', info: 'info', xp: 'bolt', gem: 'gem' };
    t.innerHTML = '<span class="toast__ico">' + window.ICON(icons[type] || 'sparkles') + '</span><span class="toast__body">' + (opts && opts.html ? msg : ui.esc(msg)) + '</span>';
    root.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('is-in'); });
    setTimeout(function () {
      t.classList.remove('is-in');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 300);
    }, (opts && opts.duration) || 3000);
  };
  ui.achievementToast = function (a) {
    const root = document.getElementById('toast-root');
    if (!root) return;
    const r = LV.RARITY[a.rarity] || LV.RARITY.common;
    const t = document.createElement('div');
    t.className = 'toast toast--achievement';
    t.innerHTML = ui.medal(a, 54) +
      '<span class="toast__body"><em style="color:' + r.c1 + '">成就解锁 · ' + r.name + '</em><strong>' + ui.esc(a.name) + '</strong><span>+' + a.xp + ' XP</span></span>';
    root.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('is-in'); });
    setTimeout(function () {
      t.classList.remove('is-in');
      setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 400);
    }, 4200);
  };

  /* ---------------- 浮层数字 ---------------- */
  ui.flyXp = function (text, x, y, color) {
    const el = document.createElement('div');
    el.className = 'fly-xp';
    el.textContent = text;
    el.style.left = (x || window.innerWidth / 2) + 'px';
    el.style.top = (y || window.innerHeight / 2) + 'px';
    if (color) el.style.color = color;
    document.body.appendChild(el);
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 1100);
  };

  /* ---------------- Modal ---------------- */
  let modalStack = [];
  ui.modal = function (opts) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop';
    wrap.innerHTML = '<div class="modal ' + (opts.className || '') + '" role="dialog" aria-modal="true">' +
      (opts.closable === false ? '' : '<button class="modal__x" data-close aria-label="关闭">' + window.ICON('close') + '</button>') +
      (opts.title ? '<h3 class="modal__title">' + opts.title + '</h3>' : '') +
      (opts.sub ? '<p class="modal__sub">' + opts.sub + '</p>' : '') +
      '<div class="modal__body">' + (opts.body || '') + '</div>' +
      (opts.actions ? '<div class="modal__actions">' + opts.actions + '</div>' : '') +
      '</div>';
    root.appendChild(wrap);
    modalStack.push(wrap);
    requestAnimationFrame(function () { wrap.classList.add('is-in'); });
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap || e.target.closest('[data-close]')) ui.closeModal();
    });
    if (opts.onMount) opts.onMount(wrap);
    return wrap;
  };
  ui.closeModal = function () {
    const wrap = modalStack.pop();
    if (!wrap) return;
    wrap.classList.remove('is-in');
    setTimeout(function () { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }, 240);
  };
  ui.closeAllModals = function () {
    while (modalStack.length) ui.closeModal();
  };
  ui.confirm = function (opts) {
    return new Promise(function (resolve) {
      const wrap = ui.modal({
        title: opts.title || '确认',
        sub: opts.sub || '',
        className: 'modal--confirm',
        body: '<p class="modal__text">' + (opts.text || '') + '</p>',
        actions: '<button class="btn btn--ghost" data-close>取消</button><button class="btn btn--primary" data-ok>' + (opts.ok || '确定') + '</button>'
      });
      wrap.querySelector('[data-ok]').addEventListener('click', function () {
        ui.closeModal();
        resolve(true);
      });
      wrap.addEventListener('click', function (e) {
        if (e.target.closest('[data-close]') || e.target === wrap) resolve(false);
      });
    });
  };
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalStack.length) ui.closeModal();
  });

  /* ---------------- 语音合成 ---------------- */
  let voicesReady = false;
  if ('speechSynthesis' in window) {
    window.speechSynthesis.onvoiceschanged = function () { voicesReady = true; };
  }
  ui.speak = function (text, lang, rate) {
    if (!('speechSynthesis' in window)) return false;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = lang || 'en-US';
      u.rate = rate || 0.94;
      u.pitch = 1.02;
      const voices = window.speechSynthesis.getVoices();
      const prefix = (lang || 'en').slice(0, 2).toLowerCase();
      const v = voices.find(function (x) { return (x.lang || '').toLowerCase().indexOf(prefix) === 0; });
      if (v) u.voice = v;
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) { return false; }
  };
  ui.stopSpeak = function () { try { window.speechSynthesis.cancel(); } catch (e) { /* ignore */ } };

  /* ---------------- 页面动画辅助 ---------------- */
  ui.reveal = function (root) {
    const els = ui.$$('[data-reveal]', root || document);
    els.forEach(function (el, i) {
      el.style.setProperty('--d', (i * 45) + 'ms');
      el.classList.add('reveal');
    });
  };
  ui.bump = function (el) {
    if (!el) return;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  };
})();
