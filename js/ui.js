/**
 * ui.js — 渲染与导航（V1.1）
 * 一个 renderAll 统管全页；视图按 8 项导航切换。
 */
(function (global) {
  'use strict';

  const CFG = global.CFG, Store = global.Store, Game = global.Game;
  let locked = false, currentView = 'profile';
  let expMode = 'steady';
  let toastTimer = null, newsTimer = null, tickTimer = null;

  const $ = (id) => document.getElementById(id);

  function setLocked(v) {
    locked = v;
    $('nav').style.pointerEvents = v ? 'none' : '';
    $('boards').style.pointerEvents = v ? 'none' : '';
  }
  function isLocked() { return locked; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function fmt(n) { return Number(n || 0).toLocaleString('zh-CN'); }
  function timeStr(ts) {
    const d = new Date(ts);
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  }
  function mmss(ms) {
    const s = Math.max(0, Math.floor(ms / 1000));
    return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  }
  function secondsLabel(sec) {
    return Math.max(1, Math.round(sec)) + '秒';
  }
  function countdownLabel(ms) {
    const s = Math.max(0, Math.ceil(ms / 1000));
    if (s < 60) return s + '秒';
    return Math.floor(s / 60) + '分' + String(s % 60).padStart(2, '0') + '秒';
  }
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), 2800);
  }

  // ---------- 顶栏 / 侧栏 / 右侧 ----------
  function renderTop() {
    const s = Store.get(), h = s.hero;
    $('top-gold').textContent = fmt(h.gold);
    $('top-rep').textContent = fmt(h.rep);
    $('top-title').textContent = h.title || '见习勇者';
    $('nav-exp-dot').classList.toggle('hidden', !s.expedition.running);
    $('nav-bounty-dot').classList.toggle('hidden', !s.bounty.running);
    $('nav-quest-dot').classList.toggle('hidden', !(Game.activeQuest() || Game.firstAvailable()));
  }

  function renderHealth() {
    const info = Game.recoverHealth();
    $('health-bar').style.width = info.health + '%';
    $('health-text').textContent = info.low ? '需要休息' : (info.health >= 90 ? '状态良好' : '略显疲惫');
    $('health-face').textContent = info.low ? '😰' : (info.health >= 90 ? '🙂' : '😐');
    $('hero-level').textContent = 'Lv.' + info.level;
    $('hero-exp').textContent = 'EXP ' + info.exp + '/' + info.need;
    $('exp-bar').style.width = Math.min(100, info.exp / info.need * 100) + '%';
    $('health-warn').classList.toggle('hidden', !info.low);
  }

  function portraitSVG(job) {
    const c = job.color;
    return '<svg viewBox="0 0 120 180" xmlns="http://www.w3.org/2000/svg">' +
      '<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + c + '" stop-opacity=".35"/><stop offset="1" stop-color="' + c + '" stop-opacity=".05"/></linearGradient></defs>' +
      '<ellipse cx="60" cy="172" rx="40" ry="7" fill="rgba(0,0,0,.35)"/>' +
      '<rect x="10" y="8" width="100" height="160" rx="10" fill="url(#bg)" stroke="' + c + '" stroke-opacity=".5"/>' +
      '<path d="M35 150 Q35 95 60 92 Q85 95 85 150 Z" fill="' + c + '" opacity=".85"/>' +
      '<path d="M60 92 L60 150" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>' +
      '<circle cx="60" cy="66" r="20" fill="#f0d3ae"/>' +
      '<path d="M40 62 Q60 30 80 62 Q78 44 60 42 Q42 44 40 62Z" fill="' + c + '"/>' +
      '<circle cx="53" cy="66" r="2" fill="#333"/><circle cx="67" cy="66" r="2" fill="#333"/>' +
      '<path d="M55 74 Q60 78 65 74" stroke="#b07a55" stroke-width="1.5" fill="none"/>' +
      '<text x="60" y="132" text-anchor="middle" font-size="30">' + job.icon + '</text>' +
      '</svg>';
  }

  function renderRight() {
    const s = Store.get(), h = s.hero;
    const job = CFG.JOBS[h.job] || { name: h.job || '—', color: '#888', icon: '❔' };
    $('pc-job').textContent = job.name;
    $('pc-name').textContent = h.name || '—';
    $('pc-gender').textContent = h.gender || '—';
    const st = Game.stateInfo();
    $('pc-status').textContent = st.name;
    $('pc-status').style.borderColor = st.color;
    $('pc-status').style.color = st.color;
    $('pc-state-tip').textContent = st.tip;
    const sect = CFG.SECTS.find(x => x.id === s.sect.id);
    $('pc-sect').textContent = sect ? sect.name : (s.clan.name || '无家族');
    $('portrait').innerHTML = portraitSVG(job);
    $('sys-log').innerHTML = (s.logs || []).slice(0, 12).map(l =>
      '<div class="log-item"><span class="lt">' + timeStr(l.t) + '</span><br>' + esc(l.text) + '</div>'
    ).join('') || '<div class="log-item">暂无消息</div>';
  }

  // ---------- 榜单 2×2 ----------
  function renderBoards() {
    const s = Store.get();
    const order = CFG.SECTS.map(x => ({ name: x.name, icon: x.icon, value: x.id === s.sect.id ? Game.orderScore() + 100 : 900 - CFG.SECTS.indexOf(x) * 110 }))
      .sort((a, b) => b.value - a.value);
    const power = [{ name: s.hero.name + '（你）', value: '讨伐 ' + (s.bounty.bestScore || 0), icon: '⭐', me: true }]
      .concat(CFG.LEADERBOARDS.bounty.map((x, i) => ({ name: x.name, value: '讨伐 ' + (860 - i * 130), icon: ['🥇', '🥈', '🥉'][i] })))
      .sort((a, b) => parseInt((b.value + '').replace(/\D/g, '')) - parseInt((a.value + '').replace(/\D/g, '')));
    const wanted = (s.bounty.violation >= 3)
      ? [{ name: s.hero.name + '（你）', value: '违规 ' + s.bounty.violation + ' 点', icon: '⚠️', me: true }].concat(CFG.LEADERBOARDS.wanted)
      : CFG.LEADERBOARDS.wanted;

    function rows(list) {
      return list.map(r => '<div class="board-row' + (r.me ? ' me' : '') + '"><span class="bi">' + (r.icon || '·') + '</span><span class="bn">' + esc(r.name) + '</span><span class="bv">' + esc(r.value) + '</span></div>').join('');
    }
    $('boards').innerHTML = [
      boardCard('🏛️ 秩序榜', rows(order)),
      boardCard('📊 高手榜', rows(power)),
      boardCard('📜 悬赏榜', rows(CFG.LEADERBOARDS.bounty)),
      boardCard('⚠️ 通缉令', rows(wanted))
    ].join('');
  }
  function boardCard(title, body) { return '<div class="board"><div class="board-title">' + title + '</div>' + body + '</div>'; }

  // ---------- 视图分发 ----------
  function renderView() {
    const v = $('view');
    switch (currentView) {
      case 'profile': v.innerHTML = viewProfile(); break;
      case 'quests': v.innerHTML = viewQuests(); break;
      case 'warehouse': v.innerHTML = viewWarehouse(); break;
      case 'forge': v.innerHTML = viewForge(); break;
      case 'expedition': v.innerHTML = viewExpedition(); break;
      case 'bounty': v.innerHTML = viewBounty(); break;
      case 'journals': v.innerHTML = viewJournals(); break;
      case 'sect': v.innerHTML = viewSect(); break;
    }
    bindViewActions();
    if (currentView === 'expedition' || currentView === 'bounty') startTick();
    else stopTick();
  }

  function head(ico, title, sub) {
    return '<div class="view-head"><div class="view-title"><span class="vt-ico">' + ico + '</span>' + title + '</div><div class="view-sub">' + sub + '</div></div>';
  }
  function cell(k, v, cls, raw) {
    return '<div class="info-cell"><div class="k">' + k + '</div><div class="v ' + (cls || '') + '">' + (raw ? v : esc(v)) + '</div></div>';
  }

  function viewProfile() {
    const s = Store.get(), h = s.hero;
    const job = CFG.JOBS[h.job] || { name: h.job };
    const sect = CFG.SECTS.find(x => x.id === s.sect.id);
    const st = Game.stateInfo();
    const q = Game.activeQuest();
    const p = q ? Game.questProgress(q) : null;
    const achHTML = CFG.ACHIEVEMENTS.map(a => {
      const ap = Game.achievementProgress(a);
      const got = s.achievements.unlocked.includes(a.id);
      return '<div class="ach' + (got ? ' got' : '') + '" title="' + esc(a.desc) + '">' +
        '<span class="ach-icon">' + a.icon + '</span><div class="ach-body">' +
        '<div class="ach-name">' + esc(a.name) + (got ? ' ✓' : '') + '</div>' +
        '<div class="ach-desc">' + esc(a.desc) + '</div>' +
        '<div class="ach-bar"><div class="fill" style="width:' + Math.round(ap.cur / ap.target * 100) + '%"></div></div>' +
        '</div></div>';
    }).join('');
    return head('📋', '勇者档案', '注册状态：已认证勇者 · ' + (sect ? sect.name : (s.clan.name || '无家族'))) +
      '<div class="profile-hero">' +
        '<div class="info-panel"><div class="ip-title">基础信息</div><div class="info-grid">' +
          cell('勇者 ID', h.name) + cell('职业', job.name) +
          cell('性别', h.gender) + cell('当前状态', '<span class="dot" style="background:' + st.color + '"></span>' + st.name, '', true) +
          cell('基础资金', fmt(h.gold) + ' G', 'gold') + cell('声望', fmt(h.rep)) +
        '</div></div>' +
        '<div class="progress-panel"><div class="ip-title">当前委托与主线进度</div>' +
          (q ? '<div class="quest-mini"><div class="qm-title">第' + q.chapter + '章 · ' + esc(q.title) + '</div>' +
               '<div class="qm-desc">' + esc(q.intro) + '</div>' +
               '<div class="qm-bar"><div class="fill" style="width:' + (p.cur / p.target * 100) + '%"></div></div>' +
               '<div class="qm-num">' + p.cur + ' / ' + p.target + '</div></div>'
             : '<div style="color:var(--text-soft);font-size:13px">暂无进行中的主线委托，可前往委托任务页查看。</div>') +
        '</div>' +
      '</div>' +
      '<div class="info-panel" style="margin-bottom:18px"><div class="ip-title">管理局徽章 · ' + s.achievements.unlocked.length + ' / ' + CFG.ACHIEVEMENTS.length + '（解锁即发奖励）</div>' +
        '<div class="ach-grid">' + achHTML + '</div></div>' +
      '<div class="info-panel"><div class="ip-title">远征记录</div>' +
        ((s.expedition.history || []).length ? s.expedition.history.slice(0, 5).map(r =>
          '<div class="log-item">[' + timeStr(r.at) + '] ' + esc(Game.placeById(r.placeId).name) + ' · +' + r.gold + 'G · 声望+' + r.rep + (r.journal ? ' · 手记《' + esc(r.journal) + '》' : '') + '</div>'
        ).join('') : '<div style="color:var(--text-soft);font-size:13px">尚无远征记录。</div>') +
      '</div>';
  }

  function viewQuests() {
    const s = Store.get();
    const list = CFG.QUESTS.map(q => {
      const done = s.quest.done.includes(q.id);
      const active = s.quest.activeId === q.id;
      const avail = firstAvailableId() === q.id;
      const p = Game.questProgress(q);
      let status = '<span class="pill locked">未开启</span>';
      let desc = q.intro;
      if (done) status = '<span class="pill done">已完成</span>';
      else if (active) status = '<span class="pill active">进行中</span>';
      else if (avail) status = '<span class="pill active">可接取</span>';
      if (active) desc += '<div class="qm-bar" style="margin-top:8px"><div class="fill" style="width:' + (p.cur / p.target * 100) + '%"></div></div><div class="qm-num">' + p.cur + ' / ' + p.target + '</div>';
      return '<div class="row-card"><div class="rc-icon">📜</div><div class="rc-body">' +
        '<div class="rc-title">第' + q.chapter + '章 · ' + esc(q.title) + ' ' + status + '</div>' +
        '<div class="rc-desc">' + desc + '</div>' +
        '<div class="rc-meta">奖励：金币 ' + (q.rewards.gold || 0) + ' · 声望 ' + (q.rewards.rep || 0) + (q.rewards.title ? ' · ' + q.rewards.title : '') + '</div>' +
        '</div><div class="rc-action">' + ((!done && !active && avail) ? '<button class="btn btn-primary btn-sm" data-act="accept" data-id="' + q.id + '">接取委托</button>' : '') + '</div></div>';
    }).join('');
    return head('📜', '委托任务', '六章主线依次咬合远征、锻造、讨伐、家族') + '<div class="list">' + list + '</div>';
  }
  function firstAvailableId() { const q = Game.firstAvailable(); return q ? q.id : null; }

  function viewWarehouse() {
    const s = Store.get();
    const mats = Object.keys(CFG.MATERIALS).map(id => {
      const m = CFG.MATERIALS[id], n = Store.mat(id);
      return '<div class="mat' + (n === 0 ? ' zero' : '') + '"><div class="mat-icon">' + m.icon + '</div><div class="mat-name">' + m.name + '</div><div class="mat-count"><b>' + n + '</b> 件</div></div>';
    }).join('');
    const eq = s.bag.equips.length ? '<div class="list">' + s.bag.equips.map(e => {
      const r = CFG.RECIPES.find(x => x.id === e.recipe);
      return '<div class="row-card"><div class="rc-icon">' + (r ? r.icon : '⚔️') + '</div><div class="rc-body">' +
        '<div class="rc-title">' + esc(r ? r.name : e.recipe) + ' <span class="equip-border ' + e.quality + '">' + e.quality + '</span></div>' +
        '<div class="rc-meta">' + timeStr(e.madeAt) + ' 锻造</div></div></div>';
    }).join('') + '</div>' : '<div style="color:var(--text-soft);font-size:13px">暂无装备，去锻造工坊打造一件吧。</div>';
    const locked = s.expedition.running || s.bounty.running;
    return head('🎒', '物资仓库', (locked ? '⚠ 远征/讨伐中，仓库锁定 · ' : '') + '材料不可丢弃，装备可查看不可售卖') +
      '<div class="ip-title" style="margin-bottom:10px">材料栏（数量为 0 仍保留条目）</div><div class="mat-grid">' + mats + '</div>' +
      '<div class="ip-title" style="margin:22px 0 10px">装备栏</div>' + eq;
  }

  function viewForge() {
    const s = Store.get();
    const locked = s.expedition.running || s.bounty.running;
    const recipes = CFG.RECIPES.map(r => {
      const costs = Object.keys(r.cost).map(m => {
        const lack = Store.mat(m) < r.cost[m];
        return '<span class="cost-item' + (lack ? ' lack' : '') + '">' + CFG.MATERIALS[m].icon + ' ' + CFG.MATERIALS[m].name + ' ' + Store.mat(m) + '/' + r.cost[m] + '</span>';
      }).join('');
      const can = !locked && Object.keys(r.cost).every(m => Store.mat(m) >= r.cost[m]);
      return '<div class="recipe"><div class="recipe-top"><span class="recipe-icon">' + r.icon + '</span><div><div class="recipe-name">' + r.name + '</div><div class="rc-desc">' + r.note + '</div></div></div>' +
        '<div class="cost-list">' + costs + '</div>' +
        '<button class="btn btn-primary btn-sm" data-act="forge" data-id="' + r.id + '"' + (can ? '' : ' disabled') + '>⚒️ 开始打铁</button></div>';
    }).join('');
    return head('⚒️', '锻造工坊', '三次指针判定决定品质 · 完美 +40% / 精良 +20% 讨伐值') +
      (locked ? '<div class="exp-running" style="margin-bottom:16px">远征或讨伐进行中，工坊已锁定。</div>' : '') +
      '<div class="forge-grid">' + recipes + '</div>';
  }

  function viewExpedition() {
    const s = Store.get();
    let running = '';
    if (s.expedition.running) {
      const p = Game.placeById(s.expedition.placeId);
      const mode = Game.expMode(s.expedition.mode);
      const evDone = s.expedition.eventDone ? '事件已处理' : '途中或有突发事件，留意对话';
      running = '<div class="exp-running"><div style="font-size:13px;color:#2f6ea3">' + p.icon + ' 勇者正在 ' + p.name + ' 远征中… · ' + mode.icon + ' ' + mode.name + '</div>' +
        '<div class="countdown" id="countdown">--秒</div>' +
        '<div style="font-size:12px;color:#2f6ea3">' + evDone + ' · 归来先转命运之盘 · 刷新照常计时</div></div>';
    }
    const modeBar = '<div class="mode-panel"><div class="ip-title">派遣路线 · 不同取舍影响时长 / 补给 / 收益</div><div class="mode-row">' +
      Object.values(CFG.EXPEDITION_MODES).map(m =>
        '<button class="mode-btn' + (expMode === m.id ? ' active' : '') + '" data-act="exp-mode" data-id="' + m.id + '">' +
        '<span class="mo-ico">' + m.icon + '</span><b>' + m.name + '</b><small>' + m.hint + '</small></button>'
      ).join('') + '</div></div>';
    const cards = CFG.EXPEDITIONS.map(p => {
      const unlocked = Game.placeUnlocked(p);
      const lockText = unlocked ? '' : '需完成《' + CFG.QUESTS.find(q => q.id === p.unlockQuest).title + '》';
      return '<div class="exp-card' + (unlocked ? '' : ' locked') + '"><div class="ec-ico">' + p.icon + '</div><div class="ec-name">' + p.name + '</div>' +
        '<div class="ec-desc">' + p.desc + '</div>' +
        '<div class="exp-meta"><span>时长 <b>' + secondsLabel(Game.expeditionDuration(p, expMode)) + '</b></span><span>补给 <b>' + Game.expeditionCost(p, expMode) + ' G</b></span><span>手记 <b>' + Math.round(p.journalChance * 100) + '%</b></span></div>' +
        '<div class="ec-desc" style="min-height:auto;margin-bottom:10px">' + (lockText || '产出：' + p.mainMats.map(m => CFG.MATERIALS[m].name).join('、')) + '</div>' +
        '<button class="btn btn-primary btn-sm" data-act="exp" data-id="' + p.id + '"' + ((!unlocked || s.expedition.running || s.bounty.running) ? ' disabled' : '') + '>' + (unlocked ? '派出勇者' : '未解锁') + '</button></div>';
    }).join('');
    return head('🧭', '远征派遣', '选路线 → 选地点 → 途中抉择 → 转盘归来') + running + modeBar + '<div class="exp-grid">' + cards + '</div>' +
      ((s.expedition.history || []).length ? '<div class="ip-title" style="margin:22px 0 10px">最近远征</div><div class="list">' + s.expedition.history.slice(0, 4).map(r => {
        const m = Game.expMode(r.mode);
        return '<div class="row-card"><div class="rc-icon">' + Game.placeById(r.placeId).icon + '</div><div class="rc-body"><div class="rc-title">' + esc(Game.placeById(r.placeId).name) + ' <span class="pill normal">' + m.icon + ' ' + m.name + '</span></div><div class="rc-desc">' + timeStr(r.at) + ' 归来 · +' + r.gold + 'G · 声望+' + r.rep + (r.journal ? ' · 《' + esc(r.journal) + '》' : '') + '</div></div></div>';
      }).join('') + '</div>' : '');
  }

  function viewBounty() {
    const s = Store.get();
    let running = '';
    if (s.bounty.running) {
      const b = Game.bountyById(s.bounty.bountyId);
      const t = Game.bountyTactic(s.bounty.tactic);
      running = '<div class="exp-running"><div style="font-size:13px;color:#2f6ea3">🏹 勇者正在讨伐「' + b.name + '」… · ' + t.icon + ' ' + t.name + '</div>' +
        '<div class="countdown" id="countdown">--秒</div>' +
        '<div style="font-size:12px;color:#2f6ea3">' + t.hint + ' · 纯数值结算，不出现战斗画面</div></div>';
    }
    const cards = CFG.BOUNTIES.map(b => {
      const chk = Game.canBounty(b);
      return '<div class="bounty-card"><div class="bi">' + b.icon + '</div><div class="bn">' + b.name + '</div>' +
        '<div class="bm">Lv.' + b.level + ' · ' + secondsLabel(Game.bountyDuration(b)) + ' · 门槛 ' + b.threshold + '</div>' +
        '<div class="rc-meta">基础奖励：' + b.reward.gold + 'G · 声望 ' + b.reward.rep + '</div>' +
        '<button class="btn btn-primary btn-sm" style="margin-top:12px" data-act="bounty" data-id="' + b.id + '"' + (chk.ok ? '' : ' disabled') + '>' + (chk.ok ? '派出讨伐' : (chk.msg || '未解锁')) + '</button></div>';
    }).join('');
    const hist = (s.bounty.history || []).length ? '<div class="ip-title" style="margin:22px 0 10px">讨伐记录（高手榜取历史最高）</div><div class="list">' + s.bounty.history.slice(0, 5).map(h =>
      '<div class="row-card"><div class="rc-icon">🏹</div><div class="rc-body"><div class="rc-title">' + esc(h.name) + ' <span class="pill ' + h.grade + '">' + h.grade + '</span> <span class="pill normal">' + Game.bountyTactic(h.tactic).name + '</span></div><div class="rc-desc">' + timeStr(h.t) + ' · 讨伐值 ' + h.value + ' · 健康 -' + (h.healthLost || 0) + '</div></div></div>'
    ).join('') + '</div>' : '';
    const violation = (s.bounty.violation || 0) >= 3 ? '<div class="hc-warn" style="margin-top:14px;background:#fff;padding:10px;border-radius:8px">⚠ 违规点 ' + s.bounty.violation + '：已上通缉令，委托与讨伐奖励 -20%</div>' : '';
    return head('🏹', '讨伐悬赏', '出击前可选战术 · 历史最高讨伐值 ' + (s.bounty.bestScore || 0) + ' · 违规点 ' + (s.bounty.violation || 0)) + running +
      '<div class="bounty-grid">' + cards + '</div>' + violation + hist;
  }

  function viewJournals() {
    const s = Store.get();
    const cards = CFG.JOURNALS.map(j => {
      const got = s.journal.unlocked.includes(j.id);
      return '<div class="journal' + (got ? '' : ' locked') + '"><div class="j-title"><span>' + (got ? '📖 ' + esc(j.title) : '🔒 未解锁') + '</span>' +
        (got ? '<span class="pill ' + (j.rarity === 'rare' ? 'rare' : 'normal') + '">' + (j.rarity === 'rare' ? '稀有' : '普通') + '</span>' : '') +
        '</div><div class="j-body">' + (got ? esc(j.text) : '出处：' + (CFG.EXPEDITIONS.find(p => p.id === j.place) || {}).name + ' · 远征归来随机解锁') + '</div></div>';
    }).join('');
    const deckHTML = renderCardDeck();
    return head('📖', '手记图鉴', '已收录 ' + s.journal.unlocked.length + ' / ' + CFG.JOURNALS.length + ' 篇') +
      '<div class="journal-grid">' + cards + '</div>' + deckHTML;
  }

  function renderCardDeck() {
    const s = Store.get();
    const ready = s.journal.cardPlayable;
    const monsters = CFG.CARD_MONSTERS.map(m =>
      '<span class="monster-chip' + (s.journal.monsters.includes(m.id) ? ' got' : '') + '">' + m.glyph + ' ' + m.name + (s.journal.monsters.includes(m.id) ? ' ✓' : '') + '</span>'
    ).join('');
    return '<div class="card-section"><div class="view-title" style="font-size:16px">🃏 翻牌配对 <span class="view-sub">6 张 3 对 · 单局 12 次 · 全清额外解锁手记</span></div>' +
      '<div style="font-size:12px;color:var(--text-soft);margin-top:6px">' + (ready ? '可玩：本次远征归来赠送一局' : '暂无可玩次数，远征归来后可玩一局') + ' · 已全清 ' + s.journal.cardsCleared + ' 局</div>' +
      '<div class="card-deck" id="card-deck">' + (ready ? '<button class="btn btn-primary" data-act="cards-start">开始翻牌</button>' : '') + '</div>' +
      '<div class="monster-list">' + monsters + '</div></div>';
  }

  function viewSect() {
    const s = Store.get();
    const sects = CFG.SECTS.map(x => {
      const joined = s.sect.id === x.id;
      const met = Game.sectMet(x.req);
      return '<div class="sect' + (joined ? ' joined' : '') + (met ? '' : ' locked') + '"><div class="sect-icon">' + x.icon + '</div>' +
        '<div class="sect-name">' + x.name + (joined ? ' <span class="pill done">已加入</span>' : '') + '</div>' +
        '<div class="sect-desc">侧重：' + x.focus + '</div><div class="sect-bonus">✦ ' + x.bonus + '</div>' +
        '<div class="rc-meta">门槛：' + x.reqText + (met ? ' ✓' : '（未达成）') + '</div>' +
        (joined ? '' : '<button class="btn btn-outline btn-sm" style="margin-top:12px" data-act="sect" data-id="' + x.id + '"' + (met ? '' : ' disabled') + '>加入家族</button>') +
        '</div>';
    }).join('');

    let clan;
    if (s.clan.id) {
      const lv = Game.clanLevel(s.clan.contribution || 0);
      clan = '<div class="clan-box"><div class="view-title" style="font-size:17px">🏰 ' + esc(s.clan.name) + ' <span class="pill active">Lv.' + lv.level + '</span></div>' +
        '<div class="rc-desc" style="margin-top:10px">族长：' + esc(s.clan.leader) + ' · 成员 ' + s.clan.members + '/' + lv.cap + ' · 累计贡献 ' + s.clan.contribution + '</div>' +
        '<div class="rc-desc">' + esc(s.clan.desc || '（暂无简介）') + '</div>' +
        '<div class="sect-bonus" style="margin-top:10px">✦ 家族福利：金币 +' + Math.round(lv.gold * 100) + '% · 讨伐声望 +' + Math.round(lv.bountyRep * 100) + '% · 手记概率 +' + Math.round((lv.journal || 0) * 100) + '%</div>' +
        '<div class="clan-form">' + Object.keys(CFG.MATERIALS).map(m => '<button class="btn btn-outline btn-sm" data-act="donate" data-id="' + m + '">捐 ' + CFG.MATERIALS[m].name + '</button>').join('') + '</div>' +
        '<button class="btn btn-ghost btn-sm" style="margin-top:12px;color:#cf5b4c;border-color:#cf5b4c" data-act="clan-quit">退出家族</button></div>';
    } else {
      clan = '<div class="clan-box"><div class="view-title" style="font-size:17px">🏰 体制外家族（自主创建）</div>' +
        '<div class="rc-desc" style="margin-top:10px">创建条件：声望 ≥ 800 且金币 ≥ 800 G · 消耗 800 G · 名称 2–8 字符 · 不用于管理局、专员、秩序等敏感词</div>' +
        '<div class="clan-form"><input class="field-input" id="clan-name" maxlength="8" placeholder="家族名称"><input class="field-input" id="clan-desc" maxlength="80" placeholder="家族简介（可选）">' +
        '<button class="btn btn-primary" data-act="clan-create">创建家族</button></div></div>';
    }
    return head('🏛️', '秩序与家族', '体制内阵营计入秩序榜 · 体制外家族独立增益 · 两者可叠加') +
      '<div class="ip-title" style="margin-bottom:10px">体制内 · 秩序阵营（贡献值 ' + Store.weeklySubmit() + ' + 远征 ' + ((s.expedition.history || []).length) + ' 次 → 秩序活跃度 ' + Game.orderScore() + '）</div>' +
      '<div class="sect-grid">' + sects + '</div>' + clan;
  }

  // ---------- 事件绑定 ----------
  function bindViewActions() {
    $('view').querySelectorAll('[data-act]').forEach(btn => {
      btn.onclick = function () {
        if (isLocked()) return;
        const act = btn.dataset.act, id = btn.dataset.id;
        if (act === 'exp-mode') { expMode = id; renderView(); return; }
        if (act === 'accept') global.Main.onAcceptQuest(id);
        else if (act === 'forge') global.Main.onForge(id);
        else if (act === 'exp') global.Main.onExpedition(id, expMode);
        else if (act === 'bounty') global.Main.onBounty(id);
        else if (act === 'sect') global.Main.onJoinSect(id);
        else if (act === 'clan-create') global.Main.onCreateClan();
        else if (act === 'clan-quit') global.Main.onQuitClan();
        else if (act === 'donate') global.Main.onDonate(id);
        else if (act === 'cards-start') global.Main.onStartCards();
      };
    });
  }

  function bindNav(onNav) {
    $('nav').querySelectorAll('.nav-item').forEach(b => {
      b.onclick = function () {
        if (isLocked()) return;
        currentView = b.dataset.view;
        $('nav').querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));
        b.classList.add('active');
        renderView();
        if (onNav) onNav(currentView);
      };
    });
  }
  function navigate(view) {
    const btn = $('nav').querySelector('[data-view="' + view + '"]');
    if (btn) btn.click();
  }

  // ---------- 计时 ----------
  function startTick() {
    stopTick();
    function tick() {
      const el = $('countdown');
      if (!el) { stopTick(); return; }
      const s = Store.get();
      const ms = s.expedition.running ? Game.remainingExpedition() : (s.bounty.running ? Game.remainingBounty() : 0);
      if (ms <= 0) { stopTick(); if (!isLocked()) global.Main.onTaskReturn(); return; }
      el.textContent = countdownLabel(ms);
    }
    tick();
    tickTimer = setInterval(tick, 500);
  }
  function stopTick() { if (tickTimer) { clearInterval(tickTimer); tickTimer = null; } }

  function startNews() {
    let i = 0;
    $('news-text').textContent = CFG.NEWS[0];
    clearInterval(newsTimer);
    newsTimer = setInterval(() => {
      i = (i + 1) % CFG.NEWS.length;
      $('news-text').textContent = CFG.NEWS[i];
    }, 8000); // V1.1：每 8 秒切换
  }

  function renderAll() {
    renderTop(); renderHealth(); renderRight(); renderView(); renderBoards();
  }

  global.UI = {
    setLocked, isLocked, toast, esc, fmt, mmss, renderTop, renderHealth, renderRight,
    renderView, renderBoards, renderAll, bindNav, navigate, startNews,
    renderCardDeck, viewJournals, currentView: () => currentView,
    getExpeditionMode: () => expMode
  };
})(window);
