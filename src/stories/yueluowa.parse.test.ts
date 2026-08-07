import { describe, it, expect } from 'vitest';
import { parseSushiML } from '../sushiml/parser';
import source from './yueluowa.sushi?raw';

describe('月落洼故事解析', () => {
  it('应无解析错误诊断', () => {
    const doc = parseSushiML(source);
    const errors = doc.diagnostics.filter((d) => d.severity === 'error');
    const warnings = doc.diagnostics.filter((d) => d.severity === 'warning');
    if (doc.diagnostics.length > 0) {
      // eslint-disable-next-line no-console
      console.log('diagnostics:', doc.diagnostics);
    }
    expect(errors).toHaveLength(0);
    // 警告可接受，但我们也看看
    expect(warnings).toHaveLength(0);
  });

  it('关键场景应存在', () => {
    const doc = parseSushiML(source);
    for (const id of ['start', 'dangan', 'manor', 'scene', 'wu_aifei', 'er_fu', 'rui_si', 'wute', 'an_jixi', 'zhengci', 'tuli', 'shuangzhuang', 'zhiren', 'judge', 'zhenxiang', 'cuowu']) {
      expect(doc.scenes.has(id), `缺少场景 ${id}`).toBe(true);
    }
  });

  it('应解析 @image 命令', () => {
    const doc = parseSushiML(source);
    const manor = doc.scenes.get('manor')!;
    const hasImageCommand = manor.items.some(
      (item) => item.kind === 'command' && item.name === 'image'
    );
    expect(hasImageCommand).toBe(true);
  });
});
