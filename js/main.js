/**
 * main.js — 启动与流程编排（V1.1）
 * boot 入口 / 反转结局 / 3 秒任务轮询 / 归来先存档后对话 / 转盘 / 打铁 / 翻牌
 */
(function (global) {
  'use strict';

  const CFG = global.CFG, Store = global.Store, Game = global.Game,
        Dialogue = global.Dialogue, UI = global.UI;
  const $ = (id) => document.getElementById(id);
  let pollTimer = null, shownEventStartAt = 0;

  // ================= 启动 =================
  function boot() {
    Store.load();
    if (Store.hasSave()) enterTerminal(true);
    else runRegistration();
  }

  // ================= 开局注册 =================
  function runRegistration() {
    $('boot-screen').classList.remove('hidden');
    const content = $('boot-content');
    content.innerHTML = '<div class="story-box"><div id="story-lines"></div><div class="story-choices" id="story-choices"></div></div>';
    const lines = CFG.DIALOGUE.opening;
    const box = $('story-lines');
    let i = 0;
    function nextLine() {
      if (i < lines.length) {
        const div = document.createElement('div');
        div.className = 'story-line';
        div.innerHTML = '<span class="who">管理局专员</span>' + UI.esc(lines[i++]);
        box.appendChild(div);
        if (i < lines.length) setTimeout(nextLine, 700);
        else setTimeout(showChoices, 700);
      }
    }
    setTimeout(nextLine, 200);

    function showChoices() {
      const ch = $('story-choices');
      ch.innerHTML =
        '<button class="choice-btn" id="opt-yes"><span class="k">1</span>我愿意</button>' +
        '<button class="choice-btn" id="opt-no"><span class="k">2</span>我不要</button>';
      $('opt-yes').onclick = function () {
        ch.innerHTML = '';
        const div = document.createElement('div');
        div.className = 'story-line';
        div.innerHTML = '<span class="who">管理局专员</span>' + UI.esc(CFG.DIALOGUE.accept);
        box.appendChild(div);
        setTimeout(showIntake, 800);
      };
      $('opt-no').onclick = function () { declineBranch(ch, box); };
    }
  }

  function declineBranch(ch, box) {
    ch.innerHTML = '';
    const line = document.createElement('div');
    line.className = 'story-line';
    line.innerHTML = '<span class="who">管理局专员</span>' + UI.esc(CFG.DIALOGUE.decline);
    box.appendChild(line);

    if (CFG.TWIST_ENDING) {
      // 8.2 备选：欧亨利反转，0.9 秒后追加台词，只播一次
      setTimeout(function () {
        if (Store.get().flags.twistSeen) {
          showRestart(ch);
          return;
        }
        const twist = document.createElement('div');
        twist.className = 'story-line twist';
        twist.innerHTML = '<span class="who">管理局专员</span>' + UI.esc(CFG.DIALOGUE.twist);
        box.appendChild(twist);
        Store.get().flags.twistSeen = true;
        Store.save();
        showRestart(ch, true);
      }, 900);
    } else {
      // 原版：停留开场对话，不生成任何数据
      setTimeout(function () { showRestart(ch); }, 800);
    }
  }

  function showRestart(ch, twist) {
    const again = document.createElement('button');
    again.className = 'choice-btn';
    again.style.marginTop = '18px';
    again.innerHTML = '<span class="k">' + (twist ? '⏎' : '↺') + '</span>' + (twist ? '您已逃离' : '重新选择');
    if (twist) {
      again.onclick = function () {
        Store.reset();
        $('boot-content').innerHTML = '';
        setTimeout(runRegistration, 100);
      };
    } else {
      again.onclick = runRegistration;
    }
    ch.appendChild(again);
  }

  // ---------------- 备案面板 ----------------
  function showIntake() {
    const content = $('boot-content');
    content.innerHTML =
      '<form class="intake" id="intake-form">' +
        '<h2>勇者备案信息面板</h2>' +
        '<div class="sub">请填写以下三项必填信息，完成登记建档。</div>' +
        '<div class="form-group"><label>勇者 ID <span class="req">*</span></label>' +
          '<input class="field-input" id="f-name" maxlength="16" placeholder="自定义昵称" autocomplete="off"></div>' +
        '<div class="form-group"><label>性别 <span class="req">*</span></label>' +
          '<div class="radio-row" id="f-gender">' +
            '<button type="button" class="radio-pill" data-v="男">男</button>' +
            '<button type="button" class="radio-pill" data-v="女">女</button>' +
            '<button type="button" class="radio-pill" data-v="无">无</button>' +
          '</div></div>' +
        '<div class="form-group"><label>职业 <span class="req">*</span></label>' +
          '<div class="job-grid" id="f-job">' +
            Object.values(CFG.JOBS).map(j => '<div class="job-card" data-job="' + j.id + '"><span class="ji">' + j.icon + '</span><span class="jn">' + j.name + '</span></div>').join('') +
          '</div></div>' +
        '<div class="form-error" id="f-error"></div>' +
        '<button type="submit" class="btn btn-primary" style="width:100%;padding:13px">确认备案</button>' +
      '</form>';
    let gender = null, job = null, submitted = false;

    $('f-gender').querySelectorAll('.radio-pill').forEach(b => b.onclick = function () {
      $('f-gender').querySelectorAll('.radio-pill').forEach(x => x.classList.remove('checked'));
      b.classList.add('checked'); gender = b.dataset.v;
    });
    $('f-job').querySelectorAll('.job-card').forEach(b => b.onclick = function () {
      $('f-job').querySelectorAll('.job-card').forEach(x => x.classList.remove('checked'));
      b.classList.add('checked'); job = b.dataset.job;
    });
    $('intake-form').onsubmit = function (e) {
      e.preventDefault();
      if (submitted) return; // 重复点击只按首次处理
      const name = $('f-name').value.trim();
      const err = $('f-error');
      if (!name) { err.textContent = '请填写勇者 ID。'; return; }
      if (!gender) { err.textContent = '请选择性别。'; return; }
      if (!job) { err.textContent = '请选择职业。'; return; }
      err.textContent = ''; submitted = true;
      Game.register({ name, gender, job });
      showRegistered();
    };
  }

  function showRegistered() {
    const content = $('boot-content');
    content.innerHTML = '<div class="story-box"><div class="story-line" id="reg-line"></div></div>';
    const line = $('reg-line');
    const txt = '<span class="who">管理局专员</span>' + UI.esc(CFG.DIALOGUE.registered);
    let i = 0;
    const timer = setInterval(function () {
      line.innerHTML = txt.slice(0, ++i);
      if (i >= txt.length) {
        clearInterval(timer);
        setTimeout(function () {
          $('boot-screen').classList.add('hidden');
          enterTerminal(false);
        }, 1200);
      }
    }, 22);
  }

  // ================= 进入终端 =================
  function enterTerminal(resuming) {
    $('boot-screen').classList.add('hidden');
    $('app').classList.remove('hidden');
    UI.bindNav(function () {});
    const newAch = Game.checkAchievements(); // 兼容旧存档：补发已达成成就
    UI.renderAll();
    UI.startNews();
    $('btn-reset').onclick = function () {
      if (UI.isLocked()) return;
      if (confirm('确定要重置存档吗？所有进度将被清空，此操作不可撤销。')) {
        Store.reset(); location.reload();
      }
    };
    checkPendingReturn();
    startPolling();
    if (!resuming) {
      setTimeout(function () {
        UI.toast('欢迎加入冒险者协会，愿您承沐太阳的光辉！');
        pushQuestDialogue();
      }, 600);
    } else {
      setTimeout(pushQuestDialogue, 400);
    }
    if (newAch.length) {
      setTimeout(function () { UI.toast('解锁成就：' + newAch.map(a => a.icon + a.name).join('、')); }, 1500);
    }
  }

  function startPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = setInterval(function () { // 快速轮询：途中事件 / 归来 / 主线条件
      if (UI.isLocked()) return;
      checkPendingEvent();
      if (UI.isLocked()) return;
      const s = Store.get();
      const expired = (s.expedition.running && Date.now() >= s.expedition.endAt) ||
                      (s.bounty.running && Date.now() >= s.bounty.endAt);
      if (expired) { onTaskReturn(); return; }
      const done = Game.checkQuest();
      if (done) {
        UI.renderAll();
        showQuestComplete(done);
      }
    }, 500);
  }

  /** 远征途中事件：进度约 40% 时弹出三选一对话 */
  function checkPendingEvent() {
    const s = Store.get();
    const ev = Game.pendingExpeditionEvent();
    if (!ev || !s.expedition.running) return;
    if (shownEventStartAt === s.expedition.startAt) return;
    shownEventStartAt = s.expedition.startAt;
    Dialogue.show({
      speaker: '远征通讯',
      lines: [ev.icon + ' ' + ev.title, ev.text],
      choices: ev.choices.map(c => ({ label: c.label, value: c.value })),
      onChoice: function (v) {
        const r = Game.resolveExpeditionEvent(v);
        UI.renderAll();
        if (!r.ok) { UI.toast(r.msg); return; }
        Dialogue.show({
          speaker: '远征通讯',
          lines: [r.result],
          onEnd: function () {
            UI.toast('远征日志已更新 · 收益将在归来时结算');
            setTimeout(function () {
              const now = Store.get();
              if ((now.expedition.running && Date.now() >= now.expedition.endAt)) onTaskReturn();
            }, 300);
          }
        });
      }
    });
  }

  function checkPendingReturn() {
    const s = Store.get();
    if (s.expedition.running && Date.now() >= s.expedition.endAt) setTimeout(onTaskReturn, 300);
    else if (s.bounty.running && Date.now() >= s.bounty.endAt) setTimeout(onTaskReturn, 300);
  }

  // ================= 归来 =================
  function onTaskReturn() {
    const s = Store.get();
    if (s.expedition.running && Date.now() >= s.expedition.endAt) returnExpeditionFlow();
    else if (s.bounty.running && Date.now() >= s.bounty.endAt) returnBountyFlow();
  }

  function returnExpeditionFlow() {
    const r = Game.returnExpedition();
    if (!r) return;
    UI.renderAll();
    showWheel(r);
  }

  function showWheel(r) {
    const modal = $('wheel-modal');
    modal.classList.remove('hidden');
    UI.setLocked(true);
    const slots = [
      { name: '材料', icon: '⛏️', color: '#d8ebf8' }, { name: '材料', icon: '🌿', color: '#e8f0f8' },
      { name: '材料', icon: '🪵', color: '#d8ebf8' }, { name: '金币', icon: '🪙', color: '#e8f0f8' },
      { name: '手记', icon: '📖', color: '#d8ebf8' }, { name: '声望', icon: '🎖️', color: '#e8f0f8' }
    ];
    $('wheel-inner').innerHTML = slots.map((s, i) =>
      '<div class="wheel-slot" style="transform:rotate(' + (i * 60 + 30) + 'deg) translateY(-88px) rotate(' + (-(i * 60 + 30)) + 'deg)">' + s.icon + '<br>' + s.name + '</div>'
    ).join('');
    $('wheel-inner').style.transition = 'none';
    $('wheel-inner').style.transform = 'rotate(0deg)';
    $('wheel-result').textContent = '转盘正在停下……';
    $('wheel-ok').disabled = true;
    const order = { material: 0, gold: 3, journal: 4, rep: 5 };
    const target = 360 * 5 + (360 - (order[r.loot.slot] * 60 + 30)) % 360;
    setTimeout(function () {
      $('wheel-inner').style.transition = 'transform 1.4s cubic-bezier(.12,.7,.12,1)';
      $('wheel-inner').style.transform = 'rotate(' + target + 'deg)';
    }, 80);
    setTimeout(function () {
      const parts = [];
      if (r.loot.rep) parts.push('🎖️ 声望 +' + r.loot.rep);
      Object.keys(r.loot.mats).forEach(m => parts.push(CFG.MATERIALS[m].icon + ' ' + CFG.MATERIALS[m].name + ' ×' + r.loot.mats[m]));
      if (r.loot.gold) parts.push('🪙 ' + r.loot.gold + ' G');
      if (r.newJournal) parts.push('📖 手记《' + r.newJournal.title + '》');
      parts.push('❤️ 健康 -' + r.loot.healthLost);
      $('wheel-result').innerHTML = '命运之盘停在「' + (slots[order[r.loot.slot]].name) + '」<br>' + parts.join(' · ');
      $('wheel-ok').disabled = false;
    }, 1550);
    $('wheel-ok').onclick = function () {
      modal.classList.add('hidden');
      UI.setLocked(false);
      UI.renderAll();
      const lines = [CFG.DIALOGUE.expeditionReturn, '本次收获：' + partsText(r) + '。'];
      if (r.leveled) lines.push('并且，你的等级提升了！');
      Dialogue.show({ lines, onEnd: function () {
        if (r.doneQuest) showQuestComplete(r.doneQuest); else pushQuestDialogue();
      }});
    };
  }
  function partsText(r) {
    const parts = [];
    Object.keys(r.loot.mats).forEach(m => parts.push(CFG.MATERIALS[m].name + ' ×' + r.loot.mats[m]));
    if (r.loot.gold) parts.push(r.loot.gold + ' G');
    if (r.loot.rep) parts.push('声望 +' + r.loot.rep);
    if (r.newJournal) parts.push('手记《' + r.newJournal.title + '》');
    return parts.join('、') || '一份未知的经历';
  }

  function returnBountyFlow() {
    const r = Game.returnBounty();
    if (!r) return;
    UI.renderAll();
    Dialogue.show({
      lines: [CFG.DIALOGUE.bountyReturn, '战术「' + r.tactic.name + '」：讨伐值 ' + r.value + '，评级 ' + r.grade + '，收获 ' + r.gold + ' G、声望 +' + r.rep + '，健康 -' + r.healthLost + '。'],
      onEnd: function () { if (r.doneQuest) showQuestComplete(r.doneQuest); else pushQuestDialogue(); }
    });
  }

  // ================= 主线推送 =================
  function pushQuestDialogue() {
    if (UI.isLocked()) return;
    const q = Game.ensureActiveQuest();
    if (!q) return;
    UI.renderAll();
    Dialogue.show({
      lines: ['【主线委托 · 第' + q.chapter + '章】' + q.title + '。' + q.intro],
      choices: [{ label: '接受委托', value: 'yes' }, { label: '稍后再说', value: 'no' }],
      onChoice: function (v) {
        if (v === 'yes') { Game.acceptQuest(q.id); UI.renderAll(); UI.toast('已接取主线：' + q.title); }
      }
    });
  }
  function showQuestComplete(q) {
    Dialogue.show({
      lines: [q.complete],
      onEnd: function () { Store.save(); UI.renderAll(); setTimeout(pushQuestDialogue, 300); }
    });
  }

  // ================= 交互 =================
  function onAcceptQuest(id) {
    Game.acceptQuest(id); UI.renderAll();
    UI.toast('已接取主线：' + Game.questById(id).title);
  }

  function onForge(id) {
    const recipe = CFG.RECIPES.find(r => r.id === id);
    const chk = Game.canForge(recipe);
    if (!chk.ok) { UI.toast(chk.msg); return; }
    openForge(recipe);
  }

  function openForge(recipe) {
    const modal = $('forge-modal');
    modal.classList.remove('hidden');
    UI.setLocked(true);
    $('forge-recipe').textContent = '目标：' + recipe.name + ' · 完美区 45–55，良好区 30–45 / 55–70';
    let round = 0, score = 0, pos = 0, dir = 1, raf = null;
    $('forge-round').textContent = '1'; $('forge-score').textContent = '0';
    const needle = $('forge-needle');
    function loop() {
      pos += 60 * dir * 0.016; // 60 单位/秒
      if (pos >= 100) { pos = 100; dir = -1; }
      if (pos <= 0) { pos = 0; dir = 1; }
      needle.style.left = pos + '%';
      raf = requestAnimationFrame(loop);
    }
    raf = requestAnimationFrame(loop);
    function close() {
      cancelAnimationFrame(raf);
      modal.classList.add('hidden');
      UI.setLocked(false);
    }
    $('forge-hit').onclick = function () {
      const s = Game.forgeScore(pos);
      score += s; round++;
      $('forge-score').textContent = score;
      $('forge-round').textContent = Math.min(round + 1, 3);
      $('forge-hit').textContent = '敲 击（' + s + ' 分）';
      if (round >= 3) {
        cancelAnimationFrame(raf);
        const r = Game.finishForge(recipe.id, score);
        close();
        UI.renderAll();
        if (!r.ok) { UI.toast(r.msg); return; }
        Dialogue.show({
          lines: [CFG.DIALOGUE.forgeDone.replace('{quality}', r.quality)],
          onEnd: function () { if (r.doneQuest) showQuestComplete(r.doneQuest); else UI.toast('成品已存入装备栏。'); }
        });
      }
    };
  }

  function onExpedition(id, modeId) {
    const p = Game.placeById(id);
    const mode = Game.expMode(modeId || UI.getExpeditionMode());
    const chk = Game.canExpedition(p, mode.id);
    if (!chk.ok) { UI.toast(CFG.DIALOGUE[chk.msg] || chk.msg); return; }
    const text = CFG.DIALOGUE.expeditionConfirm.replace('{target}', p.name).replace('{supply}', Game.expeditionCost(p, mode.id));
    Dialogue.show({
      lines: [text, '派遣路线：' + mode.icon + ' ' + mode.name + ' · ' + mode.hint + '。途中可能收到突发事件，请留意通讯。'],
      choices: [{ label: '确认派出', value: 'yes' }, { label: '再想想', value: 'no' }],
      onChoice: function (v) {
        if (v !== 'yes') return;
        const r = Game.startExpedition(id, mode.id);
        if (!r.ok) { UI.toast('无法出征：' + (CFG.DIALOGUE[r.msg] || r.msg)); return; }
        shownEventStartAt = 0;
        UI.renderAll();
        Dialogue.show({ lines: [CFG.DIALOGUE.expeditionStart], onEnd: function () { UI.navigate('expedition'); } });
      }
    });
  }

  function onBounty(id) {
    const b = Game.bountyById(id);
    const chk = Game.canBounty(b);
    if (!chk.ok) { UI.toast(chk.msg); return; }
    const choices = Object.values(CFG.BOUNTY_TACTICS).map(t => ({ label: t.icon + ' ' + t.name + ' · ' + t.hint, value: t.id }));
    choices.push({ label: '取消', value: 'no' });
    Dialogue.show({
      lines: [CFG.DIALOGUE.bountyConfirm.replace('{target}', b.name), '选择战术：强攻收益高但耗血，稳守安全但收益低，奇袭波动大。'],
      choices: choices,
      onChoice: function (v) {
        if (v === 'no') return;
        const t = Game.bountyTactic(v);
        const r = Game.startBounty(id, t.id);
        if (!r.ok) { UI.toast('无法派出：' + r.msg); return; }
        UI.renderAll();
        Dialogue.show({ lines: ['讨伐队伍已出发（' + t.icon + ' ' + t.name + '），结果将在倒计时结束后一次性结算。'], onEnd: function () { UI.navigate('bounty'); } });
      }
    });
  }

  function onJoinSect(id) {
    const r = Game.joinSect(id);
    if (!r.ok) { UI.toast(r.msg); return; }
    UI.renderAll();
    UI.toast('已加入秩序阵营：' + r.sect.name);
    if (r.doneQuest) showQuestComplete(r.doneQuest);
  }

  function onCreateClan() {
    const r = Game.createClan($('clan-name').value, $('clan-desc').value);
    if (!r.ok) { UI.toast(r.msg); return; }
    UI.renderAll(); UI.toast('家族「' + r.clan.name + '」创建成功！');
  }
  function onQuitClan() {
    const r = Game.quitClan();
    if (!r.ok) { UI.toast(r.msg); return; }
    UI.renderAll(); UI.toast('已退出家族。');
  }
  function onDonate(m) {
    const r = Game.contribute(m);
    if (!r.ok) { UI.toast(r.msg); return; }
    UI.renderAll(); UI.toast('家族贡献 +' + r.val);
  }

  // ---------------- 翻牌 ----------------
  function onStartCards() {
    const s = Store.get();
    if (!s.journal.cardPlayable) { UI.toast('本次归来已玩过翻牌'); return; }
    const deck = Game.newCardDeck();
    let first = null, flips = 0, matched = 0;
    const box = $('card-deck');
    box.innerHTML = deck.map((id, i) =>
      '<div><div class="card" data-i="' + i + '" data-id="' + id + '">❔</div><span class="card-label">' + (i + 1) + '</span></div>'
    ).join('');
    box.querySelectorAll('.card').forEach(card => {
      card.onclick = function () {
        if (UI.isLocked() || card.classList.contains('flipped') || card.classList.contains('removed')) return;
        if (flips >= 12) { UI.toast('单局 12 次翻牌已用完'); return; }
        const i = +card.dataset.i;
        card.classList.add('flipped');
        const m = CFG.CARD_MONSTERS.find(x => x.id === card.dataset.id);
        card.textContent = m.glyph + ' ' + m.name;
        flips++;
        if (first === null) { first = { i, card }; return; }
        const r = Game.flipPair(deck, first.i, i);
        if (r.ok) {
          matched++;
          first.card.classList.add('removed'); card.classList.add('removed');
          UI.renderRight(); UI.toast('配对成功！' + r.monster.name + ' 已解锁，+30 G');
        } else {
          const a = first.card, b = card;
          setTimeout(function () {
            a.classList.remove('flipped'); b.classList.remove('flipped');
            a.textContent = '❔'; b.textContent = '❔';
          }, 600);
        }
        first = null;
        if (matched === 3) {
          const r2 = Game.clearCards();
          UI.renderAll();
          Dialogue.show({
            lines: [CFG.DIALOGUE.cardClear + (r2.extra ? ' 额外解锁《' + r2.extra.title + '》。' : '')],
            onEnd: function () { if (r2.doneQuest) showQuestComplete(r2.doneQuest); }
          });
        } else if (flips >= 12) {
          UI.toast('本局结束，未全清。');
          s.journal.cardPlayable = false; Store.save();
          setTimeout(function () { UI.renderView(); }, 800);
        }
      };
    });
  }

  global.Main = {
    boot, onAcceptQuest, onForge, onExpedition, onBounty, onTaskReturn,
    onJoinSect, onCreateClan, onQuitClan, onDonate, onStartCards, pushQuestDialogue
  };

  document.addEventListener('DOMContentLoaded', boot);
})(window);
