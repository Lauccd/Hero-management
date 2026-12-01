// V1.1 核心规则模拟测试（无浏览器环境）
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const store = {};
const localStorage = {
  getItem: k => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: k => { delete store[k]; }
};
const sandbox = { window: {}, console, localStorage, setInterval: () => 0, clearInterval: () => {}, setTimeout: () => 0, Date, Math, JSON };
sandbox.window.window = sandbox.window;
vm.createContext(sandbox);
['cfg.js', 'store.js', 'game.js'].forEach(f => {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), sandbox, { filename: f });
});
const { CFG, Store, Game } = sandbox.window;
let pass = 0;
function assert(cond, msg) { if (!cond) throw new Error('FAIL: ' + msg); pass++; console.log('  ok - ' + msg); }
function section(t) { console.log('\n' + t); }

// 加速时间，避免真实等待
CFG.TIME_SCALE = 0.0001;

section('[1] 注册与初始存档（2.5 / 6.3）');
Game.register({ name: '测试勇者', gender: '女', job: 'knight' });
let s = Store.get();
assert(s.hero.gold === 800 && s.hero.level === 1 && s.hero.health === 100 && s.hero.exp === 0, '初始数值 800G/Lv1/100HP/0EXP');
assert(s.hero.rep === 0 && s.hero.state === '待命' && s.bag.equips.length === 0, '初始声望/状态/装备栏正确');
assert(Object.keys(s.bag.mats).length === 6 && Object.values(s.bag.mats).every(v => v === 0), '材料表 6 项均为 0');
assert(s.sect.id === null && s.journal.unlocked.length === 0 && s.bounty.violation === 0, '家族/图鉴/违规点初始为空');
assert(Store.hasSave(), '存档写入 localStorage');

section('[2] 状态判定（2.6）');
assert(Game.stateInfo().name === '待命', '注册当日默认待命');
const today = new Date(); today.setDate(today.getDate() - 3);
s.hero.registeredAt = today.getTime();
assert(Game.stateInfo().name === '懒散', 'N=0 → 懒散');
Store.addWeeklySubmit(); assert(Game.stateInfo().name === '空闲', 'N=1 → 空闲');
Store.addWeeklySubmit(); assert(Game.stateInfo().name === '空闲', 'N=2 → 空闲');
Store.addWeeklySubmit(); assert(Game.stateInfo().name === '待命', 'N=3 → 待命');
Store.addWeeklySubmit(); assert(Game.stateInfo().name === '待命', 'N=4 → 待命');
Store.addWeeklySubmit(); assert(Game.stateInfo().name === '忙碌', 'N=5 → 忙碌');

section('[3] 第一章：近郊林地远征（3.3 / 3.5）');
let q = Game.ensureActiveQuest();
assert(q.id === 'q1' && q.title === '入册之誓', '自动接取第一章');
assert(!Game.placeUnlocked(Game.placeById('mine')), '旧矿洞未解锁');
let r = Game.startExpedition('forest');
assert(r.ok && s.expedition.running, '派出近郊林地成功');
assert(s.hero.gold === 800 - Game.expeditionCost(Game.placeById('forest')), '补给扣除正确');
assert(!Game.canExpedition(Game.placeById('forest')).ok, '远征中禁止再次出征');
s.expedition.endAt = Date.now() - 1;
// 固定转盘结果为材料，保证可重复
s.expedition.loot = { slot: 'material', mats: { wood: 3 }, gold: 0, rep: 8, journalId: null, bonus: 0 };
const ret = Game.returnExpedition();
assert(!s.expedition.running && ret.place.id === 'forest', '归来后状态复位');
assert(Store.mat('wood') === 3 && (s.quest.materialFrom || {})['wood_forest'] === 3, '材料入仓并记录来源');
assert(s.hero.health <= 90, '归来扣除 10~20 健康');
assert(ret.doneQuest && ret.doneQuest.id === 'q1', '第一章自动完成');
const achFirst = CFG.ACHIEVEMENTS.find(a => a.id === 'a_first');
assert(s.hero.gold === 800 - 50 + Game.questById('q1').rewards.gold + achFirst.reward.gold, '第一章奖励与首远征成就各发一次');

