# 勇者管理终端 · 需求索引

| 文档属性 | 内容 |
| --- | --- |
| 文档版本 | V1.1 |
| 维护日期 | 2026-12-01 |
| 来源 | 项目需求文档 V1.1（整理与补全稿）、`js/cfg.js` |

## 需求 ID 与实现位置

| 需求 ID | 需求内容 | 实现位置 | 覆盖用例 |
| --- | --- | --- | --- |
| REQ-01 | 开局注册、备案表单校验与反转结局 | `js/main.js`、`js/game.js`、`js/cfg.js` | A-01 ~ A-10 |
| REQ-02 | 勇者档案主页、四大榜单与新闻 | `js/ui.js`、`js/cfg.js` | B-04 ~ B-06 |
| REQ-03 | 剧情对话、打字机与锁屏 | `js/dialogue.js` | B-01 ~ B-03 |
| REQ-04 | 六章主线推进与奖励 | `js/game.js` | C-01 ~ C-09 |
| REQ-05 | 物资仓库与锻造判定 | `js/game.js`、`js/ui.js` | D-01 ~ D-08 |
| REQ-06 | 远征挂机、途中事件与转盘结算 | `js/game.js`、`js/ui.js` | E-01 ~ E-11 |
| REQ-07 | 手记图鉴与翻牌配对 | `js/game.js`、`js/ui.js` | G-01 ~ G-08 |
| REQ-08 | 秩序阵营与体制外家族 | `js/game.js`、`js/ui.js` | H-01 ~ H-08 |
| REQ-09 | 讨伐悬赏、评级与违规点 | `js/game.js`、`js/ui.js` | F-01 ~ F-07 |
| REQ-10 | 存档读写、迁移与重置 | `js/store.js` | I-01 ~ I-06 |
| REQ-11 | 增强玩法：路线、途中事件、战术、成就 | `js/cfg.js`、`js/game.js` | E-05 ~ E-07、F-02、F-05 |

## 反向追溯

每条用例编号可在 [test-case.md](../tests/test-case.md) 中查找；P0 执行结果见 [p0-execution.md](../tests/p0-execution.md)；缺陷见 [bug-list.md](../tests/bug-list.md)。
