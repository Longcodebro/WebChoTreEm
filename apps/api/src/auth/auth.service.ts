import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ChildPinType, User, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { AuthUser } from '../common/types/auth-user.type';
import { PrismaService } from '../prisma/prisma.service';
import {
  AdultLoginDto,
  ChildLoginDto,
  EnterChildModeDto,
  ExitChildModeDto,
  LookupClassDto,
} from './dto/auth.dto';

export interface TokenPairResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    role: UserRole;
    fullName: string;
    email: string | null;
    isChildModeLocked: boolean;
    actingChildId: string | null;
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private async issueTokens(
    user: User,
    opts: {
      familyId?: string;
      isChildModeLocked?: boolean;
      actingChildId?: string | null;
    } = {},
  ): Promise<TokenPairResponse> {
    const familyId = opts.familyId ?? crypto.randomUUID();
    const isChildModeLocked = Boolean(opts.isChildModeLocked);
    const actingChildId =
      opts.actingChildId !== undefined
        ? opts.actingChildId
        : user.role === UserRole.CHILD
          ? user.id
          : null;

    const accessPayload = {
      sub: user.id,
      role: user.role,
      fullName: user.fullName,
      isChildModeLocked,
      actingChildId,
      familyId,
    };

    const accessToken = await this.jwtService.signAsync(accessPayload, {
      secret: this.configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
      expiresIn: this.configService.get<string>('JWT_ACCESS_TTL', '15m'),
    });

    const rawRefreshToken = crypto.randomBytes(48).toString('hex');
    const ttlDays = Number(this.configService.get<string>('JWT_REFRESH_TTL_DAYS', '7'));
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(rawRefreshToken),
        familyId,
        isChildModeLocked,
        actingChildId,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      user: {
        id: user.id,
        role: user.role,
        fullName: user.fullName,
        email: user.email,
        isChildModeLocked,
        actingChildId,
      },
    };
  }

  async loginAdult(dto: AdultLoginDto): Promise<TokenPairResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive || !user.passwordHash || user.role === UserRole.CHILD) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng.');
    }

    const matched = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matched) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng.');
    }

    return this.issueTokens(user);
  }

  async lookupClassForChild(dto: LookupClassDto) {
    const joinCode = dto.joinCode.trim().toUpperCase();
    const classroom = await this.prisma.classroom.findUnique({
      where: { joinCode },
      include: {
        children: {
          where: { user: { isActive: true } },
          orderBy: { displayName: 'asc' },
          select: {
            userId: true,
            displayName: true,
            avatarKey: true,
            pinType: true,
          },
        },
      },
    });

    if (!classroom || !classroom.isActive) {
      throw new NotFoundException('Không tìm thấy lớp học với mã lớp này.');
    }

    // Chỉ trả biệt danh + avatar, không trả họ tên đầy đủ hoặc mã định danh nhạy cảm
    return {
      classId: classroom.id,
      className: classroom.name,
      joinCode: classroom.joinCode,
      children: classroom.children.map((c) => ({
        childId: c.userId,
        displayName: c.displayName,
        avatarKey: c.avatarKey,
        pinType: c.pinType,
      })),
    };
  }

  async loginChild(dto: ChildLoginDto): Promise<TokenPairResponse> {
    const joinCode = dto.joinCode.trim().toUpperCase();
    const classroom = await this.prisma.classroom.findUnique({ where: { joinCode } });
    if (!classroom || !classroom.isActive) {
      throw new UnauthorizedException('Mã lớp không hợp lệ.');
    }

    const child = await this.prisma.user.findUnique({
      where: { id: dto.childId },
      include: { childProfile: true },
    });

    if (
      !child ||
      !child.isActive ||
      child.role !== UserRole.CHILD ||
      !child.childProfile ||
      child.childProfile.classId !== classroom.id
    ) {
      throw new UnauthorizedException('Không tìm thấy hồ sơ của bé trong lớp này.');
    }

    if (child.childProfile.pinType !== ChildPinType.NONE) {
      if (!dto.pin || !child.childProfile.pinHash) {
        throw new UnauthorizedException('Bé cần nhập mã PIN để vào vườn chơi nhé.');
      }
      const pinOk = await bcrypt.compare(dto.pin, child.childProfile.pinHash);
      if (!pinOk) {
        throw new UnauthorizedException('Mã PIN chưa đúng rồi! Bé thử lại nhé.');
      }
    }

    return this.issueTokens(child, { actingChildId: child.id });
  }

  async enterChildMode(actor: AuthUser, dto: EnterChildModeDto): Promise<TokenPairResponse> {
    if (actor.role === UserRole.CHILD) {
      throw new ForbiddenException('Tài khoản trẻ em đã ở chế độ chơi.');
    }

    const adult = await this.prisma.user.findUnique({ where: { id: actor.userId } });
    if (!adult || !adult.isActive) {
      throw new UnauthorizedException('Tài khoản không hợp lệ.');
    }

    await this.assertAdultCanLaunchChild(actor, dto.childId);

    // Đảm bảo người lớn có mã PIN thoát Góc của bé trước khi khóa phiên
    if (!adult.exitPinHash) {
      if (!dto.setupExitPin) {
        throw new BadRequestException(
          'Vui lòng thiết lập mã PIN 4-8 ký tự (setupExitPin) để bảo vệ khi thoát Góc của bé.',
        );
      }
      const exitPinHash = await bcrypt.hash(dto.setupExitPin, 10);
      await this.prisma.user.update({
        where: { id: adult.id },
        data: { exitPinHash },
      });
    }

    // Thu hồi chuỗi token người lớn cũ để không dùng song song khi đang khóa Góc của bé
    await this.prisma.refreshToken.updateMany({
      where: { familyId: actor.tokenFamilyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(adult, {
      isChildModeLocked: true,
      actingChildId: dto.childId,
    });
  }

  async exitChildMode(actor: AuthUser, dto: ExitChildModeDto): Promise<TokenPairResponse> {
    if (!actor.isChildModeLocked) {
      throw new BadRequestException('Phiên hiện tại không ở chế độ khóa Góc của bé.');
    }

    const adult = await this.prisma.user.findUnique({ where: { id: actor.userId } });
    if (!adult || !adult.exitPinHash) {
      throw new UnauthorizedException('Không thể xác thực mã PIN người lớn.');
    }

    const pinOk = await bcrypt.compare(dto.exitPin, adult.exitPinHash);
    if (!pinOk) {
      throw new UnauthorizedException('Mã PIN thoát Góc của bé không đúng.');
    }

    await this.prisma.refreshToken.updateMany({
      where: { familyId: actor.tokenFamilyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    return this.issueTokens(adult, {
      isChildModeLocked: false,
      actingChildId: null,
    });
  }

  async refresh(rawRefreshToken: string): Promise<TokenPairResponse> {
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || !stored.user.isActive) {
      throw new UnauthorizedException('Refresh token không hợp lệ.');
    }

    // Phát hiện dùng lại refresh token đã thu hồi -> thu hồi toàn bộ chuỗi family để chống đánh cắp
    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Phiên đăng nhập đã hết hiệu lực, vui lòng đăng nhập lại.');
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException('Refresh token đã hết hạn.');
    }

    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    // Giữ nguyên trạng thái khóa Góc của bé qua mỗi lần refresh (trẻ tải lại trang không thoát được)
    return this.issueTokens(stored.user, {
      familyId: stored.familyId,
      isChildModeLocked: stored.isChildModeLocked,
      actingChildId: stored.actingChildId,
    });
  }

  async logout(rawRefreshToken: string): Promise<{ success: true }> {
    const tokenHash = this.hashToken(rawRefreshToken);
    const stored = await this.prisma.refreshToken.findUnique({ where: { tokenHash } });
    if (stored) {
      await this.prisma.refreshToken.updateMany({
        where: { familyId: stored.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { success: true };
  }

  async getMe(actor: AuthUser) {
    const user = await this.prisma.user.findUnique({
      where: { id: actor.userId },
      select: {
        id: true,
        email: true,
        role: true,
        fullName: true,
        isActive: true,
        childProfile: {
          select: {
            studentCode: true,
            displayName: true,
            avatarKey: true,
            classId: true,
          },
        },
      },
    });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản.');
    }
    return {
      ...user,
      isChildModeLocked: actor.isChildModeLocked,
      actingChildId: actor.actingChildId,
    };
  }

  private async assertAdultCanLaunchChild(actor: AuthUser, childId: string): Promise<void> {
    const child = await this.prisma.childProfile.findUnique({
      where: { userId: childId },
      include: { classroom: true },
    });
    if (!child) {
      throw new NotFoundException('Không tìm thấy hồ sơ trẻ em.');
    }

    if (actor.role === UserRole.ADMIN || actor.role === UserRole.TEACHER) {
      throw new ForbiddenException(
        'Chỉ Phụ huynh mới được bật Góc của bé trên thiết bị cá nhân. Trẻ ở lớp tự vào bằng mã lớp và tài khoản của bé.',
      );
    }

    if (actor.role === UserRole.PARENT) {
      const link = await this.prisma.parentChildLink.findUnique({
        where: { parentId_childId: { parentId: actor.userId, childId } },
      });
      if (!link) {
        throw new ForbiddenException('Phụ huynh chỉ được bật Góc của bé cho con được liên kết.');
      }
    }
  }
}
