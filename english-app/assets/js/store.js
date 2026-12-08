/* ============================================================
   LINGUA · 语灵纪元 — 本地状态与业务逻辑
   注册登录 / 进度 / 成就 / 推荐 / 社区（localStorage 持久化）
   ============================================================ */
(function () {
  'use strict';
  const LV = window.LV;
  const KEY = 'linguaverse.db.v1';

  let DB = { users: {}, session: null, posts: null };
  const store = (LV.store = {});

  /* ---------------- 工具 ---------------- */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function isoToday() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function isoOffset(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function dayDiff(a, b) {
    const pa = new Date(a + 'T00:00:00');
    const pb = new Date(b + 'T00:00:00');
    return Math.round((pb - pa) / 86400000);
  }
  function zeros(n) { return new Array(n).fill(0); }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) { /* 隐私模式下忽略 */ }
  }

  store.exportBackup = function () {
    return {
      app: 'LINGUA 语灵纪元',
      schema: 1,
      exportedAt: new Date().toISOString(),
      data: clone(DB)
    };
  };

  store.importBackup = function (input) {
    let obj;
    try {
      obj = typeof input === 'string' ? JSON.parse(input) : input;
    } catch (e) {
      throw new Error('不是有效的 JSON 备份文件');
    }
    const data = obj && obj.data ? obj.data : obj;
    if (obj && obj.schema && obj.schema > 1) throw new Error('备份版本较新，请更新应用后再导入');
    if (!data || typeof data !== 'object' || !data.users || typeof data.users !== 'object') {
      throw new Error('备份文件缺少账号数据');
    }
    const emails = Object.keys(data.users);
    if (!emails.length) throw new Error('备份文件里没有账号');
    emails.forEach(function (mail) {
      const u = data.users[mail];
      if (!u || !u.profile || !u.profile.email) throw new Error('备份文件中的账号数据不完整');
      const base = blankState(u.profile);
      u.stats = Object.assign({}, base.stats, u.stats);
      u.skills = Object.assign({}, base.skills, u.skills);
      u.pet = Object.assign({}, base.pet, u.pet);
      u.progress = u.progress && typeof u.progress === 'object' ? u.progress : {};
      u.memory = u.memory && typeof u.memory === 'object' ? u.memory : {};
      u.daily = u.daily && typeof u.daily === 'object' ? u.daily : { date: null, answers: {} };
      u.unlockedDates = u.unlockedDates && typeof u.unlockedDates === 'object' ? u.unlockedDates : {};
      u.dailyXp = Array.isArray(u.dailyXp) && u.dailyXp.length === 14 ? u.dailyXp : base.dailyXp;
      u.dailyLessons = Array.isArray(u.dailyLessons) && u.dailyLessons.length === 14 ? u.dailyLessons : base.dailyLessons;
    });
    const current = DB.session;
    if (current && data.users[current]) data.session = current;
    else if (!data.session || !data.users[data.session]) data.session = emails[0];
    if (!Array.isArray(data.posts)) data.posts = Array.isArray(DB.posts) ? DB.posts : [];
    DB = data;
    save();
    return { users: emails.length, session: DB.session };
  };

  function blankState(profile) {
    return {
      profile: profile,
      stats: {
        totalXp: 0, gems: 60, hearts: 5, streak: 0, streakBest: 0,
        lessonsToday: 0, xpToday: 0, speakToday: 0, minutes: 0,
        wordsMastered: 0, bestCombo: 0, threeStars: 0, listenLessons: 0,
        speakAvg: 0, nightStudy: 0, posts: 0, likesReceived: 0,
        perfection: 0, languages: 1, lastStudyDate: null
      },
      skills: { vocab: 10, grammar: 8, listening: 8, speaking: 6 },
      progress: {},
      unlockedDates: {},
      memory: {},
      daily: { date: null, answers: {} },
      pet: {
        name: '小星', species: 'star', growth: 0, bond: 5, fullness: 62,
        food: 3, feeds: 0, pets: 0, plays: 0,
        fedToday: 0, pettedToday: 0, playedToday: 0, adopted: isoToday()
      },
      dailyXp: zeros(14),
      dailyLessons: zeros(14),
      likedPosts: [],
      dayMark: isoToday()
    };
  }

  function demoState() {
    const s = clone(LV.SEED);
    const st = blankState(s.profile);
    st.stats = Object.assign(st.stats, s.stats);
    st.skills = Object.assign({}, s.skills);
    st.pet = Object.assign(st.pet, s.pet);
    st.progress = clone(s.progress);
    st.dailyXp = s.dailyXp.slice();
    st.dailyLessons = s.dailyLessons.slice();
    st.unlockedDates = {
      a1: '2026-11-18', a2: '2026-11-24', a3: '2026-11-25', a4: '2026-11-26',
      a5: '2026-11-27', a6: '2026-11-27', a7: '2026-11-28', a8: '2026-11-29',
      a19: '2026-11-20'
    };
    return st;
  }

  /* ---------------- 初始化 / 持久化 ---------------- */
  store.init = function () {
    let raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* ignore */ }
    if (raw) {
      try { DB = JSON.parse(raw); } catch (e) { DB = null; }
    }
    if (!DB || !DB.users || !Object.keys(DB.users).length) {
      DB = { users: {}, session: null, posts: clone(LV.POSTS) };
      DB.users['traveler@linguaverse.app'] = demoState();
      save();
    }
    if (!DB.posts || !DB.posts.length) DB.posts = clone(LV.POSTS);
    if (DB.session && DB.users[DB.session]) ensureToday(DB.users[DB.session]);
    return DB;
  };

  function ensureToday(st) {
    if (!st.stats) return;
    const today = isoToday();
    if (!st.dayMark) { st.dayMark = today; return; }
    if (st.dayMark === today) return;
    let diff = dayDiff(st.dayMark, today);
    if (diff < 0) diff = 0;
    if (diff > 0) {
      if (diff >= 14) {
        st.dailyXp = zeros(14);
        st.dailyLessons = zeros(14);
      } else {
        st.dailyXp = st.dailyXp.slice(diff).concat(zeros(diff));
        st.dailyLessons = st.dailyLessons.slice(diff).concat(zeros(diff));
      }
      st.stats.lessonsToday = 0;
      st.stats.xpToday = 0;
      st.stats.speakToday = 0;
      if (diff > 1) st.stats.streak = 0;
      if (st.pet) {
        st.pet.fullness = Math.max(8, st.pet.fullness - diff * 9);
        st.pet.fedToday = 0;
        st.pet.pettedToday = 0;
        st.pet.playedToday = 0;
      }
      st.dayMark = today;
      save();
    }
  }

  store.get = function () {
    const st = DB.session ? DB.users[DB.session] : null;
    if (st) ensureToday(st);
    return st;
  };
  store.isAuthed = function () { return !!(DB.session && DB.users[DB.session]); };
  store.profile = function () { const st = store.get(); return st ? st.profile : null; };
  store.stats = function () { const st = store.get(); return st ? st.stats : null; };
  store.save = save;

  /* ---------------- 账号 ---------------- */
  store.login = function (email, password) {
    const mail = String(email || '').trim().toLowerCase();
    const user = DB.users[mail];
    if (!user) return { ok: false, error: '找不到这个邮箱，先注册一个旅者账号吧。' };
    if (user.profile.password !== password) return { ok: false, error: '密码不正确，再试一次。' };
    DB.session = mail;
    ensureToday(user);
    save();
    return { ok: true };
  };

  store.register = function (data) {
    const mail = String(data.email || '').trim().toLowerCase();
    if (!mail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) return { ok: false, error: '请输入有效的邮箱地址。' };
    if (DB.users[mail]) return { ok: false, error: '这个邮箱已经加入语灵纪元了，直接登录吧。' };
    const profile = {
      email: mail, password: data.password, name: String(data.name || '').trim() || '旅者',
      avatar: data.avatar || 'aria', joined: isoToday(), dailyGoal: data.dailyGoal || 50,
      sound: true, currentLang: data.lang || 'en'
    };
    const st = blankState(profile);
    st.stats.languages = 1;
    st.pet.name = String(data.petName || '').trim() || '小星';
    st.pet.species = data.petSpecies || 'star';
    DB.users[mail] = st;
    DB.session = mail;
    save();
    return { ok: true };
  };

  store.logout = function () {
    DB.session = null;
    save();
  };

  store.update = function (patch) {
    const st = store.get();
    if (!st) return;
    if (patch.profile) Object.assign(st.profile, patch.profile);
    if (patch.stats) Object.assign(st.stats, patch.stats);
    if (patch.skills) Object.assign(st.skills, patch.skills);
    save();
  };

  store.resetProgress = function () {
    const st = store.get();
    if (!st) return;
    const profile = st.profile;
    const fresh = blankState(profile);
    fresh.profile = profile;
    fresh.stats.gems = st.stats.gems;
    DB.users[profile.email] = fresh;
    save();
  };

  /* ---------------- 课程与解锁 ---------------- */
  store.lessonRecord = function (lessonId) {
    const st = store.get();
    return st && st.progress[lessonId] ? st.progress[lessonId] : null;
  };

  store.isUnitAccessible = function () {
    return true;
  };

  store.isLessonUnlocked = function () {
    return true;
  };

  store.currentBook = function (langId) {
    const st = store.get();
    const lang = LV.getLanguage(langId);
    const id = st && st.profile ? st.profile.currentBook : null;
    const picked = id ? lang.units.find(function (u) { return u.id === id && u.lessons.length; }) : null;
    return picked || store.currentUnit(langId);
  };

  store.selectBook = function (langId, unitId) {
    const st = store.get();
    const unit = LV.getUnit(langId, unitId);
    if (!st || !unit || !unit.lessons.length) return null;
    st.profile.currentBook = unitId;
    save();
    return unit;
  };

  store.bookNextLesson = function (langId, unitId) {
    const st = store.get();
    const unit = unitId ? LV.getUnit(langId, unitId) : store.currentBook(langId);
    if (!st || !unit) return null;
    return unit.lessons.find(function (l) { return !st.progress[l.id]; }) || null;
  };

  store.recommendedWords = function (limit) {
    const st = store.get();
    if (!st) return [];
    const lang = LV.getLanguage(st.profile.currentLang);
    const book = store.currentBook(lang.id);
    const stageByCode = { A1: '小学', A2: '初中', B1: '高中', B2: '专升本', C1: '考研' };
    const stage = book && (book.stage || stageByCode[book.code]) ? (book.stage || stageByCode[book.code]) : '';
    const order = ['小学', '初中', '高中', '专升本', '考研'];
    const stageIdx = order.indexOf(stage);
    const mem = st.memory || {};
    const unmastered = LV.MEMORY_WORDS.filter(function (w) { return !(mem[w.id] && mem[w.id].known === true); });
    const pool = unmastered.length ? unmastered : LV.MEMORY_WORDS;
    const scored = pool.map(function (w) {
      let score = 0;
      const m = mem[w.id];
      if (m && m.known === false) score += 120;
      else if (m && m.known === true) score -= 60;
      if (stage && w.stage === stage) score += 40;
      if (stageIdx >= 0) {
        const wi = order.indexOf(w.stage);
        if (wi >= 0) score += Math.max(0, 12 - Math.abs(wi - stageIdx) * 4);
      }
      return { w: w, score: score };
    });
    scored.sort(function (a, b) { return b.score - a.score || a.w.w.localeCompare(b.w.w); });
    return scored.slice(0, limit || 8).map(function (x) { return x.w; });
  };

  store.markWord = function (id, known) {
    const st = store.get();
    if (!st || !id) return;
    st.memory = st.memory || {};
    const prev = st.memory[id];
    st.memory[id] = { known: !!known, reviews: (prev ? prev.reviews : 0) + 1, at: isoToday() };
    save();
  };

  store.memoryStats = function () {
    const st = store.get();
    const mem = (st && st.memory) || {};
    const keys = Object.keys(mem);
    return {
      known: keys.filter(function (k) { return mem[k].known; }).length,
      again: keys.filter(function (k) { return mem[k].known === false; }).length,
      total: LV.MEMORY_WORDS.length
    };
  };

  /* ---------------- 今日任务（assets/data/daily.json） ---------------- */
  function dailyState() {
    const st = store.get();
    if (!st) return null;
    if (!st.daily || typeof st.daily !== 'object') st.daily = { date: null, answers: {} };
    if (!st.daily.answers || typeof st.daily.answers !== 'object') st.daily.answers = {};
    return st.daily;
  }

  store.dailyAnswer = function (dateKey, questionKey, choice, correct) {
    const d = dailyState();
    if (!d) return null;
    if (d.date !== dateKey) {
      d.date = dateKey;
      d.answers = {};
    }
    d.answers[questionKey] = {
      choice: choice,
      correct: !!correct,
      at: new Date().toISOString()
    };
    save();
    return d.answers[questionKey];
  };

  store.dailyAnswers = function (dateKey) {
    const d = dailyState();
    if (!d || d.date !== dateKey) return {};
    return d.answers;
  };

  store.dailyStats = function (dateKey, total) {
    const answers = store.dailyAnswers(dateKey);
    const keys = Object.keys(answers);
    return {
      answered: keys.length,
      correct: keys.filter(function (k) { return answers[k].correct; }).length,
      total: total || 0
    };
  };

  store.unitState = function (langId, unit) {
    const st = store.get();
    let done = 0, stars = 0;
    unit.lessons.forEach(function (l) {
      const r = st && st.progress[l.id];
      if (r) { done++; stars += r.stars || 0; }
    });
    return {
      done: done, total: unit.lessons.length, stars: stars,
      maxStars: unit.lessons.length * 3,
      complete: unit.lessons.length > 0 && done === unit.lessons.length,
      accessible: store.isUnitAccessible(langId, unit)
    };
  };

  store.langState = function (langId) {
    const st = store.get();
    const flat = LV.flatLessons(langId);
    let done = 0, stars = 0;
    flat.forEach(function (x) {
      const r = st && st.progress[x.lesson.id];
      if (r) { done++; stars += r.stars || 0; }
    });
    return { done: done, total: flat.length, stars: stars, pct: flat.length ? Math.round(done / flat.length * 100) : 0 };
  };

  store.nextLesson = function (langId) {
    const st = store.get();
    if (!st) return null;
    const book = store.currentBook(langId);
    if (book) {
      const inBook = book.lessons.find(function (l) { return !st.progress[l.id]; });
      if (inBook) return { lesson: inBook, unit: book };
    }
    const flat = LV.flatLessons(langId);
    for (let i = 0; i < flat.length; i++) {
      const x = flat[i];
      if (!st.progress[x.lesson.id]) return x;
    }
    return null;
  };

  store.currentUnit = function (langId) {
    const st = store.get();
    const lang = LV.getLanguage(langId);
    for (let i = 0; i < lang.units.length; i++) {
      const u = lang.units[i];
      if (!u.lessons.length) continue;
      const done = u.lessons.filter(function (l) { return st.progress[l.id]; }).length;
      if (done < u.lessons.length && store.isUnitAccessible(langId, u)) return u;
    }
    for (let i = lang.units.length - 1; i >= 0; i--) if (lang.units[i].lessons.length) return lang.units[i];
    return lang.units[0];
  };

  /* ---------------- 成就 ---------------- */
  store.metrics = function () {
    const st = store.get();
    if (!st) return {};
    const langIds = LV.LANGUAGES.map(function (l) { return l.id; });
    let unitsCompleted = 0;
    langIds.forEach(function (id) {
      LV.getLanguage(id).units.forEach(function (u) {
        if (u.lessons.length && u.lessons.every(function (l) { return st.progress[l.id]; })) unitsCompleted++;
      });
    });
    const languages = langIds.filter(function (id) {
      return LV.flatLessons(id).some(function (x) { return st.progress[x.lesson.id]; });
    }).length;
    const lessonsCompleted = Object.keys(st.progress).length;
    return {
      lessonsCompleted: lessonsCompleted,
      unitsCompleted: unitsCompleted,
      languages: Math.max(languages, 1),
      streak: st.stats.streak,
      speakAvg: st.stats.speakAvg,
      wordsMastered: st.stats.wordsMastered,
      bestCombo: st.stats.bestCombo,
      threeStars: st.stats.threeStars,
      listenLessons: st.stats.listenLessons,
      perfection: st.stats.perfection,
      minutes: st.stats.minutes,
      posts: st.stats.posts,
      likesReceived: st.stats.likesReceived,
      nightStudy: st.stats.nightStudy,
      level: LV.levelInfo(st.stats.totalXp).level,
      petStage: st.pet ? LV.petStage(st.pet.growth).level : 1,
      bond: st.pet ? st.pet.bond : 0,
      feeds: st.pet ? st.pet.feeds : 0
    };
  };

  store.achievements = function () {
    const st = store.get();
    const m = store.metrics();
    return LV.ACHIEVEMENTS.map(function (a) {
      const v = m[a.metric] || 0;
      const unlocked = v >= a.target;
      return Object.assign({}, a, {
        value: Math.min(v, a.target),
        rawValue: v,
        unlocked: unlocked,
        unlockedAt: unlocked ? (st.unlockedDates[a.id] || isoToday()) : null
      });
    });
  };
  store.achievementById = function (id) {
    return store.achievements().find(function (a) { return a.id === id; }) || null;
  };

  function grantAchievements() {
    const st = store.get();
    if (!st) return [];
    const m = store.metrics();
    const today = isoToday();
    const out = [];
    LV.ACHIEVEMENTS.forEach(function (a) {
      if (st.unlockedDates[a.id]) return;
      if ((m[a.metric] || 0) >= a.target) {
        st.unlockedDates[a.id] = today;
        st.stats.totalXp += a.xp;
        st.stats.xpToday += a.xp;
        st.stats.gems += 10;
        if (st.pet) st.pet.growth += 12;
        out.push(Object.assign({}, a, { unlocked: true, unlockedAt: today }));
      }
    });
    if (out.length && st.dailyXp.length) {
      const bonus = out.reduce(function (s, a) { return s + a.xp; }, 0);
      st.dailyXp[st.dailyXp.length - 1] += bonus;
    }
    return out;
  }
  store.grantAchievements = grantAchievements;

  /* ---------------- 完成一节课 ---------------- */
  store.completeLesson = function (langId, lesson, unit, result) {
    const st = store.get();
    if (!st) return null;
    const prev = st.progress[lesson.id];
    const first = !prev;
    const stats = st.stats;
    const levelBefore = LV.levelInfo(stats.totalXp).level;
    const xpBeforeUnlock = stats.totalXp;

    const rec = {
      stars: Math.max(prev ? prev.stars : 0, result.stars),
      acc: Math.max(prev ? prev.acc : 0, Math.round(result.acc)),
      best: Math.max(prev ? prev.best : 0, result.bestCombo),
      at: isoToday()
    };
    st.progress[lesson.id] = rec;

    const xpGain = result.xpGain || 0;
    stats.totalXp += xpGain;
    stats.xpToday += xpGain;
    stats.gems += first ? 8 : 2;
    if (first) stats.lessonsToday += 1;
    stats.minutes += lesson.minutes || 3;
    stats.bestCombo = Math.max(stats.bestCombo, result.bestCombo);
    if (first && result.stars === 3) stats.threeStars += 1;
    if (first && lesson.focus === 'listening') stats.listenLessons += 1;
    if (first && lesson.focus === 'vocab') stats.wordsMastered += 6;
    else if (first) stats.wordsMastered += 2;
    stats.perfection = Math.max(stats.perfection, Math.round(result.acc));
    if (lesson.focus === 'speaking' && result.speakScore) {
      stats.speakAvg = stats.speakAvg ? Math.round((stats.speakAvg * 2 + result.speakScore) / 3) : result.speakScore;
    }
    if (result.spoke) stats.speakToday += 1;
    if (new Date().getHours() >= 22 || new Date().getHours() < 5) stats.nightStudy = Math.max(stats.nightStudy, 1);

    const today = isoToday();
    if (stats.lastStudyDate !== today) {
      const yesterday = isoOffset(-1);
      stats.streak = stats.lastStudyDate === yesterday ? stats.streak + 1 : 1;
      stats.streakBest = Math.max(stats.streakBest, stats.streak);
      stats.lastStudyDate = today;
    }
    if (st.dailyXp.length) st.dailyXp[st.dailyXp.length - 1] += xpGain;
    if (first && st.dailyLessons.length) st.dailyLessons[st.dailyLessons.length - 1] += 1;

    if (first) {
      const focus = lesson.focus === 'boss' ? 'listening' : lesson.focus;
      if (st.skills[focus] != null) st.skills[focus] = Math.min(100, st.skills[focus] + 4);
      const others = Object.keys(st.skills);
      others.forEach(function (k) { if (k !== focus) st.skills[k] = Math.min(100, st.skills[k] + 1); });
    }

    // 语灵成长：学习本身就等于喂养
    const p = st.pet;
    let petGain = null;
    if (p) {
      const petBefore = LV.petStage(p.growth);
      const bondGain = first ? 2 : 1;
      const growthGain = Math.max(6, Math.round(xpGain * 0.55));
      const foodGain = first ? (petBefore.index >= 2 ? 3 : 2) : 1;
      p.growth += growthGain;
      p.bond = Math.min(100, p.bond + bondGain);
      p.fullness = Math.max(0, p.fullness - 4);
      p.food += foodGain;
      const stageAfter = LV.petStage(p.growth);
      petGain = {
        growthGain: growthGain, foodGain: foodGain, bondGain: bondGain,
        stageUp: stageAfter.index > petBefore.index,
        stage: stageAfter, evolved: stageAfter.index > petBefore.index ? stageAfter.name : null
      };
    }

    const newAchievements = grantAchievements();
    save();
    const levelAfter = LV.levelInfo(stats.totalXp).level;
    return {
      xpGain: xpGain,
      achievementXp: newAchievements.reduce(function (s, a) { return s + a.xp; }, 0),
      newAchievements: newAchievements,
      levelUp: levelAfter > levelBefore,
      levelBefore: levelBefore,
      levelAfter: levelAfter,
      xpBefore: xpBeforeUnlock,
      first: first,
      pet: petGain
    };
  };

  /* ---------------- 语灵互动 ---------------- */
  store.pet = function () {
    const st = store.get();
    if (!st || !st.pet) return null;
    const p = st.pet;
    const stage = LV.petStage(p.growth);
    const species = LV.PET_SPECIES_BY_ID(p.species);
    const h = new Date().getHours();
    let mood = 'calm';
    if (p.fullness < 30) mood = 'hungry';
    else if (h >= 23 || h < 5) mood = 'sleepy';
    else if (p.bond >= 40 || st.stats.lastStudyDate === isoToday()) mood = 'happy';
    return Object.assign({}, p, { stage: stage, species: species, mood: mood });
  };

  store.feedPet = function () {
    const st = store.get();
    if (!st || !st.pet) return { ok: false, error: '还没有语灵伙伴。' };
    const p = st.pet;
    if (p.food <= 0) return { ok: false, error: '星果用完了——完成课程就能收获星果。' };
    if (p.fullness >= 100) return { ok: false, error: p.name + '已经很饱啦，晚点再来喂吧。' };
    const before = LV.petStage(p.growth);
    p.food -= 1;
    p.fullness = Math.min(100, p.fullness + 25);
    p.growth += 10;
    p.bond = Math.min(100, p.bond + 2);
    p.feeds += 1;
    p.fedToday += 1;
    const after = LV.petStage(p.growth);
    const achievements = grantAchievements();
    save();
    return { ok: true, stageUp: after.index > before.index, stage: after, achievements: achievements, food: p.food };
  };

  store.petPet = function () {
    const st = store.get();
    if (!st || !st.pet) return { ok: false, error: '还没有语灵伙伴。' };
    const p = st.pet;
    if (p.pettedToday >= 5) return { ok: false, error: '今天已经摸够啦，明天再来吧。' };
    p.pettedToday += 1;
    p.pets += 1;
    p.bond = Math.min(100, p.bond + 1);
    const achievements = grantAchievements();
    save();
    return { ok: true, achievements: achievements, left: 5 - p.pettedToday };
  };

  store.playWithPet = function () {
    const st = store.get();
    if (!st || !st.pet) return { ok: false, error: '还没有语灵伙伴。' };
    const p = st.pet;
    if (p.playedToday >= 1) return { ok: false, error: p.name + '玩累了，今天先休息一下。' };
    if (p.fullness < 15) return { ok: false, error: p.name + '肚子饿了，先喂一颗星果吧。' };
    p.playedToday = 1;
    p.plays += 1;
    p.bond = Math.min(100, p.bond + 2);
    p.fullness = Math.max(0, p.fullness - 6);
    p.growth += 6;
    const achievements = grantAchievements();
    save();
    return { ok: true, achievements: achievements };
  };

  /* ---------------- 个性化推荐 ---------------- */
  const FOCUS_NAME = { vocab: '词汇', grammar: '语法', listening: '听力', speaking: '口语' };

  store.recommendPlan = function (langId) {
    const st = store.get();
    if (!st) return [];
    const flat = LV.flatLessons(langId);
    const skills = st.skills;
    const weak = Object.keys(skills).sort(function (a, b) { return skills[a] - skills[b]; })[0];
    const unlocked = flat.filter(function (x) {
      return store.isLessonUnlocked(langId, x.unit, x.lesson);
    });
    const incomplete = unlocked.filter(function (x) { return !st.progress[x.lesson.id]; });
    const tasks = [];
    const used = {};

    function add(kind, x, tag, reason, extra) {
      if (!x || used[x.lesson.id]) return;
      used[x.lesson.id] = true;
      tasks.push(Object.assign({ kind: kind, lesson: x.lesson, unit: x.unit, tag: tag, reason: reason }, extra || {}));
    }

    // 1. 弱项优先
    const weakTask = incomplete.find(function (x) { return x.lesson.focus === weak; });
    if (weakTask) {
      add('weak', weakTask, '弱项强化', '你的' + FOCUS_NAME[weak] + '评分是四项中最低的（' + skills[weak] + ' 分），先补这一块收益最高。');
    }
    // 2. 主线推进
    const main = incomplete.find(function (x) { return !used[x.lesson.id]; });
    if (main) add('main', main, '主线任务', '沿着当前章节继续前进，解锁新的冒险地图。');
    // 3. 复习拿星
    const review = flat.filter(function (x) {
      const r = st.progress[x.lesson.id];
      return r && r.stars < 3 && !used[x.lesson.id];
    }).sort(function (a, b) { return (st.progress[a.lesson.id].stars) - (st.progress[b.lesson.id].stars); })[0];
    if (review) add('review', review, '巩固复习', '这一关还没拿到三星，复习一次能显著提升熟练度与经验。');
    // 4. 每日口语
    if (st.stats.speakToday < 1) {
      const speakTask = incomplete.find(function (x) { return x.lesson.focus === 'speaking' && !used[x.lesson.id]; });
      if (speakTask) add('speak', speakTask, '每日口语', '今天还没有开口。语灵建议做一次口语跟读，保持发声记忆。');
    }
    // 5. 兜底：其他可玩课程
    if (tasks.length < 3) {
      const extra = incomplete.find(function (x) { return !used[x.lesson.id]; });
      if (extra) add('extra', extra, '随机探索', '用一节课换一点新鲜感，语灵会记住你的每一次探索。');
    }
    return tasks.slice(0, 4);
  };

  store.weakSkill = function () {
    const st = store.get();
    if (!st) return 'vocab';
    return Object.keys(st.skills).sort(function (a, b) { return st.skills[a] - st.skills[b]; })[0];
  };

  /* ---------------- 社区 ---------------- */
  store.posts = function () { return DB.posts || []; };
  store.isLiked = function (postId) {
    const st = store.get();
    return !!(st && st.likedPosts.indexOf(postId) >= 0);
  };
  store.toggleLike = function (postId) {
    const st = store.get();
    const post = (DB.posts || []).find(function (p) { return p.id === postId; });
    if (!st || !post) return false;
    const idx = st.likedPosts.indexOf(postId);
    if (idx >= 0) {
      st.likedPosts.splice(idx, 1);
      post.likes = Math.max(0, post.likes - 1);
    } else {
      st.likedPosts.push(postId);
      post.likes += 1;
      if (post.userId === 'u_aria') st.stats.likesReceived += 1;
    }
    save();
    return idx < 0;
  };
  store.addComment = function (postId, text) {
    const st = store.get();
    const post = (DB.posts || []).find(function (p) { return p.id === postId; });
    if (!st || !post || !text.trim()) return null;
    const c = { user: st.profile.name, avatar: st.profile.avatar, text: text.trim(), time: '刚刚' };
    post.comments.push(c);
    save();
    return c;
  };
  store.addPost = function (text, tag) {
    const st = store.get();
    if (!st || !text.trim()) return null;
    const post = {
      id: 'p' + Date.now(), userId: 'me', time: '刚刚', tag: tag || '分享',
      text: text.trim(), likes: 0, comments: []
    };
    DB.posts.unshift(post);
    st.stats.posts += 1;
    grantAchievements();
    save();
    return post;
  };
  store.prefillCompose = null;

  /* ---------------- 其他 ---------------- */
  store.todayIndex = 13;
  store.last7 = function () {
    const st = store.get();
    if (!st) return [];
    const labels = ['日', '一', '二', '三', '四', '五', '六'];
    const out = [];
    for (let i = 6; i >= 0; i--) {
      const idx = 13 - i;
      const d = new Date();
      d.setDate(d.getDate() - i);
      out.push({
        label: labels[d.getDay()],
        date: (d.getMonth() + 1) + '/' + d.getDate(),
        xp: st.dailyXp[idx] || 0,
        active: (st.dailyXp[idx] || 0) > 0,
        today: i === 0
      });
    }
    return out;
  };
  store.weeklyXp = function () {
    const st = store.get();
    if (!st) return 0;
    return st.dailyXp.slice(7).reduce(function (a, b) { return a + b; }, 0);
  };
  store.totalStars = function () {
    const st = store.get();
    if (!st) return 0;
    return Object.keys(st.progress).reduce(function (s, k) { return s + (st.progress[k].stars || 0); }, 0);
  };
})();