section('[4] 第二章：打铁品质判定（3.4.4）');
assert(Game.forgeScore(50) === 1, '完美区 45–55 得 1 分');
assert(Game.forgeScore(40) === 0.5 && Game.forgeScore(60) === 0.5, '良好区得 0.5 分');
assert(Game.forgeScore(10) === 0, '脱靶得 0 分');
assert(Game.scoreQuality(3) === '完美' && Game.scoreQuality(1.5) === '精良' && Game.scoreQuality(1) === '普通', '品质阈值正确');
q = Game.ensureActiveQuest(); assert(q.id === 'q2' && q.title === '铁与火', '推进到第二章');
Store.addMat('iron', 3); Store.addMat('wood', 3);
let f = Game.finishForge('r_ironsword', 3);
assert(f.ok && f.quality === '完美', '打出完美铁剑');
assert(f.doneQuest && f.doneQuest.id === 'q2', '精良以上品质通过第二章');
assert(Game.bestEquip('r_ironsword').quality === '完美', '品质写入装备栏，展示取最高品质一件');

section('[5] 第三章：旧矿洞带回铁矿石（3.5.1）');
q = Game.ensureActiveQuest(); assert(q.id === 'q3' && q.title === '深井回响', '推进到第三章');
assert(Game.placeUnlocked(Game.placeById('mine')), '完成第一章后旧矿洞解锁');
for (let i = 0; i < 3; i++) {
  Game.startExpedition('mine');
  s.expedition.endAt = Date.now() - 1;
  s.expedition.loot = { slot: 'material', mats: { iron: 2 }, gold: 0, rep: 15, journalId: null, bonus: 0 };
  Game.returnExpedition();
}
assert((s.quest.materialFrom || {})['iron_mine'] >= 5, '累计铁矿石来自旧矿洞 ≥5');
assert(s.quest.done.includes('q3'), '第三章完成');

section('[6] 第四章：峡谷手记（3.5 / 3.6）');
q = Game.ensureActiveQuest(); assert(q.id === 'q4' && q.title === '雾中手记', '推进到第四章');
assert(Game.placeUnlocked(Game.placeById('canyon')), '完成第三章后峡谷解锁');
s.hero.gold = 5000; s.hero.health = 100; // 恢复健康以继续远征
assert(Game.startExpedition('canyon').ok, '派出迷雾峡谷成功');
s.expedition.endAt = Date.now() - 1;
s.expedition.loot = { slot: 'journal', mats: {}, gold: 0, rep: 30, journalId: 'j5', bonus: 0 };
const r4 = Game.returnExpedition();
assert(r4.newJournal && s.journal.unlocked.includes('j5'), '峡谷手记入图鉴');
assert(s.quest.done.includes('q4') && Store.mat('shard') === 1, '第四章完成并获得魔晶');

section('[7] 翻牌配对（3.6.2）');
const deck = Game.newCardDeck();
assert(deck.length === 6 && new Set(deck).size === 3, '6 张牌 3 对魔物');
s.journal.cardPlayable = true;
const goldBefore = s.hero.gold;
let pairA = -1, pairB = -1, diffA = -1, diffB = -1;
for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
  if (deck[i] === deck[j] && pairA < 0) { pairA = i; pairB = j; }
  if (deck[i] !== deck[j] && diffA < 0) { diffA = i; diffB = j; }
}
assert(Game.flipPair(deck, pairA, pairB).ok, '同种魔物配对成功');
assert(s.hero.gold === goldBefore + 30, '配对奖励 30 G');
assert(!Game.flipPair(deck, diffA, diffB).ok, '不同魔物不匹配');
const cl = Game.clearCards();
assert(s.journal.cardsCleared === 1 && !s.journal.cardPlayable, '全清后本局次数消耗');
assert(cl.extra && s.journal.unlocked.includes(cl.extra.id), '全清额外解锁手记');

