import type { AnswerKey } from '@webchotreem/shared-types';
import {
  AlertTriangle,
  Award,
  Blocks,
  Circle,
  Clock,
  Droplets,
  Gift,
  Hand,
  Heart,
  HeartHandshake,
  HeartPulse,
  Home,
  MessageCircleHeart,
  Moon,
  Music,
  Shield,
  Smile,
  Sparkles,
  Star,
  Stethoscope,
  Sun,
  ThumbsUp,
  Trees,
  Users,
  Utensils,
} from 'lucide-react';
import type { ComponentType } from 'react';

export interface OptionVisualMeta {
  Icon: ComponentType<{ className?: string }>;
  bgClass: string;
  iconClass: string;
}

const SHAPE_FALLBACK: Record<AnswerKey, OptionVisualMeta> = {
  A: { Icon: Circle, bgClass: 'bg-sky-100', iconClass: 'text-sky-600' },
  B: { Icon: Star, bgClass: 'bg-amber-100', iconClass: 'text-amber-600' },
  C: { Icon: Heart, bgClass: 'bg-emerald-100', iconClass: 'text-emerald-600' },
};

/**
 * Chọn biểu tượng minh họa gần gũi ngữ cảnh cho từng đáp án khi giáo viên chưa tải ảnh riêng.
 * Màu sắc theo chủ đề trung tính (KHÔNG mã hóa xanh=đúng / đỏ=sai) để đảm bảo tính khách quan nghiên cứu khoa học.
 */
export function resolveOptionVisual(text: string, key: AnswerKey): OptionVisualMeta {
  const lower = text.trim().toLowerCase();

  if (/^(có|dạ có|dạ được)(?:[.,!?\s]|$)/.test(lower)) {
    return { Icon: ThumbsUp, bgClass: 'bg-sky-100', iconClass: 'text-sky-700' };
  }
  if (/^(không|nói không|từ chối)(?:[.,!?\s]|$)/.test(lower)) {
    return { Icon: Hand, bgClass: 'bg-orange-100', iconClass: 'text-orange-700' };
  }
  if (/(cho quà|nhận quà|tặng quà|quà)/.test(lower)) {
    return { Icon: Gift, bgClass: 'bg-violet-100', iconClass: 'text-violet-700' };
  }
  if (/(bác sĩ|khám|vắc-xin|thuốc|băng bó|vết thương|ốm|sốt|sức khỏe|bệnh)/.test(lower)) {
    return { Icon: Stethoscope, bgClass: 'bg-teal-100', iconClass: 'text-teal-700' };
  }
  if (/(rửa tay|xà phòng|nước|tắm|đánh răng|vệ sinh|sạch sẽ|khăn)/.test(lower)) {
    return { Icon: Droplets, bgClass: 'bg-sky-100', iconClass: 'text-sky-700' };
  }
  if (/(cơm|thịt|cá|rau|sữa|bánh kẹo|ăn|uống|dinh dưỡng|thìa)/.test(lower)) {
    return { Icon: Utensils, bgClass: 'bg-amber-100', iconClass: 'text-amber-700' };
  }
  if (/(ngủ|nghỉ ngơi|chăn|mệt)/.test(lower)) {
    return { Icon: Moon, bgClass: 'bg-indigo-100', iconClass: 'text-indigo-700' };
  }
  if (/(bố mẹ|thầy cô|cô giáo|người lớn|gia đình|bảo vệ|người thân)/.test(lower)) {
    return { Icon: Users, bgClass: 'bg-emerald-100', iconClass: 'text-emerald-700' };
  }
  if (/(người lạ|nguy hiểm|bạo lực|xâm hại|đánh|quát|trêu|cười|bỏ mặc|làm việc nặng)/.test(lower)) {
    return { Icon: AlertTriangle, bgClass: 'bg-amber-100', iconClass: 'text-amber-700' };
  }
  if (/(chờ|lần lượt|xếp hàng|xin phép)/.test(lower)) {
    return { Icon: Clock, bgClass: 'bg-sky-100', iconClass: 'text-sky-700' };
  }
  if (/(chia sẻ|mời|cùng chơi|động viên|tôn trọng|yêu thương|ôm|vỗ về|hỏi thăm)/.test(lower)) {
    return { Icon: HeartHandshake, bgClass: 'bg-rose-100', iconClass: 'text-rose-600' };
  }
  if (/(xếp hình|đồ chơi|nhảy|vận động|trò chơi|vui chơi|vui vẻ)/.test(lower)) {
    return { Icon: Blocks, bgClass: 'bg-violet-100', iconClass: 'text-violet-700' };
  }
  if (/(ca hát|múa|văn nghệ|lắng nghe|kể|nói với|nhắc bạn)/.test(lower)) {
    return { Icon: MessageCircleHeart, bgClass: 'bg-pink-100', iconClass: 'text-pink-600' };
  }
  if (/(sân trường|công viên|cây|ngoài trời)/.test(lower)) {
    return { Icon: Trees, bgClass: 'bg-emerald-100', iconClass: 'text-emerald-700' };
  }
  if (/(nhà|địa chỉ|quần áo|ở lại)/.test(lower)) {
    return { Icon: Home, bgClass: 'bg-amber-100', iconClass: 'text-amber-700' };
  }
  if (/(mũ|nắng|ấm)/.test(lower)) {
    return { Icon: Sun, bgClass: 'bg-yellow-100', iconClass: 'text-yellow-700' };
  }
  if (/(quyền|an toàn|bảo vệ)/.test(lower)) {
    return { Icon: Shield, bgClass: 'bg-teal-100', iconClass: 'text-teal-700' };
  }
  if (/(cảm xúc|tinh thần|đau|tổn thương|sợ)/.test(lower)) {
    return { Icon: HeartPulse, bgClass: 'bg-rose-100', iconClass: 'text-rose-600' };
  }
  if (/(hát|nhạc)/.test(lower)) {
    return { Icon: Music, bgClass: 'bg-violet-100', iconClass: 'text-violet-700' };
  }
  if (/(tất cả|bình đẳng|mỗi bạn)/.test(lower)) {
    return { Icon: Smile, bgClass: 'bg-emerald-100', iconClass: 'text-emerald-700' };
  }
  if (/(giỏi|học)/.test(lower)) {
    return { Icon: Award, bgClass: 'bg-amber-100', iconClass: 'text-amber-700' };
  }
  if (/(thở|hít)/.test(lower)) {
    return { Icon: Sparkles, bgClass: 'bg-sky-100', iconClass: 'text-sky-700' };
  }

  return SHAPE_FALLBACK[key];
}
