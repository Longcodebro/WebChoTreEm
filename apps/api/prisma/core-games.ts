import { Prisma, ProgressionType } from '@prisma/client';

/**
 * Danh sách 3 khung trò chơi cốt lõi duy nhất của hệ thống (tương ứng 3 engine trong GameRegistry).
 */
export const CORE_GAME_KEYS = ['safe_garden', 'egg_picker', 'care_garden'] as const;

export const REDUNDANT_GAME_KEYS = [
  'learning_garden',
  'rest_garden',
  'listening_garden',
  'voice_garden',
] as const;

export const CORE_GAMES: Array<Prisma.GameCreateInput> = [
  {
    key: 'safe_garden',
    name: 'Vườn an toàn',
    subtitle: 'Biết tìm người giúp đỡ và giữ mình an toàn.',
    iconKey: 'shield',
    progressionType: ProgressionType.LINEAR,
    isComingSoon: false,
    sortOrder: 1,
    configJson: {
      feedbackCorrect: 'Đúng rồi! Bé giỏi quá!',
      feedbackWrong: 'Ôi, chưa đúng rồi! Bé chọn lại nhé!',
    },
  },
  {
    key: 'egg_picker',
    name: 'Vườn vui chơi',
    subtitle: 'Chơi cùng bạn và chia sẻ niềm vui.',
    iconKey: 'kite',
    progressionType: ProgressionType.LEVEL_GROUPS,
    isComingSoon: false,
    sortOrder: 2,
    configJson: {
      questionsPerLevel: 3,
      feedbackCorrect: 'Đúng rồi! Bé giỏi quá!',
      feedbackWrong: 'Ôi, chưa đúng rồi! Bé chọn lại nhé!',
    },
  },
  {
    key: 'care_garden',
    name: 'Vườn chăm sóc',
    subtitle: 'Nhận sự chăm sóc khi cần giúp đỡ.',
    iconKey: 'heart',
    progressionType: ProgressionType.THREE_STAGES,
    isComingSoon: false,
    sortOrder: 3,
    configJson: {
      stages: ['seed', 'care', 'harvest'],
      feedbackCorrect: 'Đúng rồi! Bé giỏi quá!',
      feedbackWrong: 'Ôi, chưa đúng rồi! Bé chọn lại nhé!',
    },
  },
];
