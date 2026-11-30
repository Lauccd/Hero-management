/**
 * cfg.js — 全部配置表（V1.1）
 * 任务、地点、文案、配方、掉落全部写在此处，改内容不改代码。
 */
(function (global) {
  'use strict';

  // Demo 演示用时间缩放：1/60 = 5/15/30 秒；1 = 按文档真实 5/15/30 分钟
  const TIME_SCALE = 1 / 60;

  // 职业（2.4：6 个，仅作展示标签，不做属性差异）
  const JOBS = {
    knight:  { id: 'knight',  name: '骑士',     icon: '🛡️', color: '#c8703a', desc: '以守护为誓，重甲与长枪的践行者。' },
    mage:    { id: 'mage',    name: '法师',     icon: '🔮', color: '#7b6cd9', desc: '研习奥术与星辉的求知者。' },
    priest:  { id: 'priest',  name: '牧师',     icon: '✨', color: '#d9b04a', desc: '承沐光辉，抚慰伤痛的信仰者。' },
    warrior: { id: 'warrior', name: '战士',     icon: '⚔️', color: '#b8523f', desc: '以力量直面险境的莽勇之人。' },
    rogue:   { id: 'rogue',   name: '盗贼',     icon: '🗡️', color: '#5a9e78', desc: '行于阴影，擅取所需的机敏之人。' },
    ranger:  { id: 'ranger',  name: '弩箭游侠', icon: '🏹', color: '#4f8f8a', desc: '与林地为伴的远程猎手。' }
  };

  // 材料（3.4.2）
  const MATERIALS = {
    iron:      { id: 'iron',      name: '铁矿石', rarity: 'common', icon: '⛏️', origin: '旧矿洞',         use: '铁剑、皮甲' },
    hide:      { id: 'hide',      name: '兽皮',   rarity: 'common', icon: '🦌', origin: '近郊林地',       use: '皮甲、披风、短弓' },
    herb:      { id: 'herb',      name: '草药',   rarity: 'common', icon: '🌿', origin: '近郊林地',       use: '旅者披风' },
    wood:      { id: 'wood',      name: '木材',   rarity: 'common', icon: '🪵', origin: '近郊林地、旧矿洞', use: '铁剑剑柄、夜行短弓' },
    shard:     { id: 'shard',     name: '魔晶',   rarity: 'rare',   icon: '💎', origin: '迷雾峡谷',       use: '星辉护符' },
    moonstone: { id: 'moonstone', name: '月辉石', rarity: 'rare',   icon: '🌙', origin: '迷雾峡谷（低概率）', use: '星辉护符' }
  };

  // 配方（3.4.3）
  const RECIPES = [
    { id: 'r_ironsword', name: '铁剑',     icon: '⚔️', cost: { iron: 3, wood: 1 },   quest: 'q2', note: '品质影响第五章讨伐值' },
    { id: 'r_leather',   name: '皮甲',     icon: '🛡️', cost: { hide: 2, wood: 1 },   quest: null, note: '基础装备' },
    { id: 'r_cloak',     name: '旅者披风', icon: '🧥', cost: { hide: 1, herb: 2 },   quest: null, note: '基础装备' },
    { id: 'r_bow',       name: '夜行短弓', icon: '🏹', cost: { wood: 3, hide: 1 },   quest: null, note: '基础装备' },
    { id: 'r_star',      name: '星辉护符', icon: '🔷', cost: { shard: 2, moonstone: 1 }, quest: 'q6', note: '终章唯一配方' }
  ];

  // 主线六章（3.3.2）
  // condition.type: expeditionPlace | forgeQuality | materialFrom | journalFromPlace | bountyGrade | forgeAndSect
  const QUESTS = [
    {
      id: 'q1', chapter: 1, title: '入册之誓', prereq: null,
      intro: '欢迎入册。局里希望你先去近郊林地走一趟——完成一次远征，就算正式上路了。',
      complete: '第一份远征报告已归档。欢迎正式成为登记在册的勇者。',
      condition: { type: 'expeditionPlace', place: 'forest', target: 1 },
      rewards: { gold: 100, rep: 10 }
    },
    {
      id: 'q2', chapter: 2, title: '铁与火', prereq: 'q1',
      intro: '铁与火是勇者的第二课。带上材料去工坊，亲手打出一把精良及以上的铁剑。',
      complete: '剑已成形。愿这柄铁剑替你劈开前路的风。',
      condition: { type: 'forgeQuality', recipe: 'r_ironsword', quality: '精良', target: 1 },
      rewards: { gold: 200, item: { recipe: 'r_ironsword', quality: '普通' } }
    },
    {
      id: 'q3', chapter: 3, title: '深井回响', prereq: 'q2',
      intro: '旧矿洞深处传来回响。带五块铁矿石回来，工坊正等着开工。',
      complete: '五块矿石成色俱佳。深井的回响，原来是丰收的回声。',
      condition: { type: 'materialFrom', material: 'iron', place: 'mine', target: 5, mode: 'cumulative' },
      rewards: { gold: 150, rep: 20 }
    },
    {
      id: 'q4', chapter: 4, title: '雾中手记', prereq: 'q3',
      intro: '迷雾峡谷藏着许多无人知晓的故事。带回任意一篇手记，让局里也读一读。',
      complete: '这篇手记已收入图鉴。雾中的故事，如今有了读者。',
      condition: { type: 'journalFromPlace', place: 'canyon', target: 1 },
      rewards: { gold: 300, item: { material: 'shard', count: 1 } }
    },
    {
      id: 'q5', chapter: 5, title: '悬赏之名', prereq: 'q4',
      intro: '是时候让人记住你的名字了。完成一次讨伐，并取得 B 级及以上评级。',
      complete: '讨伐评级已记录。你的名字，开始出现在高手榜的边缘。',
      condition: { type: 'bountyGrade', grade: 'B', target: 1 },
      rewards: { gold: 350, rep: 35 }
    },
    {
      id: 'q6', chapter: 6, title: '星辉之约', prereq: 'q5',
      intro: '最后一课：锻造星辉护符，并加入任一家族。星辉之下，你不再是孤身一人。',
      complete: '星辉护符已然闪耀，家族之名刻入档案。愿你的旅途，永远有光。',
      condition: { type: 'forgeAndSect', recipe: 'r_star', target: 1 },
      rewards: { gold: 800, title: '星辉勇者' }
    }
  ];

  // 远征地点（3.5.1 / 3.5.2）
  const EXPEDITIONS = [
    {
      id: 'forest', name: '近郊林地', icon: '🌲', unlockQuest: null,
      duration: 5 * 60, supply: 50, journalChance: 0.25, rep: 8,
      desc: '薄雾笼罩的近郊树林，最适合新人练手。',
      mainMats: ['hide', 'herb', 'wood'],   // 转盘材料 3 格
      rareMats: [], rareChance: 0
    },
    {
      id: 'mine', name: '旧矿洞', icon: '⛏️', unlockQuest: 'q1',
      duration: 15 * 60, supply: 120, journalChance: 0.35, rep: 15,
      desc: '废弃已久的矿洞，岩壁间仍闪着矿脉的微光。',
      mainMats: ['iron', 'wood', 'iron'],
      rareMats: [], rareChance: 0
    },
    {
      id: 'canyon', name: '迷雾峡谷', icon: '🌄', unlockQuest: 'q3',
      duration: 30 * 60, supply: 260, journalChance: 0.60, rep: 30,
      desc: '终年迷雾深锁的峡谷，盛传埋藏着稀有之物与古老手记。',
      mainMats: ['shard', 'shard', 'iron'],
      rareMats: ['moonstone'], rareChance: 0.25
    }
  ];

  // 手记（3.6.1，六篇）
  const JOURNALS = [
    { id: 'j1', title: '林间的低语',   rarity: 'normal', place: 'forest', text: '林间的风穿过树冠时，会带着一种极轻的低语。我停下脚步，试着分辨那些音节——它们不像任何已知的语言，却莫名让人安心。或许森林只是在用自己的方式，和每个路过的人打一声招呼。' },
    { id: 'j2', title: '会走路的蘑菇', rarity: 'normal', place: 'forest', text: '我发誓，那朵蘑菇是在移动的。它沿着树根缓慢挪动，像是赶着去赴某个约。等我揉完眼睛再看，它已经不见了，只在原地留下一个浅浅的、还带着湿气的圆印。' },
    { id: 'j3', title: '矿洞尽头的回声', rarity: 'normal', place: 'mine', text: '朝矿洞深处喊一声，回声会在许久之后才姗姗归来。我数过，足足七秒。有人说那是因为洞太深，而我更愿意相信，是有人在那头认真地听完了整句话，才慢慢答我。' },
    { id: 'j4', title: '锈铁与旧誓',   rarity: 'normal', place: 'mine', text: '岩壁中嵌着一柄锈迹斑斑的短剑，剑柄上刻着早已模糊的誓言。我没有拔它——有些承诺，留在原地比带走的更有分量。我把这段故事记下来，算替它完成了一次讲述。' },
    { id: 'j5', title: '雾中灯塔',     rarity: 'normal', place: 'canyon', text: '浓雾里出现了一盏灯，忽明忽暗，像在替谁引路。我朝它走了很久，灯却始终与我保持同样的距离。最终雾散了，灯也不见了。我忽然明白：有些光，是给还在路上的人看的。' },
    { id: 'j6', title: '月辉之下的名字', rarity: 'rare', place: 'canyon', text: '月辉落在石碑上，照出一个熟悉的名字——那是我自己的。碑文写着：「凡至此者，必先遗忘自己的名字，才能读到这里。」我读了，也记下了。所以它说的，大概并不是遗忘。' }
  ];

  // 翻牌魔物（3.6.2）
  const CARD_MONSTERS = [
    { id: 'slime',  name: '史莱姆', color: '#5bb98c', glyph: '●' },
    { id: 'bat',    name: '矿蝠',   color: '#7b6cd9', glyph: '◆' },
    { id: 'wisp',   name: '雾灵',   color: '#5b8def', glyph: '✦' }
  ];

  // 秩序阵营 / 家族（3.7.1）
  const SECTS = [
    { id: 's_dawn', name: '晨曦骑士团', icon: '🛡️', focus: '讨伐与声望', req: { type: 'rep', value: 20 },        reqText: '声望 ≥ 20',  bonus: '讨伐值 +10%',  order: true },
    { id: 's_rock', name: '磐岩商会',   icon: '⛏️', focus: '金币与材料', req: { type: 'gold', value: 1500 },      reqText: '金币 ≥ 1500', bonus: '远征补给 -10%', order: true },
    { id: 's_star', name: '星轨学会',   icon: '🔮', focus: '手记与图鉴', req: { type: 'journal', value: 3 },      reqText: '手记 ≥ 3 篇', bonus: '手记概率 +10%', order: true },
    { id: 's_gray', name: '灰羽行会',   icon: '🪶', focus: '挂机与时长', req: { type: 'expedition', value: 3 },   reqText: '远征 ≥ 3 次', bonus: '远征时长 -10%', order: true }
  ];

  // 体制外家族等级福利（3.7.2.3）
  const CLAN_LEVELS = [
    { level: 1, need: 0,    cap: 8,  gold: 0.03, bountyRep: 0,    journal: 0 },
    { level: 2, need: 600,  cap: 12, gold: 0.05, bountyRep: 0.02, journal: 0 },
    { level: 3, need: 1800, cap: 18, gold: 0.07, bountyRep: 0.04, journal: 0.01 },
    { level: 4, need: 4000, cap: 25, gold: 0.10, bountyRep: 0.06, journal: 0.02 }
  ];

  // 悬赏关卡（3.8.2）
  const BOUNTIES = [
    { id: 'b_wolf', name: '荒岭巨狼',   icon: '🐺', level: 3, duration: 5 * 60,  threshold: 120, reward: { gold: 80,  rep: 10 } },
    { id: 'b_flower', name: '腐沼食人花', icon: '🌺', level: 5, duration: 10 * 60, threshold: 200, reward: { gold: 150, rep: 20 } },
    { id: 'b_golem', name: '断桥石魔',   icon: '🗿', level: 7, duration: 15 * 60, threshold: 300, reward: { gold: 260, rep: 35 } }
  ];

  // 可玩性增强：远征路线（出发前选择，影响时长/补给/收益/健康）
  const EXPEDITION_MODES = {
    steady: { id: 'steady', name: '稳步推进', icon: '🧭', hint: '不贪不躁 · 奖励稳定', duration: 1,   cost: 1,   reward: 1,    healthLoss: 1 },
    greedy: { id: 'greedy', name: '满载而归', icon: '💰', hint: '时长+30% · 补给+20% · 奖励+60%', duration: 1.3, cost: 1.2, reward: 1.6,  healthLoss: 1.25 },
    swift:  { id: 'swift',  name: '轻装疾行', icon: '⚡', hint: '时长-40% · 补给-10% · 奖励-15%', duration: 0.6, cost: 0.9, reward: 0.85, healthLoss: 1.1 }
  };

  // 可玩性增强：远征途中事件（进度约 40% 时触发，三选一）
  const EXPEDITION_EVENTS = [
    {
      id: 'crossroad', icon: '🛤️', title: '岔路口的呼救',
      text: '林间传来一阵微弱的呼救声。循声而去或许能救人，也可能撞上埋伏；绕开则能省下时间。',
      choices: [
        { label: '循声救援', value: 'rescue', result: '你把迷路的信使带回了营地。管理局记你一功，但奔波让你受了点伤。', effect: { rewardMul: 1.25, extraRep: 3, hurt: 5 } },
        { label: '留下记号', value: 'mark',   result: '你在岔路口刻下方位，这份记录或许能写成一篇手记。', effect: { journalBoost: 0.15, extraRep: 1 } },
        { label: '绕路保平安', value: 'avoid', result: '你选择稳妥绕行，损失了一点额外收益，却也保住了体力。', effect: { rewardMul: 0.9, heal: 3 } }
      ]
    },
    {
      id: 'supply', icon: '🎒', title: '遗失的补给箱',
      text: '草丛里半埋着一只补给箱，锁扣已经锈断。箱中似乎有金币，也可能是需要上交的局里物资。',
      choices: [
        { label: '撬开取出', value: 'open',   result: '箱中的金币叮当作响，但锈蚀的边缘划伤了你的手。', effect: { extraGold: 45, hurt: 4 } },
        { label: '上交管理局', value: 'submit', result: '专员认可你的操守，声望上升，归来的报告也更有分量。', effect: { extraRep: 5, rewardMul: 1.1 } },
        { label: '就地休整', value: 'rest',   result: '你生起小火堆稍作休息，精神恢复，却耽搁了些路程。', effect: { heal: 12, endAtDelta: 1500 } }
      ]
    },
    {
      id: 'omen', icon: '🔮', title: '雾中的预兆',
      text: '前方雾气凝成一个模糊的影子，像在指引什么，也像在警告什么。你可以追上去看个究竟。',
      choices: [
        { label: '追逐异象', value: 'chase',  result: '异象消散前，你捕捉到一段模糊低语，手记灵感大增。', effect: { journalBoost: 0.25, hurt: 6 } },
        { label: '记录方位', value: 'record', result: '你把异象发生的方位写进报告，额外的细节让奖励更丰厚。', effect: { extraRep: 2, rewardMul: 1.15 } },
        { label: '加速撤离', value: 'rush',   result: '你果断离开雾区，提前踏上归途，但错过了部分收获。', effect: { endAtDelta: -1500, rewardMul: 0.9 } }
      ]
    }
  ];

  // 可玩性增强：讨伐战术（出发前选择，影响评级/奖励/健康）
  const BOUNTY_TACTICS = {
    balanced: { id: 'balanced', name: '常规推进', icon: '🛡️', hint: '价值×1.0 · 健康 -8~-14', value: 1, gold: 1, rep: 1, health: [8, 14] },
    assault:  { id: 'assault',  name: '强攻',     icon: '⚔️', hint: '价值×1.25 · 金币×1.2 · 健康 -18~-26', value: 1.25, gold: 1.2, rep: 1, health: [18, 26] },
    guard:    { id: 'guard',    name: '稳守',     icon: '🏰', hint: '价值×0.9 · 健康 -3~-7 · 声望 +3', value: 0.9, gold: 0.9, rep: 1, bonusRep: 3, health: [3, 7] },
    ambush:   { id: 'ambush',   name: '奇袭',     icon: '🌙', hint: '价值×0.7~1.6 · 健康 -10~-18', value: 'random', gold: 1, rep: 1, health: [10, 18] }
  };

  // 可玩性增强：成就徽章（自动判定并发放奖励）
  const ACHIEVEMENTS = [
    { id: 'a_first',    name: '初出茅庐',   icon: '🧭', desc: '完成第一次远征',       type: 'expeditions', value: 1, reward: { gold: 50,  rep: 5 } },
    { id: 'a_places',   name: '踏遍三地',   icon: '🗺️', desc: '三种远征地点均到达过', type: 'places',      value: 3, reward: { gold: 200, rep: 20 } },
    { id: 'a_veteran',  name: '百战勇者',   icon: '🎖️', desc: '累计完成 10 次远征',   type: 'expeditions', value: 10, reward: { gold: 400, rep: 50 } },
    { id: 'a_forge',    name: '巧夺天工',   icon: '⚒️', desc: '打造一件完美品质装备', type: 'perfect',     value: 1, reward: { gold: 150, rep: 10 } },
    { id: 'a_journal',  name: '故事收藏家', icon: '📖', desc: '收录全部 6 篇手记',     type: 'journals',    value: 6, reward: { gold: 250, rep: 30 } },
    { id: 'a_bounty',   name: '一击成名',   icon: '🏹', desc: '讨伐评级达到 S',       type: 'bountyGrade', value: 'S', reward: { gold: 300, rep: 40 } },
    { id: 'a_clan',     name: '有所归属',   icon: '🏰', desc: '加入阵营或创建家族',    type: 'clan',        value: 1, reward: { gold: 100, rep: 10 } },
    { id: 'a_main',     name: '星辉之下',   icon: '🌟', desc: '完成六章主线',         type: 'quests',      value: 6, reward: { gold: 800, rep: 100, title: '传奇勇者' } }
  ];

  // 榜单示例假数据（3.1.4）
  const LEADERBOARDS = {
    bounty: [
      { name: '雾中盗匪团', value: '128 次挑战', icon: '📜' },
      { name: '失控的傀儡', value: '86 次挑战',  icon: '📜' },
      { name: '峡谷掠影',   value: '54 次挑战',  icon: '📜' }
    ],
    wanted: [
      { name: '「红手」洛恩', reason: '放弃委托 · 违规 3 点', icon: '⚠️' },
      { name: '走私商 墨菲',  reason: '远征中途取消 · 违规 3 点', icon: '⚠️' },
      { name: '失踪的第七队', reason: '悬赏结算违约 · 违规 3 点', icon: '⚠️' }
    ]
  };

  // 热点新闻（3.1.3）
  const NEWS = [
    '管理局通报——本月远征归队率 98%，请各位勇者注意补给。',
    '旧矿洞深处再度出现不明矿脉，建议结伴前往。',
    '星轨学会公布最新观测：今夜月辉质感极佳，适合翻看手记。',
    '秩序榜刷新：晨曦骑士团稳居首位，磐岩商会紧随其后。',
    '迷雾峡谷今日雾浓度偏高，局里提醒：手记概率与风险同在。'
  ];

  // 对话文本（3.2.1）
  const DIALOGUE = {
    opening: [
      '勇敢的人开凿出自己的命运之路，每个人都是自己命运的开拓者。',
      '您是否要成为我们之中的一员？'
    ],
    decline: '当你想要奔赴前路时，冒险者协会永远欢迎您的到来。',
    twist: '真巧，拒绝登记的观测者，本身就是我们重点收录的样本。你以为逃离了备案，其实选择「拒绝」的这一刻，记录已经生效。',
    accept: '欢迎加入冒险者协会，我会为您办理登记！',
    registered: '档案已生成，发放800 启动资金，愿您承沐太阳的光辉与灿烂！',
    expeditionConfirm: '远征申请已收到。确认派出勇者前往{target}吗？将消耗补给 {supply} G。',
    expeditionStart: '补给已扣除。愿太阳的光辉照亮你的路途——远征开始！',
    expeditionReturn: '远征归来！请先转动命运之盘，看看外界为你准备了什么。',
    expeditionBusy: '你还有远征在身呢，安心等待归来吧。',
    expeditionPoor: '补给不足，暂时无法出征。先完成些委托积攒金币吧。',
    expeditionLocked: '该地点尚未开放。完成前置章节后再来吧。',
    bountyConfirm: '讨伐委托已收到。确认派出勇者挑战「{target}」吗？',
    bountyReturn: '讨伐归来。评级已经核算完毕，结果已记入档案。',
    forgeIntro: '把指针打在轨道中央的完美区。连续三次判定，决定成品品质。',
    forgeDone: '叮——三次判定完成，成品品质为「{quality}」。',
    cardWin: '翻开相同的一对，魔物条目已解锁。',
    cardClear: '全清！额外解锁一篇未曾收录的手记。'
  };

  // 反转结局开关（8.2 待确认：true=欧亨利反转版，false=停留原对话）
  const TWIST_ENDING = true;

  global.CFG = {
    TIME_SCALE, JOBS, MATERIALS, RECIPES, QUESTS, EXPEDITIONS, JOURNALS,
    CARD_MONSTERS, SECTS, CLAN_LEVELS, BOUNTIES, LEADERBOARDS, NEWS,
    DIALOGUE, TWIST_ENDING,
    EXPEDITION_MODES, EXPEDITION_EVENTS, BOUNTY_TACTICS, ACHIEVEMENTS
  };
})(window);
