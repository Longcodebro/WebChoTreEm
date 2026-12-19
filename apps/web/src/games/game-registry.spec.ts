import { describe, expect, it } from 'vitest';
import { CareGardenScene } from './CareGardenScene';
import { EggPickerScene } from './EggPickerScene';
import { resolveGameScene } from './GameRegistry';
import { SafeGardenScene } from './SafeGardenScene';

describe('GameRegistry (Extensible Plugin Registry)', () => {
  it('ánh xạ chính xác 3 trò chơi khởi điểm về đúng Scene tương ứng', () => {
    expect(resolveGameScene('safe_garden')).toBe(SafeGardenScene);
    expect(resolveGameScene('egg_picker')).toBe(EggPickerScene);
    expect(resolveGameScene('care_garden')).toBe(CareGardenScene);
  });

  it('fallback an toàn về SafeGardenScene nếu gặp gameKey chưa đăng ký', () => {
    expect(resolveGameScene('future_unknown_game')).toBe(SafeGardenScene);
  });
});
