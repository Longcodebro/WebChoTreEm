import type { ComponentType } from 'react';
import type { GameSceneProps } from '../engine/game-types';
import { CareGardenScene } from './CareGardenScene';
import { EggPickerScene } from './EggPickerScene';
import { SafeGardenScene } from './SafeGardenScene';

/**
 * Registry mở rộng trò chơi (ADR-006):
 * Thêm trò chơi mới trong tương lai chỉ cần tạo 1 Scene component và đăng ký 1 dòng tại đây.
 */
export const GAME_REGISTRY: Record<string, ComponentType<GameSceneProps>> = {
  safe_garden: SafeGardenScene,
  egg_picker: EggPickerScene,
  care_garden: CareGardenScene,
};

export function resolveGameScene(gameKey: string): ComponentType<GameSceneProps> {
  return GAME_REGISTRY[gameKey] ?? SafeGardenScene;
}
