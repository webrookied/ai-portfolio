/* ============================================================
   LINGUA · 语灵纪元 — 路由与启动
   ============================================================ */
(function () {
  'use strict';
  const LV = window.LV;
  const ui = LV.ui;
  const store = LV.store;
  const V = LV.views;
  const app = (LV.app = {});

  const PAGES = {
    home: { title: '冒险地图', sub: 'A LIVING WORLD', parent: 'home', view: 'home', bind: 'bindHome' },
    daily: { title: '今日任务', sub: 'DAILY REVIEW', parent: 'daily', view: 'daily', bind: 'bindDaily' },
    academy: { title: '我的书架', sub: 'CHOOSE A BOOK', parent: 'academy', view: 'academy', bind: 'bindAcademy' },
    book: { title: '书籍详情', sub: 'BOOKSHELF', parent: 'academy', view: 'book', bind: 'bindBook' },
    memory: { title: '记忆星图', sub: 'MEMORY MAP', parent: 'memory', view: 'memory', bind: 'bindMemory' },
    journey: { title: '成长轨迹', sub: 'GROWTH JOURNEY', parent: 'journey', view: 'journey', bind: 'bindJourney' },
    quest: { title: '语灵指引', sub: 'ADAPTIVE PATH', parent: 'quest', view: 'quest', bind: 'bindQuest' },
    guild: { title: '星辉公会', sub: 'GUILD HALL', parent: 'guild', view: 'guild', bind: 'bindGuild' },
    trophies: { title: '成就殿堂', sub: 'TROPHY HALL', parent: 'trophies', view: 'trophies', bind: 'bindTrophies' }
  };

  function parseHash() {
    const raw = (location.hash || '').replace(/^#\/?/, '');
    const parts = raw.split('/').filter(Boolean);
    const page = PAGES[parts[0]] ? parts[0] : 'home';
    return { page: page, arg: parts[1] || null, arg2: parts[2] || null };
  }

  app.render = function () {
    if (!store.isAuthed()) { app.showAuth(); return; }
    const el = document.getElementById('shell');
    const auth = document.getElementById('auth-screen');
    if (el) el.classList.remove('hidden');
    if (auth) { auth.classList.add('hidden'); auth.innerHTML = ''; }
    const info = PAGES[parseHash().page];
    const parsed = parseHash();
    const rail = document.getElementById('rail');
    const top = document.getElementById('topbar');
    const view = document.getElementById('view');
    rail.innerHTML = V.rail(info.parent);
    top.innerHTML = V.topbar(info.title, info.sub);
    let html = '';
    if (parsed.page === 'home') html = V.home();
    else if (parsed.page === 'daily') html = V.daily();
    else if (parsed.page === 'academy') html = V.academy(parsed.arg);
    else if (parsed.page === 'book') html = V.book(parsed.arg, parsed.arg2);
    else if (parsed.page === 'memory') html = V.memory();
    else if (parsed.page === 'journey') html = V.journey();
    else if (parsed.page === 'quest') html = V.quest();
    else if (parsed.page === 'guild') html = V.guild();
    else if (parsed.page === 'trophies') html = V.trophies();
    view.innerHTML = html;
    view.style.animation = 'none';
    void view.offsetWidth;
    view.style.animation = '';
    ui.reveal(view);
    if (V[info.bind]) V[info.bind]();
    document.title = 'LINGUA · ' + info.title + ' — 语灵纪元';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  app.showAuth = function () {
    const shell = document.getElementById('shell');
    const auth = document.getElementById('auth-screen');
    const lesson = document.getElementById('lesson-root');
    if (shell) shell.classList.add('hidden');
    if (lesson) { lesson.classList.add('hidden'); lesson.innerHTML = ''; }
    if (auth) auth.classList.remove('hidden');
    document.body.style.overflow = '';
    ui.stopSpeak();
    V.auth();
    document.title = 'LINGUA · 语灵纪元 — 游戏化多语种学习';
  };

  app.enter = function () {
    const st = store.get();
    if (!st) { app.showAuth(); return; }
    ui.sfx.setEnabled(st.profile.sound);
    const auth = document.getElementById('auth-screen');
    if (auth) { auth.classList.add('hidden'); auth.innerHTML = ''; }
    const shell = document.getElementById('shell');
    if (shell) shell.classList.remove('hidden');
    if (!location.hash || location.hash === '#/' || location.hash === '#') location.hash = '#/home';
    app.render();
    setTimeout(function () {
      if (store.get()) ui.toast('欢迎回来，' + st.profile.name + '。' + store.pet().name + '在等你。', 'success');
    }, 550);
  };

  app.navigate = function (hash) {
    if (location.hash === hash) app.render();
    else location.hash = hash;
  };

  function init() {
    store.init();
    window.addEventListener('hashchange', function () { app.render(); });
    if (store.isAuthed()) {
      ui.sfx.setEnabled(store.get().profile.sound);
      app.enter();
    } else {
      app.showAuth();
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
