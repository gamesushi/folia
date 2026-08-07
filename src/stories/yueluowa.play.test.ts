import { describe, it, expect } from 'vitest';
import { SushiMLStoryManager } from '../sushiml/bridge';
import { gameStore } from '../store/gameStore';
import source from './yueluowa.sushi?raw';

function pickByText(mgr: SushiMLStoryManager, text: string): string {
  const choices = gameStore.getState().story.choices;
  const idx = choices.findIndex((c) => c.text.includes(text));
  if (idx === -1) {
    throw new Error(`未找到选项：${text}，当前选项：[${choices.map((c) => c.text).join(', ')}]`);
  }
  const result = mgr.selectChoice(idx);
  return result ?? '';
}

describe('月落洼 · 局外人档案 — 运行时', () => {
  it('开场应显示标题与背景', () => {
    const mgr = new SushiMLStoryManager(source);
    const text = mgr.advance()!;
    expect(text).toContain('月落洼');
    expect(text).toContain('局外人');
    expect(mgr.sceneId).toBe('start');
  });

  it('收集关键线索与双庄真相后可到达真相结局', () => {
    const mgr = new SushiMLStoryManager(source);
    mgr.advance();

    // 进入档案 -> 庄园 -> 现场
    pickByText(mgr, '翻开案卷');
    mgr.advance();
    pickByText(mgr, '先查看庄园格局');
    mgr.advance();
    pickByText(mgr, '记住地图，去现场');
    mgr.advance();

    // 伍艾菲：并蒂莲 + 刀伤
    pickByText(mgr, '伍艾菲');
    expect(mgr.advance()).toContain('伍艾菲');
    pickByText(mgr, '掰开她的手');
    mgr.advance();
    pickByText(mgr, '检查伤口');
    mgr.advance();
    pickByText(mgr, '返回现场');
    mgr.advance();

    // 尔芙：朝向 + 随身物品
    pickByText(mgr, '尔芙');
    expect(mgr.advance()).toContain('尔芙');
    pickByText(mgr, '查看她的朝向');
    mgr.advance();
    pickByText(mgr, '检查随身物品');
    mgr.advance();
    pickByText(mgr, '返回现场');
    mgr.advance();

    // 睿司：拔出刀具 + 查看他的手
    pickByText(mgr, '睿司');
    expect(mgr.advance()).toContain('睿司');
    pickByText(mgr, '拔出刀具');
    mgr.advance();
    pickByText(mgr, '查看他的手');
    mgr.advance();
    pickByText(mgr, '返回现场');
    mgr.advance();

    // 吾特：检查衣着 + 搜查内袋
    pickByText(mgr, '吾特');
    expect(mgr.advance()).toContain('吾特');
    pickByText(mgr, '检查衣着');
    mgr.advance();
    pickByText(mgr, '搜查内袋');
    mgr.advance();
    pickByText(mgr, '返回现场');
    mgr.advance();

    // 安季奚：茶杯残片 + 桌上日历（获得日期差）
    pickByText(mgr, '安季奚');
    expect(mgr.advance()).toContain('安季奚');
    pickByText(mgr, '检查茶杯残片');
    mgr.advance();
    pickByText(mgr, '查看桌上日历');
    mgr.advance();
    pickByText(mgr, '返回现场');
    mgr.advance();

    // 审问证人：安梧（双庄真相）、老张（日期差/动机）、李妈（爱情线/毒药）
    pickByText(mgr, '去听证人陈述');
    mgr.advance();

    pickByText(mgr, '审问疯癫的安梧');
    mgr.advance();
    pickByText(mgr, '追问「另一个我」');
    mgr.advance();
    pickByText(mgr, '结束审问');
    mgr.advance();

    pickByText(mgr, '审问老张');
    mgr.advance();
    pickByText(mgr, '追问九月十三日');
    mgr.advance();
    pickByText(mgr, '追问九月二十日');
    mgr.advance();
    pickByText(mgr, '结束审问');
    mgr.advance();

    pickByText(mgr, '审问李妈');
    mgr.advance();
    pickByText(mgr, '追问厨房细节');
    mgr.advance();
    pickByText(mgr, '追问伍艾菲的心事');
    mgr.advance();
    pickByText(mgr, '结束审问');
    mgr.advance();

    // 返回现场后进入推理
    pickByText(mgr, '返回现场');
    mgr.advance();
    pickByText(mgr, '整理线索，准备指认');
    const tuliText = mgr.advance()!;
    expect(tuliText).toContain('两座时珞庄');
    expect(gameStore.getState().story.choices.some((c) => c.text.includes('拼合双庄真相'))).toBe(true);

    // 进入双庄真相场景，应显示示意图
    pickByText(mgr, '拼合双庄真相');
    const twinsText = mgr.advance()!;
    expect(twinsText).toContain('南北两座一模一样的时珞庄');

    // 回到推理中心，此时应出现指认真凶选项
    pickByText(mgr, '回推理中心');
    mgr.advance();
    expect(gameStore.getState().story.choices.some((c) => c.text.includes('指认真凶'))).toBe(true);

    pickByText(mgr, '指认真凶');
    mgr.advance();
    pickByText(mgr, '指认吾特');
    mgr.advance();
    const truthText = mgr.advance()!;
    expect(truthText).toContain('真凶是吾特');
    expect(truthText).toContain('北庄的吾特');
  });

  it('错误指认应进入 cuowu 并给出理由', () => {
    const mgr = new SushiMLStoryManager(source);
    mgr.advance();
    mgr.gotoScene('zhiren');
    mgr.advance();
    pickByText(mgr, '指认安梧');
    mgr.advance();
    const wrongText = mgr.advance()!;
    expect(wrongText).toContain('安梧确实疯了');
  });

  it('庄园场景不直接揭示双庄诡计', () => {
    const mgr = new SushiMLStoryManager(source);
    mgr.advance();
    pickByText(mgr, '翻开案卷');
    mgr.advance();
    pickByText(mgr, '先查看庄园格局');
    const manorText = mgr.advance()!;
    expect(manorText).toContain('主院居于中央');
    expect(manorText).not.toContain('Y.A.N.A');

    // 此时进入推理中心不应出现指认真凶选项
    mgr.gotoScene('tuli');
    mgr.advance();
    expect(gameStore.getState().story.choices.some((c) => c.text.includes('指认真凶'))).toBe(false);
  });
});
