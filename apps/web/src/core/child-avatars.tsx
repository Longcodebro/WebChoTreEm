import { Apple, Bird, Cat, Dog, Flower2, Rabbit, Squirrel, Star, Sun, Turtle } from 'lucide-react';
import type { ComponentType } from 'react';

export interface ChildAvatarOption {
  key: string;
  label: string;
  bgClass: string;
  ringClass: string;
  textClass: string;
  Icon: ComponentType<{ className?: string }>;
}

/**
 * 8 hình đại diện con vật đầy màu sắc giúp trẻ 3–6 tuổi chưa biết đọc nhận ra ngay thẻ của mình.
 */
export const CHILD_AVATARS: ChildAvatarOption[] = [
  {
    key: 'rabbit',
    label: 'Thỏ trắng',
    bgClass: 'bg-rose-100',
    ringClass: 'border-rose-300',
    textClass: 'text-rose-600',
    Icon: Rabbit,
  },
  {
    key: 'cat',
    label: 'Mèo cam',
    bgClass: 'bg-amber-100',
    ringClass: 'border-amber-300',
    textClass: 'text-amber-700',
    Icon: Cat,
  },
  {
    key: 'dog',
    label: 'Cún nâu',
    bgClass: 'bg-orange-100',
    ringClass: 'border-orange-300',
    textClass: 'text-orange-700',
    Icon: Dog,
  },
  {
    key: 'duck',
    label: 'Vịt vàng',
    bgClass: 'bg-yellow-100',
    ringClass: 'border-yellow-400',
    textClass: 'text-yellow-700',
    Icon: Bird,
  },
  {
    key: 'squirrel',
    label: 'Sóc nhỏ',
    bgClass: 'bg-emerald-100',
    ringClass: 'border-emerald-300',
    textClass: 'text-emerald-700',
    Icon: Squirrel,
  },
  {
    key: 'turtle',
    label: 'Rùa xanh',
    bgClass: 'bg-teal-100',
    ringClass: 'border-teal-300',
    textClass: 'text-teal-700',
    Icon: Turtle,
  },
  {
    key: 'sun',
    label: 'Mặt trời',
    bgClass: 'bg-sky-100',
    ringClass: 'border-sky-300',
    textClass: 'text-sky-700',
    Icon: Sun,
  },
  {
    key: 'flower',
    label: 'Hoa hồng',
    bgClass: 'bg-violet-100',
    ringClass: 'border-violet-300',
    textClass: 'text-violet-700',
    Icon: Flower2,
  },
];

export function resolveChildAvatar(avatarKey?: string | null): ChildAvatarOption {
  return CHILD_AVATARS.find((a) => a.key === avatarKey) ?? CHILD_AVATARS[0];
}

export interface PinPictureOption {
  id: string;
  label: string;
  bgClass: string;
  textClass: string;
  Icon: ComponentType<{ className?: string }>;
}

/**
 * 6 hình ảnh quen thuộc cho mật khẩu hình ảnh (ICON_SEQ) giúp bé 3–5 tuổi tự mở khóa không cần gõ chữ/số.
 */
export const PIN_PICTURE_OPTIONS: PinPictureOption[] = [
  { id: 'rabbit', label: 'Thỏ', bgClass: 'bg-rose-100', textClass: 'text-rose-600', Icon: Rabbit },
  { id: 'cat', label: 'Mèo', bgClass: 'bg-amber-100', textClass: 'text-amber-700', Icon: Cat },
  { id: 'duck', label: 'Chim', bgClass: 'bg-sky-100', textClass: 'text-sky-700', Icon: Bird },
  { id: 'star', label: 'Sao', bgClass: 'bg-yellow-100', textClass: 'text-yellow-600', Icon: Star },
  {
    id: 'flower',
    label: 'Hoa',
    bgClass: 'bg-violet-100',
    textClass: 'text-violet-600',
    Icon: Flower2,
  },
  {
    id: 'apple',
    label: 'Táo',
    bgClass: 'bg-emerald-100',
    textClass: 'text-emerald-700',
    Icon: Apple,
  },
];
