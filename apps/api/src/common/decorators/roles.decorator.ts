import { SetMetadata } from '@nestjs/common';
import { UserRole } from '@prisma/client';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

/** Đánh dấu route được phép truy cập khi phiên đang bị khóa ở "Góc của bé" */
export const ALLOW_CHILD_MODE_KEY = 'allow_child_mode';
export const AllowChildMode = () => SetMetadata(ALLOW_CHILD_MODE_KEY, true);
