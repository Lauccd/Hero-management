/**
 * game.js — 规则与结算（V1.1）
 * 纯逻辑，不碰 DOM。数值口径对应文档 2.6 / 3.1.5 / 3.3 / 3.4 / 3.5 / 3.6 / 3.7 / 3.8。
 */
(function (global) {
  'use strict';

  const CFG = global.CFG, Store = global.Store;
  const QUALITY_RANK = { '普通': 0, '精良': 1, '完美': 2 };
  const QUALITY_COEF = { '普通': 1.0, '精良': 1.2, '完美': 1.4 };
  const GRADE_RANK = { 'C': 0, 'B': 1, 'A': 2, 'S': 3 };

  function S() { return Store.get(); }
  function dur(sec) { return Math.max(1, Math.round(sec * (CFG.TIME_SCALE || 1))); }
  function expMode(id) { return CFG.EXPEDITION_MODES[id] || CFG.EXPEDITION_MODES.steady; }
  function bountyTactic(id) { return CFG.BOUNTY_TACTICS[id] || CFG.BOUNTY_TACTICS.balanced; }

  // ================= 注册 =================
  function register(data) {
    const s = S();
    const now = Date.now();
    s.registered = true; // 兼容旧字段
    Object.assign(s.hero, {
      name: data.name, gender: data.gender, job: data.job,
      level: 1, exp: 0, health: 100, gold: 800, rep: 0,
      state: '待命', registeredAt: now, lastHealthAt: now
    });
    s.flags.firstBootDone = true;
    Store.addLog('档案已建立，发放 800 G 启动资金。');
    Store.save();
    return s;
  }

  // ================= 2.6 状态判定 =================
  const STAGES = {
    lazy:    { key: 'lazy',    name: '懒散', color: '#9aa4b2', tip: '局里快忘了你' },
    idle:    { key: 'idle',    name: '空闲', color: '#5b8def', tip: '可接委托' },
    standby: { key: 'standby', name: '待命', color: '#2bbfa0', tip: '可接委托' },
    busy:    { key: 'busy',    name: '忙碌', color: '#e0713a', tip: '注意休息' }
  };

  function baseStage() {
    const n = Store.weeklySubmit();
    if (n === 0) return STAGES.lazy;
    if (n <= 2) return STAGES.idle;
    if (n <= 4) return STAGES.standby;
    return STAGES.busy;
  }

  function isSameDay(a, b) {
    if (!a) return false;
    const da = new Date(a), db = new Date(b);
    return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
  }

  function stateInfo() {
    const s = S();
    if (s.expedition.running) return { name: '远征中', color: '#e0b558', tip: '归来后回落档位', key: 'expedition' };
    if (s.bounty && s.bounty.running) return { name: '讨伐中', color: '#cf5b4c', tip: '归来后回落档位', key: 'bounty' };
    if (!Store.weeklySubmit() && isSameDay(s.hero.registeredAt, Date.now())) {
      return { name: '待命', color: STAGES.standby.color, tip: '可接委托', key: 'standby' };
    }
    return baseStage();
  }

  // ================= 3.1.5 等级 / 健康 =================
  function expNeeded(level) { return 100 * Math.max(1, level); }

  function addExp(n) {
    const h = S().hero;
    h.exp = (h.exp || 0) + n;
    let up = false;
    while (h.level < 10 && h.exp >= expNeeded(h.level)) {
      h.exp -= expNeeded(h.level);
      h.level += 1; up = true;
      Store.addLog('等级提升至 Lv.' + h.level + '！');
    }
    if (h.level >= 10) h.exp = Math.min(h.exp, expNeeded(10));
    return up;
  }

  function recoverHealth() {
    const h = S().hero;
    h.lastHealthAt = h.lastHealthAt || h.registeredAt || Date.now();
    const slots = Math.floor((Date.now() - h.lastHealthAt) / 600000);
    if (slots > 0) {
      h.health = Math.min(100, (h.health || 100) + slots * 5);
      h.lastHealthAt += slots * 600000;
      Store.save();
    }
    return healthInfo();
  }

  function consumeHealth(min, max) {
    const h = S().hero;
    const d = Math.floor(min + Math.random() * (max - min + 1));
    h.health = Math.max(0, (h.health || 100) - d);
    h.lastHealthAt = Date.now();
    return d;
  }

  function healthInfo() {
    const h = S().hero;
    return {
      health: h.health || 0, level: h.level || 1, exp: h.exp || 0,
      need: expNeeded(h.level || 1), low: (h.health || 0) < 30
    };
  }

  // ================= 3.3 主线 =================
  function activeQuest() {
    const id = S().quest.activeId;
    return id ? questById(id) : null;
  }
  function questById(id) { return CFG.QUESTS.find(q => q.id === id); }
  function firstAvailable() {
    const done = S().quest.done;
    return CFG.QUESTS.find(q => !done.includes(q.id) && (!q.prereq || done.includes(q.prereq))) || null;
  }

  function bestEquip(recipeId) {
    return S().bag.equips
      .filter(e => !recipeId || e.recipe === recipeId)
      .reduce((best, e) => (!best || (QUALITY_RANK[e.quality] || 0) > (QUALITY_RANK[best.quality] || 0)) ? e : best, null);
  }

  function questProgress(q) {
    const s = S();
    const c = q.condition;
    let cur = 0;
    switch (c.type) {
      case 'expeditionPlace':
        cur = (s.quest.materialFrom || {})['expedition_' + c.place] || 0;
        break;
      case 'forgeQuality': {
        const e = bestEquip(c.recipe);
        cur = (e && (QUALITY_RANK[e.quality] || 0) >= (QUALITY_RANK[c.quality] || 0)) ? 1 : 0;
        break;
      }
      case 'materialFrom':
        cur = (s.quest.materialFrom || {})[c.material + '_' + c.place] || 0;
        break;
      case 'journalFromPlace':
        cur = s.journal.unlocked.filter(id => {
          const j = CFG.JOURNALS.find(x => x.id === id);
          return j && j.place === c.place;
        }).length;
        break;
      case 'bountyGrade':
        cur = (s.bounty.history || []).filter(h => h.grade && (GRADE_RANK[h.grade] || 0) >= (GRADE_RANK[c.grade] || 0)).length;
        break;
      case 'forgeAndSect':
        cur = (bestEquip(c.recipe) && s.sect.id) ? 1 : 0;
        break;
    }
    return { cur: Math.min(cur, c.target), target: c.target, done: cur >= c.target };
  }

  function acceptQuest(id) {
    const s = S();
    const q = questById(id);
    if (!q || s.quest.done.includes(id) || s.quest.activeId) return false;
    s.quest.activeId = id;
    s.quest.progress = s.quest.progress || {};
    s.quest.progress[id] = questProgress(q).cur;
    Store.addLog('接取主线：' + q.title);
    Store.save();
    return true;
  }

  function ensureActiveQuest() {
    const s = S();
    if (s.quest.activeId) return activeQuest();
    const next = firstAvailable();
    if (next) { acceptQuest(next.id); return next; }
    return null;
  }

  /** 轮询当前任务，完成则结算并返回任务对象（奖励只发一次） */
  function checkQuest() {
    const s = S();
    const q = activeQuest();
    if (!q) return null;
    const p = questProgress(q);
    s.quest.progress[q.id] = p.cur;
    if (!p.done) { Store.save(); return null; }

    const r = q.rewards || {};
    const penalty = (s.bounty.violation || 0) >= 3 ? 0.8 : 1;
    if (r.gold) s.hero.gold += Math.floor(r.gold * penalty);
    if (r.rep) s.hero.rep += Math.floor(r.rep * penalty);
    if (r.title) s.hero.title = r.title;
    if (r.item) {
      if (r.item.recipe) {
        s.bag.equips.unshift({ recipe: r.item.recipe, quality: r.item.quality || '普通', madeAt: Date.now() });
      } else if (r.item.material) {
        Store.addMat(r.item.material, r.item.count || 1);
      }
    }
    s.quest.done.push(q.id);
    s.quest.activeId = null;
    Store.addWeeklySubmit();
    const up = addExp(50);
    Store.addLog('完成主线「' + q.title + '」 +' + (r.gold || 0) + 'G，声望 +' + (r.rep || 0));
    if (up) Store.addLog('等级提升至 Lv.' + s.hero.level);
    Store.save();
    checkAchievements();
    return q;
  }

  function addMaterialFrom(material, place, n) {
    const s = S();
    s.quest.materialFrom = s.quest.materialFrom || {};
    const key = material + '_' + place;
    s.quest.materialFrom[key] = (s.quest.materialFrom[key] || 0) + n;
    Store.addMat(material, n);
  }

  // ================= 3.5 远征 =================
  function placeById(id) { return CFG.EXPEDITIONS.find(e => e.id === id); }
  function placeUnlocked(p) { return !p.unlockQuest || S().quest.done.includes(p.unlockQuest); }

  function sectGoldBuff() {
    const s = S();
    let bonus = 0;
    if (s.clan && s.clan.id) {
      const lv = CFG.CLAN_LEVELS.find(l => l.level === (s.clan.level || 1)) || CFG.CLAN_LEVELS[0];
      bonus += lv.gold || 0;
    }
    return bonus;
  }
  function expeditionCost(p, modeId) {
    const cut = (S().sect.id === 's_rock') ? 0.9 : 1;
    return Math.max(1, Math.ceil(p.supply * expMode(modeId).cost * cut));
  }
  function expeditionDuration(p, modeId) {
    let sec = dur(p.duration * expMode(modeId).duration);
    if (S().sect.id === 's_gray') sec = Math.round(sec * 0.9);
    return Math.max(1, sec);
  }
  function canExpedition(p, modeId) {
    const s = S();
    if (s.expedition.running || (s.bounty && s.bounty.running)) return { ok: false, msg: 'expeditionBusy' };
    if (!placeUnlocked(p)) return { ok: false, msg: 'expeditionLocked' };
    if (s.hero.gold < expeditionCost(p, modeId)) return { ok: false, msg: 'expeditionPoor' };
    if ((s.hero.health || 100) < 30) return { ok: false, msg: 'expeditionTired' };
    return { ok: true };
  }
  function startExpedition(id, modeId) {
    const s = S(), p = placeById(id);
    if (!p) return { ok: false };
    const mode = expMode(modeId);
    const chk = canExpedition(p, mode.id);
    if (!chk.ok) return chk;
    const cost = expeditionCost(p, mode.id);
    const pool = CFG.EXPEDITION_EVENTS;
    const event = pool[Math.floor(Math.random() * pool.length)];
    s.hero.gold -= cost;
    s.expedition = {
      running: true, placeId: id, startAt: Date.now(),
      endAt: Date.now() + expeditionDuration(p, mode.id) * 1000,
      mode: mode.id, placeId2: null, loot: null,
      eventId: event.id, eventDone: false, eventBonus: null
    };
    Store.addLog('派出勇者前往' + p.name + '（' + mode.name + '），消耗补给 ' + cost + 'G。');
    Store.save();
    return { ok: true, place: p, cost: cost, mode: mode, event: event };
  }

  /** 转盘：6 格等权重（材料3 / 金币1 / 手记1 / 声望1），叠加路线与途中事件加成 */
  function rollExpedition(p, modeId) {
    const s = S(), e = s.expedition;
    const mode = expMode(modeId || (e && e.mode));
    const eb = (e && e.eventBonus) || {};
    const r = Math.random();
    let slot;
    if (r < 3 / 6) slot = 'material';
    else if (r < 4 / 6) slot = 'gold';
    else if (r < 5 / 6) slot = 'journal';
    else slot = 'rep';

    const out = { slot: slot, mats: {}, gold: 0, rep: p.rep + (eb.extraRep || 0), journalId: null, bonus: 0, healthLost: 0 };
    const mul = mode.reward * (eb.rewardMul || 1);

    if (slot === 'material') {
      const mat = p.mainMats[Math.floor(Math.random() * p.mainMats.length)];
      out.mats[mat] = Math.max(1, Math.round((2 + Math.floor(Math.random() * 3)) * mul));
      if (p.rareMats.length && Math.random() < p.rareChance) {
        const rare = p.rareMats[0];
        out.mats[rare] = (out.mats[rare] || 0) + 1;
        out.bonus = 1;
      }
    } else if (slot === 'gold') {
      out.gold = Math.max(0, Math.round((30 + Math.floor(Math.random() * 51)) * (1 + sectGoldBuff()) * mul) + (eb.extraGold || 0));
    } else if (slot === 'journal') {
      let chance = p.journalChance + (eb.journalBoost || 0);
      if (s.sect.id === 's_star') chance += 0.10;
      if (s.clan && s.clan.id) {
        const lv = CFG.CLAN_LEVELS.find(l => l.level === (s.clan.level || 1)) || CFG.CLAN_LEVELS[0];
        chance += lv.journal || 0;
      }
      if (Math.random() <= chance) {
        let pool = CFG.JOURNALS.filter(j => !s.journal.unlocked.includes(j.id) && j.place === p.id);
        if (!pool.length) pool = CFG.JOURNALS.filter(j => !s.journal.unlocked.includes(j.id));
        if (pool.length) out.journalId = pool[Math.floor(Math.random() * pool.length)].id;
        else { out.gold += Math.round(60 * mul); out.bonus = 2; }
      }
    } else {
      out.rep += 4;
      out.bonus = 3;
    }
    return out;
  }

  function returnExpedition() {
    const s = S();
    if (!s.expedition.running) return null;
    const p = placeById(s.expedition.placeId);
    const mode = expMode(s.expedition.mode);
    const eb = s.expedition.eventBonus || {};
    const loot = s.expedition.loot || rollExpedition(p, mode.id);

    // 先写存档再弹对话（3.5.2）
    Object.keys(loot.mats).forEach(function (m) { addMaterialFrom(m, p.id, loot.mats[m]); });
    s.hero.gold += loot.gold;
    s.hero.rep += loot.rep;

    // 健康结算：路线倍率 + 途中事件的治疗/受伤
    const rawLoss = consumeHealth(10, 20);
    let loss = Math.max(0, Math.round(rawLoss * mode.healthLoss));
    s.hero.health = Math.max(0, Math.min(100, s.hero.health + rawLoss - loss));
    if (eb.heal) { s.hero.health = Math.min(100, s.hero.health + eb.heal); loss = Math.max(0, loss - eb.heal); }
    if (eb.hurt) { s.hero.health = Math.max(0, s.hero.health - eb.hurt); loss += eb.hurt; }
    loot.healthLost = loss;

    let newJournal = null;
    if (loot.journalId && !s.journal.unlocked.includes(loot.journalId)) {
      s.journal.unlocked.push(loot.journalId);
      newJournal = CFG.JOURNALS.find(j => j.id === loot.journalId);
    }
    const up = addExp(20 + loot.rep);

    s.quest.materialFrom = s.quest.materialFrom || {};
    const ek = 'expedition_' + p.id;
    s.quest.materialFrom[ek] = (s.quest.materialFrom[ek] || 0) + 1;

    s.expedition.history = s.expedition.history || [];
    s.expedition.history.unshift({
      placeId: p.id, at: Date.now(), gold: loot.gold, rep: loot.rep,
      mats: loot.mats, journal: newJournal ? newJournal.title : null,
      mode: mode.id, eventId: s.expedition.eventId || null
    });
    if (s.expedition.history.length > 40) s.expedition.history.length = 40;

    s.expedition.running = false;
    s.expedition.placeId = null;
    s.expedition.loot = null;
    s.expedition.mode = null;
    s.expedition.eventId = null;
    s.expedition.eventDone = false;
    s.expedition.eventBonus = null;
    s.journal.cardPlayable = true;

    if (s.clan && s.clan.id) s.clan.contribution += 15;

    Store.addLog('远征归来：' + p.name + '（' + mode.name + '），+' + loot.gold + 'G，声望 +' + loot.rep);
    Store.save();
    checkAchievements();
    const doneQuest = checkQuest();
    return { place: p, loot: loot, newJournal: newJournal, leveled: up, doneQuest: doneQuest, mode: mode };
  }

  /** 远征途中事件：进度约 40% 时触发；只在未结束时可结算 */
  function pendingExpeditionEvent() {
    const e = S().expedition;
    if (!e.running || e.eventDone || !e.eventId) return null;
    const total = e.endAt - e.startAt;
    if (total <= 0) return null;
    const now = Date.now();
    if (now < e.startAt + total * 0.4 || now >= e.endAt) return null;
    return CFG.EXPEDITION_EVENTS.find(x => x.id === e.eventId) || null;
  }

  function resolveExpeditionEvent(value) {
    const s = S(), e = s.expedition;
    const ev = CFG.EXPEDITION_EVENTS.find(x => x.id === e.eventId);
    if (!ev || e.eventDone) return { ok: false, msg: '当前没有待处理的途中事件' };
    const choice = ev.choices.find(c => c.value === value);
    if (!choice) return { ok: false, msg: '无效的选择' };
    const eff = choice.effect || {};
    const eb = e.eventBonus || {};
    e.eventBonus = {
      rewardMul: (eb.rewardMul || 1) * (eff.rewardMul || 1),
      extraGold: (eb.extraGold || 0) + (eff.extraGold || 0),
      extraRep: (eb.extraRep || 0) + (eff.extraRep || 0),
      journalBoost: (eb.journalBoost || 0) + (eff.journalBoost || 0),
      heal: (eb.heal || 0) + (eff.heal || 0),
      hurt: (eb.hurt || 0) + (eff.hurt || 0)
    };
    if (eff.endAtDelta) e.endAt = Math.max(Date.now() + 500, e.endAt + eff.endAtDelta * 1000);
    if (eff.heal) s.hero.health = Math.min(100, (s.hero.health || 0) + eff.heal);
    if (eff.hurt) s.hero.health = Math.max(0, (s.hero.health || 0) - eff.hurt);
    e.eventDone = true;
    Store.addLog('远征途中「' + ev.title + '」：' + choice.label + '。');
    Store.save();
    return { ok: true, event: ev, choice: choice, result: choice.result };
  }

  function remainingExpedition() {
    const e = S().expedition;
    return e.running ? Math.max(0, e.endAt - Date.now()) : 0;
  }

  // ================= 3.4.4 打铁判定 =================
  function forgeScore(pos) {
    if (pos >= 45 && pos <= 55) return 1;
    if ((pos >= 30 && pos < 45) || (pos > 55 && pos <= 70)) return 0.5;
    return 0;
  }
  function scoreQuality(total) {
    if (total >= 2.5) return '完美';
    if (total >= 1.5) return '精良';
    return '普通';
  }
  function canForge(recipe) {
    const s = S();
    if (s.expedition.running || s.bounty.running) return { ok: false, msg: '远征或讨伐进行中，工坊已锁定' };
    for (const m in recipe.cost) if (Store.mat(m) < recipe.cost[m]) return { ok: false, msg: '材料不足：' + CFG.MATERIALS[m].name };
    return { ok: true };
  }
  function finishForge(recipeId, score) {
    const s = S(), recipe = CFG.RECIPES.find(r => r.id === recipeId);
    if (!recipe) return { ok: false, msg: '配方不存在' };
    const chk = canForge(recipe);
    if (!chk.ok) return chk;
    for (const m in recipe.cost) Store.addMat(m, -recipe.cost[m]);
    const quality = scoreQuality(score);
    s.bag.equips.unshift({ recipe: recipeId, quality: quality, madeAt: Date.now() });
    Store.addLog('锻造「' + recipe.name + '」成功，品质：' + quality);
    Store.save();
    checkAchievements();
    return { ok: true, recipe: recipe, quality: quality, doneQuest: checkQuest() };
  }

  // ================= 3.6.2 翻牌配对 =================
  function newCardDeck() {
    const deck = [];
    CFG.CARD_MONSTERS.forEach(m => { deck.push(m.id, m.id); });
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = deck[i]; deck[i] = deck[j]; deck[j] = t;
    }
    return deck;
  }
  function flipPair(deck, a, b) {
    const s = S();
    if (!s.journal.cardPlayable) return { ok: false, msg: '本次归来已玩过翻牌' };
    if (a === b || deck[a] !== deck[b]) return { ok: false, msg: '不匹配' };
    const m = CFG.CARD_MONSTERS.find(x => x.id === deck[a]);
    if (!s.journal.monsters.includes(m.id)) {
      s.journal.monsters.push(m.id);
      s.hero.gold += 30;
      Store.addLog('翻牌解锁魔物「' + m.name + '」，+30G');
    }
    Store.save();
    return { ok: true, monster: m };
  }
  function clearCards() {
    const s = S();
    s.journal.cardsCleared += 1;
    s.journal.cardPlayable = false;
    const pool = CFG.JOURNALS.filter(j => !s.journal.unlocked.includes(j.id));
    let extra = null;
    if (pool.length) { extra = pool[0]; s.journal.unlocked.push(extra.id); }
    Store.addLog('翻牌全清，额外解锁手记一篇。');
    Store.save();
    checkAchievements();
    return { extra: extra, doneQuest: checkQuest() };
  }

  // ================= 3.7 秩序与家族 =================
  function sectMet(req) {
    const s = S();
    switch (req.type) {
      case 'rep': return s.hero.rep >= req.value;
      case 'gold': return s.hero.gold >= req.value;
      case 'journal': return s.journal.unlocked.length >= req.value;
      case 'expedition': return (s.expedition.history || []).length >= req.value;
    }
    return false;
  }
  function joinSect(id) {
    const s = S();
    const sect = CFG.SECTS.find(x => x.id === id);
    if (!sect) return { ok: false, msg: '家族不存在' };
    if (s.sect.id) return { ok: false, msg: '已加入家族，Demo 阶段不可更换' };
    if (!sectMet(sect.req)) return { ok: false, msg: '未达加入门槛：' + sect.reqText };
    s.sect.id = id;
    s.sect.joinedAt = Date.now();
    Store.addLog('加入秩序阵营：' + sect.name);
    Store.save();
    checkAchievements();
    return { ok: true, sect: sect, doneQuest: checkQuest() };
  }

  const SENSITIVE = ['管理局', '专员', '秩序'];
  function createClan(name, desc) {
    const s = S();
    const n = (name || '').trim();
    if ((s.hero.rep || 0) < 800) return { ok: false, msg: '创建条件不足：声望需 ≥ 800' };
    if ((s.hero.gold || 0) < 800) return { ok: false, msg: '创建条件不足：金币需 ≥ 800 G' };
    if (n.length < 2 || n.length > 8) return { ok: false, msg: '家族名称限 2–8 个字符' };
    if (SENSITIVE.some(k => n.includes(k))) return { ok: false, msg: '名称含敏感关键词，创建失败（未扣费）' };
    if (s.clan.id) return { ok: false, msg: '你已属于一个家族' };
    s.hero.gold -= 800;
    s.clan = {
      id: 'clan_' + Date.now(), name: n, leader: s.hero.name, members: 1,
      contribution: 0, level: 1, desc: (desc || '').slice(0, 80),
      createdAt: Date.now(), joinedAt: Date.now()
    };
    Store.addLog('创建家族「' + n + '」，消耗 800G。');
    Store.save();
    checkAchievements();
    return { ok: true, clan: s.clan };
  }
  function quitClan() {
    const s = S();
    if (!s.clan.id) return { ok: false, msg: '你不属于任何家族' };
    const name = s.clan.name;
    s.clan = Store.freshState().clan;
    Store.addLog('退出家族「' + name + '」。');
    Store.save();
    return { ok: true };
  }
  function clanLevel(contribution) {
    let lv = CFG.CLAN_LEVELS[0];
    CFG.CLAN_LEVELS.forEach(l => { if (contribution >= l.need) lv = l; });
    return lv;
  }
  function clanBuffs() {
    const s = S();
    if (!s.clan.id) return null;
    const lv = clanLevel(s.clan.contribution || 0);
    return { level: lv.level, cap: lv.cap, gold: lv.gold, bountyRep: lv.bountyRep, journal: lv.journal };
  }
  function contribute(material) {
    const s = S();
    if (!s.clan.id) return { ok: false, msg: '需要先创建或加入家族' };
    if (Store.mat(material) < 1) return { ok: false, msg: '没有该材料' };
    Store.addMat(material, -1);
    const val = CFG.MATERIALS[material].rarity === 'rare' ? 10 : 3;
    s.clan.contribution += val;
    Store.addLog('捐献' + CFG.MATERIALS[material].name + '，家族贡献 +' + val);
    Store.save();
    return { ok: true, val: val };
  }
  function orderScore() {
    const s = S();
    return Math.floor(Store.weeklySubmit() * 1 + (s.hero.rep || 0) / 10 + (s.expedition.history || []).length);
  }

  // ================= 成就徽章 =================
  function achievementCurrent(a) {
    const s = S();
    switch (a.type) {
      case 'expeditions': return (s.expedition.history || []).length;
      case 'places': return new Set((s.expedition.history || []).map(r => r.placeId)).size;
      case 'perfect': return s.bag.equips.some(e => e.quality === '完美') ? 1 : 0;
      case 'journals': return s.journal.unlocked.length;
      case 'bountyGrade': return (s.bounty.history || []).some(h => h.grade && (GRADE_RANK[h.grade] || 0) >= (GRADE_RANK[a.value] || 0)) ? 1 : 0;
      case 'clan': return (s.sect.id || s.clan.id) ? 1 : 0;
      case 'quests': return s.quest.done.length;
      default: return 0;
    }
  }
  function achievementProgress(a) {
    const cur = achievementCurrent(a);
    const target = a.type === 'bountyGrade' ? 1 : a.value;
    return { cur: Math.min(cur, target), target: target, done: cur >= target };
  }
  /** 批量判定并发放成就奖励；返回本次新解锁的成就列表 */
  function checkAchievements() {
    const s = S(), got = [];
    CFG.ACHIEVEMENTS.forEach(function (a) {
      if (s.achievements.unlocked.includes(a.id)) return;
      if (!achievementProgress(a).done) return;
      s.achievements.unlocked.push(a.id);
      if (a.reward.gold) s.hero.gold += a.reward.gold;
      if (a.reward.rep) s.hero.rep += a.reward.rep;
      if (a.reward.title && (!s.hero.title || s.hero.title === '见习勇者')) s.hero.title = a.reward.title;
      Store.addLog('解锁成就「' + a.name + '」：+' + (a.reward.gold || 0) + 'G，声望 +' + (a.reward.rep || 0));
      got.push(a);
    });
    if (got.length) Store.save();
    return got;
  }

  // ================= 3.8 讨伐悬赏 =================
  function bountyById(id) { return CFG.BOUNTIES.find(b => b.id === id); }
  function bestQualityCoef() {
    const e = bestEquip(null);
    return e ? (QUALITY_COEF[e.quality] || 1) : 1;
  }
  function bountyValue(tacticId) {
    const s = S(), h = s.hero;
    const t = bountyTactic(tacticId || (s.bounty && s.bounty.tactic));
    const healthMod = (h.health || 100) >= 60 ? 1.0 : 0.8;
    const rand = 0.8 + Math.random() * 0.4;
    const tacticMul = t.value === 'random' ? (0.7 + Math.random() * 0.9) : t.value;
    let v = (20 * (h.level || 1) + 100) * bestQualityCoef() * rand * healthMod * tacticMul;
    if (s.sect.id === 's_dawn') v *= 1.10;
    return Math.floor(v);
  }
  function gradeOf(value, threshold) {
    if (value >= threshold * 1.5) return 'S';
    if (value >= threshold) return 'A';
    if (value >= threshold * 0.7) return 'B';
    return 'C';
  }
  function canBounty(b) {
    const s = S();
    if (s.expedition.running || s.bounty.running) return { ok: false, msg: '已有任务进行中' };
    if ((s.hero.level || 1) < b.level) return { ok: false, msg: '等级不足，需要 Lv.' + b.level };
    return { ok: true };
  }
  function startBounty(id, tacticId) {
    const s = S(), b = bountyById(id);
    if (!b) return { ok: false };
    const chk = canBounty(b);
    if (!chk.ok) return chk;
    const t = bountyTactic(tacticId);
    s.bounty.running = true;
    s.bounty.bountyId = id;
    s.bounty.tactic = t.id;
    s.bounty.endAt = Date.now() + dur(b.duration) * 1000;
    Store.addLog('派出勇者讨伐「' + b.name + '」（' + t.name + '）。');
    Store.save();
    return { ok: true, bounty: b, tactic: t };
  }
  function returnBounty() {
    const s = S();
    if (!s.bounty.running) return null;
    const b = bountyById(s.bounty.bountyId);
    const t = bountyTactic(s.bounty.tactic);
    const value = bountyValue(t.id);
    const grade = gradeOf(value, b.threshold);
    const penalty = (s.bounty.violation || 0) >= 3 ? 0.8 : 1;
    const gold = Math.floor(b.reward.gold * t.gold * penalty);
    let rep = Math.floor(b.reward.rep * t.rep * penalty) + (t.bonusRep || 0);
    if (s.clan.id) {
      const lv = clanLevel(s.clan.contribution || 0);
      rep = Math.floor(rep * (1 + (lv.bountyRep || 0)));
      s.clan.contribution += ({ S: 30, A: 20, B: 10, C: 5 })[grade];
    }
    const healthLost = consumeHealth(t.health[0], t.health[1]);
    s.hero.gold += gold;
    s.hero.rep += rep;
    s.bounty.bestScore = Math.max(s.bounty.bestScore || 0, value);
    s.bounty.history.unshift({ t: Date.now(), name: b.name, value: value, grade: grade, tactic: t.id, healthLost: healthLost });
    s.bounty.running = false;
    s.bounty.bountyId = null;
    const up = addExp(20);
    Store.addLog('讨伐「' + b.name + '」（' + t.name + '）完成，评级 ' + grade + '，讨伐值 ' + value);
    Store.save();
    checkAchievements();
    return { bounty: b, value: value, grade: grade, gold: gold, rep: rep, healthLost: healthLost, tactic: t, leveled: up, doneQuest: checkQuest() };
  }
  function bountyDuration(b) {
    return b ? dur(b.duration) : 0;
  }
  function remainingBounty() {
    const b = S().bounty;
    return b.running ? Math.max(0, b.endAt - Date.now()) : 0;
  }
  function addViolation(reason) {
    const s = S();
    s.bounty.violation = (s.bounty.violation || 0) + 1;
    Store.addLog('违规点 +1（' + reason + '），当前 ' + s.bounty.violation + ' 点。');
    Store.save();
    return s.bounty.violation;
  }

  global.Game = {
    register, STAGES, stateInfo, isSameDay, expNeeded, addExp,
    recoverHealth, consumeHealth, healthInfo,
    activeQuest, questById, firstAvailable, bestEquip, questProgress,
    acceptQuest, ensureActiveQuest, checkQuest, addMaterialFrom,
    placeById, placeUnlocked, expeditionCost, expeditionDuration, canExpedition,
    startExpedition, rollExpedition, returnExpedition, remainingExpedition,
    forgeScore, scoreQuality, canForge, finishForge,
    newCardDeck, flipPair, clearCards,
    sectMet, joinSect, createClan, quitClan, clanLevel, clanBuffs, contribute, orderScore,
    achievementCurrent, achievementProgress, checkAchievements,
    pendingExpeditionEvent, resolveExpeditionEvent, expMode, bountyTactic,
    bountyById, bountyValue, gradeOf, canBounty, startBounty, returnBounty,
    bountyDuration, remainingBounty, addViolation, QUALITY_RANK, QUALITY_COEF, GRADE_RANK
  };
})(window);
