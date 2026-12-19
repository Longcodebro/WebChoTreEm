import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '@prisma/client';
import { ALLOW_CHILD_MODE_KEY, ROLES_KEY } from '../decorators/roles.decorator';
import { AuthUser } from '../types/auth-user.type';

/**
 * Guard kết hợp RBAC 4 vai trò và khóa "Góc của bé" ở tầng server (ADR-009).
 * Nếu phiên người lớn đang khóa ở Góc của bé, mọi API quản trị bị chặn cho tới khi nhập PIN thoát.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{ user?: AuthUser }>();
    const user = req.user;
    if (!user) {
      throw new ForbiddenException('Chưa xác thực người dùng.');
    }

    const allowChildMode = this.reflector.getAllAndOverride<boolean>(ALLOW_CHILD_MODE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (user.isChildModeLocked && !allowChildMode) {
      throw new ForbiddenException(
        'Phiên đang khóa trong Góc của bé. Vui lòng nhập mã PIN người lớn để thoát.',
      );
    }

    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    // Khi đang ở Góc của bé và route cho phép CHILD, coi như đang thao tác dưới vai trò CHILD
    const effectiveRole = user.isChildModeLocked ? UserRole.CHILD : user.role;
    if (!requiredRoles.includes(effectiveRole)) {
      throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này.');
    }

    return true;
  }
}
