import * as fs from 'node:fs';
import * as path from 'node:path';

interface SeedQuestion {
  orderIndex: number;
  promptText: string;
  options: Array<{ key: string; text: string }>;
  correctKey: string;
  metadata: Record<string, unknown>;
}

interface SeedPack {
  packKey: string;
  gameKey: string;
  title: string;
  questions: SeedQuestion[];
}

describe('90-Question Dataset Integrity', () => {
  const dataPath = path.resolve(__dirname, '../../prisma/data/questions-90.json');
  const packs = JSON.parse(fs.readFileSync(dataPath, 'utf-8')) as SeedPack[];

  it('có đủ 3 bộ câu hỏi × 30 câu = 90 câu hợp lệ', () => {
    expect(packs).toHaveLength(3);
    const total = packs.reduce((sum, p) => sum + p.questions.length, 0);
    expect(total).toBe(90);

    for (const pack of packs) {
      expect(pack.questions).toHaveLength(30);
      pack.questions.forEach((q, idx) => {
        expect(q.orderIndex).toBe(idx + 1);
        expect(q.promptText.trim().length).toBeGreaterThan(5);
        expect(q.options).toHaveLength(3);
        const keys = q.options.map((o) => o.key);
        expect(keys).toEqual(['A', 'B', 'C']);
        expect(keys).toContain(q.correctKey);
      });
    }
  });

  it('gắn đúng metadata level/animalType cho Trò 2 và stage cho Trò 3', () => {
    const eggPack = packs.find((p) => p.gameKey === 'egg_picker')!;
    expect(eggPack.questions[0].metadata).toEqual({ level: 1, animalType: 'chicken' });
    expect(eggPack.questions[9].metadata).toEqual({ level: 4, animalType: 'duck' });
    expect(eggPack.questions[29].metadata).toEqual({ level: 10, animalType: 'ostrich' });

    const carePack = packs.find((p) => p.gameKey === 'care_garden')!;
    expect(carePack.questions[0].metadata).toEqual({ stage: 1 });
    expect(carePack.questions[14].metadata).toEqual({ stage: 2 });
    expect(carePack.questions[29].metadata).toEqual({ stage: 3 });
  });
});
