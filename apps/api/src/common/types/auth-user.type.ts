import { UserRole } from '@prisma/client';

export interface AuthUser {
  userId: string;
  role: UserRole;
  fullName: string;
  /** Khi giáo viên/phụ huynh bật "Góc của bé", phiên bị khóa ở chế độ trẻ em */
  isChildModeLocked: boolean;
  /** ID của bé đang chơi (trùng userId nếu CHILD tự đăng nhập, hoặc bé được chọn trong Góc của bé) */
  actingChildId: string | null;
  tokenFamilyId: string;
}
