#!/usr/bin/env node
/**
 * probability-stat.js —— 转盘随机分布的概率校验脚本（蒙特卡洛）
 *
 * 目的：
 *   在不修改 game.js / sim.js 的前提下，独立验证远征归来「命运之盘」的
 *   随机掉落是否接近理论上的等权重分布。适合放在 GitHub 仓库中，作为
 *   游戏测试（随机玩法校验）的演示脚本。
 *
 * 用法：
 *   node tests/probability-stat.js
 *   node tests/probability-stat.js --samples=500000 --place=forest --mode=steady --alpha=0.01
 *
 * 原理：
 *   1. 使用 Node 的 vm 模块加载 js/cfg.js、js/store.js、js/game.js。
 *   2. 直接调用真实的 Game.rollExpedition()，保证校验的是仓库里的同一份逻辑，
 *      而不是复制一份会逐渐漂移的算法。
 *   3. 大量重复抽取，统计每个奖励格子的出现次数与频率。
 *   4. 对比理论期望概率，并用卡方检验粗略判断分布是否显著偏离预期。
 *
 * 这是蒙特卡洛（Monte Carlo）统计验证：
 *   每一次抽奖独立随机，单次结果无法说明问题；采样次数越多，实测频率越接近
 *   理论概率。采样次数可通过 --samples 调整，例如 200000（默认）或 1000000。
 *
 * 说明：
 *   近郊林地（forest）的转盘 6 格为：兽皮 / 草药 / 木材 / 金币 / 手记 / 声望，
 *   每一格的理论概率都是 1/6 ≈ 16.67%。本脚本默认使用该地点。
 *
 * 作者：Lauccd
 */

'use strict';

const fs = require('fs');
const vm = require('vm');
const path = require('path');

// ---------------------------------------------------------------------------
// 1. 命令行参数解析
// ---------------------------------------------------------------------------
const DEFAULTS = {
  samples: 200000,
  place: 'forest',
  mode: 'steady',
  alpha: 0.05,
  tolerance: 0.005
};

function parseArgs(argv) {
  const opts = Object.assign({}, DEFAULTS);
  for (const arg of argv.slice(2)) {
    const m = /^--([a-zA-Z]+)=(.+)$/.exec(arg);
    if (!m) continue;
    const key = m[1];
    const value = m[2];
    if (key === 'samples') {
      const n = Number(value);
      if (!Number.isFinite(n) || n <= 0) {
        throw new Error('--samples 必须是大于 0 的数字，例如 --samples=200000');
      }
      opts.samples = Math.floor(n);
    } else if (key === 'place') {
      opts.place = value;
    } else if (key === 'mode') {
      opts.mode = value;
    } else if (key === 'alpha') {
      const a = Number(value);
      if (![0.10, 0.05, 0.01].includes(a)) {
        throw new Error('--alpha 仅支持 0.10、0.05 或 0.01');
      }
      opts.alpha = a;
    } else if (key === 'tolerance') {
      const t = Number(value);
      if (!Number.isFinite(t) || t < 0) {
        throw new Error('--tolerance 必须是大于等于 0 的数字');
      }
      opts.tolerance = t;
    }
  }
  return opts;
}

// ---------------------------------------------------------------------------
// 2. 加载真实的游戏脚本（与 tests/sim.js 采用相同的沙箱方式）
// ---------------------------------------------------------------------------
function loadGame() {
  const memoryStore = {};
  const fakeLocalStorage = {
    getItem: (k) => (k in memoryStore ? memoryStore[k] : null),
    setItem: (k, v) => { memoryStore[k] = String(v); },
    removeItem: (k) => { delete memoryStore[k]; }
  };

  const sandbox = {
    window: {},
    console,
    localStorage: fakeLocalStorage,
    setInterval: () => 0,
    clearInterval: () => {},
    setTimeout: () => 0,
    Date,
    Math,
    JSON
  };
  sandbox.window.window = sandbox.window;
  vm.createContext(sandbox);

  ['cfg.js', 'store.js', 'game.js'].forEach((file) => {
    const code = fs.readFileSync(path.join(__dirname, '..', 'js', file), 'utf8');
    vm.runInContext(code, sandbox, { filename: file });
  });

  return sandbox.window;
}

