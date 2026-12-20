// Các kiểu dữ liệu và luật tiến trình dùng chung giữa Frontend và Backend

export const USER_ROLES = ['ADMIN', 'TEACHER', 'CHILD'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const CHILD_PIN_TYPES = ['NONE', 'PIN_4', 'ICON_SEQ'] as const;
export type ChildPinType = (typeof CHILD_PIN_TYPES)[number];

export const PROGRESSION_TYPES = ['LINEAR', 'LEVEL_GROUPS', 'THREE_STAGES'] as const;
export type ProgressionType = (typeof PROGRESSION_TYPES)[number];

export const DEVICE_TYPES = ['DESKTOP', 'TABLET', 'MOBILE'] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export const ANSWER_KEYS = ['A', 'B', 'C'] as const;
export type AnswerKey = (typeof ANSWER_KEYS)[number];

export const IMAGE_SIZE_SCALES = ['sm', 'md', 'lg'] as const;
export type ImageSizeScale = (typeof IMAGE_SIZE_SCALES)[number];

export interface RichTextSpan {
  start: number;
  end: number;
  fontSizePx?: number;
  bold?: boolean;
}

export interface QuestionOption {
  key: AnswerKey;
  text: string;
  imageUrl?: string | null;
  imageSize?: ImageSizeScale | null;
  /** Kích thước & vị trí ảnh đáp án tùy chỉnh (kéo tự do, chữ luôn nằm đè trên ảnh) */
  imageWidthPx?: number | null;
  imageHeightPx?: number | null;
  imagePosX?: number | null;
  imagePosY?: number | null;
  /** Cỡ chữ riêng cho từng đáp án (Nhỏ / Chuẩn / To) */
  textScale?: ImageSizeScale | null;
  /** Định dạng cỡ chữ / in đậm theo từng đoạn văn bản được bôi đen */
  textSpans?: RichTextSpan[] | null;
  audioUrl?: string | null;
}

export interface QuestionMetadata {
  level?: number;
  animalType?: 'chicken' | 'duck' | 'ostrich';
  stage?: 1 | 2 | 3;
  promptImageSize?: ImageSizeScale | null;
  /** Kích thước & vị trí ảnh câu hỏi tùy chỉnh */
  promptImageWidthPx?: number | null;
  promptImageHeightPx?: number | null;
  promptImagePosX?: number | null;
  promptImagePosY?: number | null;
  /** Cỡ chữ tinh chỉnh riêng cho câu hỏi & đáp án khi soạn */
  promptTextScale?: ImageSizeScale | null;
  optionTextScale?: ImageSizeScale | null;
  /** Định dạng cỡ chữ / in đậm theo từng đoạn trong câu hỏi */
  promptTextSpans?: RichTextSpan[] | null;
}

export interface EggLevelGroup {
  level: number;
  animalType: 'chicken' | 'duck' | 'ostrich';
  questionIndices: number[];
}

export interface CareStageGroup {
  stage: 1 | 2 | 3;
  key: 'seed' | 'care' | 'harvest';
  questionIndices: number[];
}

/**
 * Chia N câu hỏi thành các level 3 câu cho Trò 2 (Vườn vui chơi — Gắp trứng).
 * Đảm bảo bộ câu hỏi có số lượng khác 30 vẫn hoạt động mượt, không bị vỡ màn chơi.
 */
export function buildEggLevelGroups(totalQuestions: number, perLevel = 3): EggLevelGroup[] {
  if (totalQuestions <= 0 || perLevel <= 0) {
    return [];
  }

  const totalLevels = Math.ceil(totalQuestions / perLevel);
  const groups: EggLevelGroup[] = [];

  for (let lv = 1; lv <= totalLevels; lv += 1) {
    const start = (lv - 1) * perLevel;
    const end = Math.min(start + perLevel, totalQuestions);
    const questionIndices: number[] = [];
    for (let idx = start; idx < end; idx += 1) {
      questionIndices.push(idx);
    }

    // Với 10 level chuẩn: lv 1-3 gà, lv 4-6 vịt, lv 7-10 đà điểu; với tổng khác sẽ chia theo tỷ lệ
    let animalType: 'chicken' | 'duck' | 'ostrich';
    if (totalLevels === 10) {
      animalType = lv <= 3 ? 'chicken' : lv <= 6 ? 'duck' : 'ostrich';
    } else {
      const ratio = lv / totalLevels;
      animalType = ratio <= 0.34 ? 'chicken' : ratio <= 0.67 ? 'duck' : 'ostrich';
    }

    groups.push({ level: lv, animalType, questionIndices });
  }

  return groups;
}

/**
 * Chia N câu hỏi thành 3 chặng phát triển cây cho Trò 3 (Vườn chăm sóc).
 * Bộ 30 câu chuẩn sẽ chia đúng 10 - 10 - 10.
 */
export function buildCareStageGroups(totalQuestions: number): CareStageGroup[] {
  if (totalQuestions <= 0) {
    return [];
  }

  const stage1End = Math.ceil(totalQuestions / 3);
  const stage2End = Math.ceil((totalQuestions * 2) / 3);

  const stage1: number[] = [];
  const stage2: number[] = [];
  const stage3: number[] = [];

  for (let i = 0; i < totalQuestions; i += 1) {
    if (i < stage1End) {
      stage1.push(i);
    } else if (i < stage2End) {
      stage2.push(i);
    } else {
      stage3.push(i);
    }
  }

  return [
    { stage: 1, key: 'seed', questionIndices: stage1 },
    { stage: 2, key: 'care', questionIndices: stage2 },
    { stage: 3, key: 'harvest', questionIndices: stage3 },
  ];
}
