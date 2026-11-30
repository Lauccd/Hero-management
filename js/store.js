/**
 * store.js — 存档读写与版本校验（V1.1 6.3）
 * 结构严格对应文档：hero / bag / quest / expedition / journal / sect / bounty / flags
 */
(function (global) {
  'use strict';

  const SAVE_KEY = 'hero_terminal_save_v1';
  const VERSION = 1;
  const CFG = global.CFG;

  function mats0() {
    return { iron: 0, hide: 0, herb: 0, wood: 0, shard: 0, moonstone: 0 };
  }

  function freshState() {
    return {
      version: VERSION,
      hero: {
        name: '', gender: '', job: '',
        level: 1, exp: 0, health: 100, gold: 800, rep: 0,
        state: '待命', registeredAt: 0
      },
      bag: { mats: mats0(), equips: [] },
      quest: { activeId: null, done: [], weeklySubmit: 0, weekStamp: '', progress: {} },
      expedition: { running: false, placeId: null, startAt: 0, endAt: 0, mode: null, placeId2: null, loot: null, eventId: null, eventDone: false, eventBonus: null },
      journal: { unlocked: [], cardsCleared: 0, cardPlayable: false, monsters: [] },
      sect: { id: null, joinedAt: 0, contribution: 0 },
      clan: { id: null, name: '', leader: '', members: 0, contribution: 0, level: 1, desc: '', createdAt: 0, joinedAt: 0 },
      bounty: { bestScore: 0, violation: 0, history: [], running: false, bountyId: null, endAt: 0, tactic: 'balanced' },
      achievements: { unlocked: [] },
      logs: [],
      flags: { firstBootDone: false, twistSeen: false }
    };
  }

  function weekKey() {
    const d = new Date();
    const onejan = new Date(d.getFullYear(), 0, 1);
    const week = Math.ceil((((d - onejan) / 86400000) + onejan.getDay() + 1) / 7);
    return d.getFullYear() + '-W' + week;
  }

  let state = null;

  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) { state = freshState(); return state; }
      state = migrate(JSON.parse(raw));
    } catch (e) {
      console.warn('存档读取失败，使用新存档', e);
      state = freshState();
    }
    return state;
  }

  function migrate(s) {
    const base = freshState();
    const out = Object.assign({}, base, s || {});
    out.hero = Object.assign({}, base.hero, s.hero || {});
    out.bag = Object.assign({}, base.bag, s.bag || {});
    out.bag.mats = Object.assign({}, base.bag.mats, (s.bag && s.bag.mats) || {});
    out.bag.equips = Array.isArray(out.bag.equips) ? out.bag.equips : [];
    out.quest = Object.assign({}, base.quest, s.quest || {});
    out.expedition = Object.assign({}, base.expedition, s.expedition || {});
    out.journal = Object.assign({}, base.journal, s.journal || {});
    out.sect = Object.assign({}, base.sect, s.sect || {});
    out.clan = Object.assign({}, base.clan, s.clan || {});
    out.bounty = Object.assign({}, base.bounty, s.bounty || {});
    out.achievements = Object.assign({}, base.achievements, s.achievements || {});
    if (!Array.isArray(out.achievements.unlocked)) out.achievements.unlocked = [];
    out.flags = Object.assign({}, base.flags, s.flags || {});
    out.version = VERSION;
    // 跨周重置提交数
    const wk = weekKey();
    if (out.quest.weekStamp !== wk) {
      out.quest.weekStamp = wk;
      out.quest.weeklySubmit = 0;
    }
    return out;
  }

  function save() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(state)); return true; }
    catch (e) { console.warn('存档写入失败', e); return false; }
  }

  function hasSave() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
      return !!(s && s.version === VERSION && s.hero && s.hero.name);
    } catch (e) { return false; }
  }

  function reset() {
    state = freshState();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
    return state;
  }

  function get() { return state || load(); }

  // ---- 存档内常用操作 ----
  function addMat(id, n) {
    const s = get();
    s.bag.mats[id] = (s.bag.mats[id] || 0) + n;
    if (s.bag.mats[id] < 0) s.bag.mats[id] = 0;
  }
  function mat(id) { return get().bag.mats[id] || 0; }
  function addLog(text) {
    const s = get();
    s.logs = s.logs || [];
    s.logs.unshift({ t: Date.now(), text });
    if (s.logs.length > 60) s.logs.length = 60;
  }
  function addWeeklySubmit() {
    const s = get();
    const wk = weekKey();
    if (s.quest.weekStamp !== wk) { s.quest.weekStamp = wk; s.quest.weeklySubmit = 0; }
    s.quest.weeklySubmit += 1;
  }
  function weeklySubmit() {
    const s = get();
    return s.quest.weekStamp === weekKey() ? (s.quest.weeklySubmit || 0) : 0;
  }

  global.Store = {
    SAVE_KEY, VERSION, freshState, mats0, load, save, hasSave, reset, get,
    addMat, mat, addLog, addWeeklySubmit, weeklySubmit, weekKey
  };
})(window);