section('[8] 讨伐悬赏（3.8）');
q = Game.ensureActiveQuest(); assert(q.id === 'q5' && q.title === '悬赏之名', '推进到第五章');
s.hero.level = 7; s.hero.health = 100;
const vb = Game.bountyValue();
assert(vb > 0, '讨伐值可计算：' + vb);
assert(Game.gradeOf(300, 200) === 'S' && Game.gradeOf(200, 200) === 'A' && Game.gradeOf(140, 200) === 'B' && Game.gradeOf(100, 200) === 'C', '评级阈值正确');
let br = Game.startBounty('b_wolf');
assert(br.ok && s.bounty.running, '派出讨伐成功');
s.bounty.endAt = Date.now() - 1;
// 固定高分确保 B 以上
s.hero.level = 20;
const rb = Game.returnBounty();
assert(rb && rb.grade !== 'C', '讨伐评级 B 以上：' + rb.grade);
assert(s.bounty.bestScore === rb.value && s.bounty.history[0].grade === rb.grade, '高手榜记录最高讨伐值');
assert(s.quest.done.includes('q5'), '第五章完成');

section('[9] 家族与秩序（3.7）');
q = Game.ensureActiveQuest(); assert(q.id === 'q6' && q.title === '星辉之约', '推进到第六章');
s.hero.rep = 5; // 显式置低，排除前面任务累积声望的干扰
assert(!Game.sectMet(CFG.SECTS[0].req), '声望不足时门槛未达成');
s.hero.rep = 100;
assert(Game.joinSect('s_dawn').ok, '声望达标后加入晨曦骑士团');
assert(s.sect.id === 's_dawn', '阵营写入存档');
s.hero.gold = 5000; s.hero.rep = 900;
const cr = Game.createClan('自由之翼', '一个测试家族');
assert(cr.ok && s.clan.name === '自由之翼' && s.hero.gold === 4200, '创建家族扣 800 G');
assert(!Game.createClan('管理局-workshop').ok, '敏感词名称创建失败');
assert(Game.contribute('iron').ok && s.clan.contribution > 0, '捐献材料获得贡献');
assert(Game.clanLevel(4000).level === 4 && Game.clanLevel(0).level === 1, '家族等级上限 Lv4');
assert(Game.orderScore() >= 0, '秩序活跃度可计算：' + Game.orderScore());

section('[10] 第六章与终章（3.3.2）');
s.hero.gold = 8000;
Store.addMat('shard', 2); Store.addMat('moonstone', 1);
const f2 = Game.finishForge('r_star', 3);
assert(f2.ok, '锻造星辉护符');
assert(s.quest.done.includes('q6') && s.hero.title === '星辉勇者', '第六章完成，获得终章称号');
assert(!Game.firstAvailable(), '六章主线全部完成');

section('[11] 违规点与通缉令（3.8.4）');
const v1 = Game.addViolation('放弃已接委托');
const v2 = Game.addViolation('远征中途取消');
const v3 = Game.addViolation('悬赏结算违约');
assert(v3 === 3 && s.bounty.violation === 3, '违规点累计 3 点');