// ---------------------------------------------------------------------------
// 3. 统计工具
// ---------------------------------------------------------------------------
const CHI2_CRITICAL = {
  0.10: {
    1: 2.706, 2: 4.605, 3: 6.251, 4: 7.779, 5: 9.236, 6: 10.645,
    7: 12.017, 8: 13.362, 9: 14.684, 10: 15.987, 11: 17.275, 12: 18.549
  },
  0.05: {
    1: 3.841, 2: 5.991, 3: 7.815, 4: 9.488, 5: 11.070, 6: 12.592,
    7: 14.067, 8: 15.507, 9: 16.919, 10: 18.307, 11: 19.675, 12: 21.026
  },
  0.01: {
    1: 6.635, 2: 9.210, 3: 11.345, 4: 13.277, 5: 15.086, 6: 16.812,
    7: 18.475, 8: 20.090, 9: 21.666, 10: 23.209, 11: 24.725, 12: 26.217
  }
};

function chi2Critical(df, alpha) {
  const row = CHI2_CRITICAL[alpha] || CHI2_CRITICAL[0.05];
  return row[df] || row[12];
}

function fmtPct(x) {
  return (x * 100).toFixed(2) + '%';
}

function fmtNum(n) {
  return String(n);
}

// ---------------------------------------------------------------------------
// 4. 主流程
// ---------------------------------------------------------------------------
function main() {
  const opts = parseArgs(process.argv);
  const { CFG, Store, Game } = loadGame();

  // 初始化一个干净的存档状态，避免本机旧存档或加成影响基础概率。
  const state = Store.get();
  state.hero = state.hero || {};
  state.sect.id = null;
  state.clan.id = null;
  state.journal.unlocked = [];
  state.expedition.eventBonus = null;
  state.expedition.mode = opts.mode;

  const place = Game.placeById(opts.place);
  if (!place) {
    throw new Error('未找到远征地点：' + opts.place + '。可用值：' +
      CFG.EXPEDITIONS.map((p) => p.id).join(' / '));
  }
  const mode = Game.expMode(opts.mode);

  // 统计器：大类计数、材料明细计数、手记槽内实际掉率。
  const slotCounts = { material: 0, gold: 0, journal: 0, rep: 0 };
  const matCounts = {};
  let journalSlotCount = 0;
  let journalHitCount = 0;

  for (let i = 0; i < opts.samples; i++) {
    const out = Game.rollExpedition(place, mode.id);
    slotCounts[out.slot] += 1;

    if (out.slot === 'material') {
      Object.keys(out.mats || {}).forEach((id) => {
        matCounts[id] = (matCounts[id] || 0) + 1;
      });
    }

    if (out.slot === 'journal') {
      journalSlotCount += 1;
      if (out.journalId) journalHitCount += 1;
    }
  }

  // 构造六格/奖励明细表：
  //   近郊林地的材料槽有 3 个（兽皮/草药/木材），金币、手记、声望各 1 个。
  const materialIds = Array.from(new Set(place.mainMats));
  const rows = materialIds.map((id) => {
    const inSlots = place.mainMats.filter((x) => x === id).length;
    const expectedP = (inSlots / place.mainMats.length) * (3 / 6);
    return {
      label: '材料·' + (CFG.MATERIALS[id] ? CFG.MATERIALS[id].name : id),
      obs: matCounts[id] || 0,
      expectedP
    };
  });
  rows.push({ label: '金币', obs: slotCounts.gold, expectedP: 1 / 6 });
  rows.push({ label: '手记', obs: slotCounts.journal, expectedP: 1 / 6 });
  rows.push({ label: '声望', obs: slotCounts.rep, expectedP: 1 / 6 });

  console.log('');
  console.log('==========================================================');
  console.log('  勇者管理终端 · 命运之盘概率校验（蒙特卡洛统计）');
  console.log('==========================================================');
  console.log('  远征地点      : ' + place.name + '（' + place.id + '）');
  console.log('  派遣路线      : ' + mode.name + '（' + mode.id + '）');
  console.log('  采样次数      : ' + fmtNum(opts.samples));
  console.log('  随机来源      : Math.random()（调用真实 Game.rollExpedition）');
  console.log('==========================================================');
  console.log('');

  console.log('【奖励明细分布】');
  console.log('奖励项          实测次数      实测频率      理论概率      理论次数      偏差(百分点)  判断');
  console.log('--------------  -------------  ------------  ------------  -------------  ------------  ------');

  let passAll = true;
  for (const row of rows) {
    const freq = row.obs / opts.samples;
    const expectedCount = row.expectedP * opts.samples;
    const diffPp = (freq - row.expectedP) * 100;
    const ok = Math.abs(diffPp) <= opts.tolerance * 100;
    if (!ok) passAll = false;
    const label = (row.label + '              ').slice(0, 14);
    const num = String(row.obs).padStart(13, ' ');
    const f = fmtPct(freq).padStart(10, ' ');
    const p = fmtPct(row.expectedP).padStart(10, ' ');
    const e = Math.round(expectedCount).toString().padStart(11, ' ');
    const d = (diffPp >= 0 ? '+' : '') + diffPp.toFixed(2) + '%';
    const j = ok ? '通过' : '异常';
    console.log(label + ' ' + num + ' ' + f + ' ' + p + ' ' + e + ' ' + d.padStart(13, ' ') + ' ' + j);
  }
  console.log('');

  // 卡方检验：用大类 4 格（材料 / 金币 / 手记 / 声望）计算，避免材料内部细分影响自由度。
  const categoryRows = [
    { label: '材料（3 格）', obs: slotCounts.material, expectedP: 3 / 6 },
    { label: '金币', obs: slotCounts.gold, expectedP: 1 / 6 },
    { label: '手记', obs: slotCounts.journal, expectedP: 1 / 6 },
    { label: '声望', obs: slotCounts.rep, expectedP: 1 / 6 }
  ];
  let chi2 = 0;
  for (const row of categoryRows) {
    const exp = row.expectedP * opts.samples;
    chi2 += Math.pow(row.obs - exp, 2) / exp;
  }
  const df = categoryRows.length - 1;
  const critical = chi2Critical(df, opts.alpha);
  const chiPass = chi2 < critical;

  console.log('【大类汇总】');
  console.log('类别            实测次数      理论概率      理论次数');
  console.log('--------------  -------------  ------------  -------------');
  for (const row of categoryRows) {
    const label = (row.label + '              ').slice(0, 14);
    const num = String(row.obs).padStart(13, ' ');
    const p = fmtPct(row.expectedP).padStart(10, ' ');
    const e = Math.round(row.expectedP * opts.samples).toString().padStart(11, ' ');
    console.log(label + ' ' + num + ' ' + p + ' ' + e);
  }
  console.log('');

  console.log('【卡方检验】');
  console.log('  χ² 统计量   : ' + chi2.toFixed(3));
  console.log('  自由度 df   : ' + df);
  console.log('  显著性水平 : α = ' + opts.alpha);
  console.log('  临界值     : ' + critical.toFixed(3));
  console.log('  结论       : ' + (chiPass
    ? '分布与理论期望无显著差异（通过）'
    : '分布与理论期望存在显著差异（需检查随机逻辑）'));
  console.log('');

  if (journalSlotCount > 0) {
    const hitRate = journalHitCount / journalSlotCount;
    console.log('【附加观察：手记槽内实际掉落率】');
    console.log('  手记槽出现次数   : ' + journalSlotCount);
    console.log('  手记槽内成功掉落 : ' + journalHitCount);
    console.log('  槽内掉落率       : ' + fmtPct(hitRate) +
      '（理论槽内概率约 ' + fmtPct(place.journalChance) + '，受路线/事件/阵营/家族加成影响）');
    console.log('');
  }

  console.log('【结论】');
  if (passAll && chiPass) {
    console.log('  本次 ' + fmtNum(opts.samples) + ' 次采样中，转盘六格分布与理论等权重一致。');
  } else {
    console.log('  实测分布偏离理论值，建议检查 rollExpedition() 的分段判断与 Math.random() 使用。');
  }
  console.log('  采样误差说明：样本越多越稳定，可尝试 --samples=1000000 复跑。');
  console.log('==========================================================');
  console.log('');
}

try {
  main();
} catch (err) {
  console.error('[probability-stat] 运行失败：' + err.message);
  process.exitCode = 1;
}