section('[11b] 通缉惩罚（3.8.4 回归）');
s.achievements.unlocked = CFG.ACHIEVEMENTS.map(a => a.id);
s.hero.level = 7; s.hero.health = 100; s.hero.gold = 5000; s.hero.rep = 0;
const goldBeforePenalty = s.hero.gold;
const repBeforePenalty = s.hero.rep;
const bw = Game.bountyById('b_wolf');
const tb = Game.bountyTactic('balanced');
assert(Game.startBounty('b_wolf', 'balanced').ok, '通缉状态下仍可派出讨伐');
s.bounty.endAt = Date.now() - 1;
const rbPenalty = Game.returnBounty();
assert(rbPenalty && rbPenalty.grade !== 'C', '通缉状态下讨伐可正常结算');
assert(s.hero.gold - goldBeforePenalty === Math.floor(bw.reward.gold * tb.gold * 0.8), '通缉状态讨伐金币按 -20% 结算');
assert(s.hero.rep - repBeforePenalty === Math.floor(bw.reward.rep * tb.rep * 0.8) + (tb.bonusRep || 0), '通缉状态讨伐声望按 -20% 结算');

section('[12] 存档持久化（6.3）');
Store.save();
assert(localStorage.getItem(Store.SAVE_KEY) != null, '存档已写入');
Store.load();
s = Store.get();
assert(Store.get().hero.name === '测试勇者' && Store.get().quest.done.length === 6, '重新载入数据一致');

section('[13] 可玩性增强：路线 / 途中事件 / 战术 / 成就');
const forest = Game.placeById('forest');
s.hero.gold = 5000; s.hero.health = 100;
const oldScale = CFG.TIME_SCALE;
CFG.TIME_SCALE = 1 / 60; // 临时恢复秒级，验证不同路线的时长差异
assert(Game.expeditionDuration(forest, 'swift') < Game.expeditionDuration(forest, 'steady'), '疾行路线耗时更短');
CFG.TIME_SCALE = oldScale;
assert(Game.expeditionCost(forest, 'greedy') > Game.expeditionCost(forest, 'steady'), '满载路线补给更高');
const rExp = Game.startExpedition('forest', 'greedy');
assert(rExp.ok && s.expedition.mode === 'greedy' && s.expedition.eventId, '路线与途中事件写入存档');
// 把开始时间前移，使当前时间落在进度 40%~100% 之间
s.expedition.startAt = Date.now() * 2 - s.expedition.endAt;
const ev = Game.pendingExpeditionEvent();
assert(ev && ev.choices.length === 3, '途中事件在进度中段触发且有三选一');
const evR = Game.resolveExpeditionEvent(ev.choices[0].value);
assert(evR.ok && s.expedition.eventDone && s.expedition.eventBonus, '途中事件结算并写入收益加成');
assert(!Game.resolveExpeditionEvent(ev.choices[0].value).ok, '途中事件不可重复结算');
s.expedition.endAt = Date.now() - 1;
s.expedition.loot = { slot: 'material', mats: { wood: 3 }, gold: 0, rep: 8, journalId: null, bonus: 0, healthLost: 0 };
const ret2 = Game.returnExpedition();
assert(ret2.mode.id === 'greedy' && s.expedition.mode === null, '归来后路线与事件状态复位');
assert(Game.startBounty('b_wolf', 'assault').ok && s.bounty.tactic === 'assault', '讨伐战术写入存档');
s.bounty.endAt = Date.now() - 1; s.hero.health = 100; s.hero.level = 20;
const rb2 = Game.returnBounty();
assert(rb2.tactic.id === 'assault' && rb2.healthLost >= 18, '强攻战术消耗更多健康');
s.achievements.unlocked = [];
const unlocked = Game.checkAchievements();
assert(unlocked.length > 0 && s.achievements.unlocked.length === unlocked.length, '成就可补发且数量一致');
assert(Game.checkAchievements().length === 0, '成就不会重复发放');

console.log('\n=== V1.1 全部 ' + pass + ' 项规则测试通过 ===');
console.log('最终状态:', JSON.stringify({
  level: Store.get().hero.level, gold: Store.get().hero.gold, rep: Store.get().hero.rep,
  health: Store.get().hero.health, quests: Store.get().quest.done.length,
  journals: Store.get().journal.unlocked.length, equips: Store.get().bag.equips.length,
  sect: Store.get().sect.id, clan: Store.get().clan.name, violation: Store.get().bounty.violation
}, null, 2));
