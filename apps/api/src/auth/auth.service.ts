import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma, User, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { AuthUser } from '../common/types/auth-user.type';
import { PrismaService } from '../prisma/prisma.service';
import { AdultLoginDto, ChangePasswordDto, UpdateChildSettingsDto } from './dto/auth.dto';

export interface TokenPairResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    role: UserRole;
    fullName: string;
    email: string | null;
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
    opts: { familyId?: string } = {},
  ): Promise<TokenPairResponse> {
    const familyId = opts.familyId ?? crypto.randomUUID();

    const accessPayload = {
      sub: user.id,
      role: user.role,
      fullName: user.fullName,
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
      },
    };
  }

  /**
   * Đăng nhập thống nhất bằng Email + Mật khẩu cho cả 3 vai trò:
   * CHILD (tài khoản Học sinh dùng chung với Phụ huynh), TEACHER và ADMIN.
   */
  async login(dto: AdultLoginDto): Promise<TokenPairResponse> {
    const email = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({ where: { email } });

    if (!user || !user.isActive || !user.passwordHash) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng.');
    }

    const matched = await bcrypt.compare(dto.password, user.passwordHash);
    if (!matched) {
      throw new UnauthorizedException('Email hoặc mật khẩu không đúng.');
    }

    return this.issueTokens(user);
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

    return this.issueTokens(stored.user, { familyId: stored.familyId });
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
            settingsJson: true,
            classroom: { select: { id: true, name: true } },
          },
        },
      },
    });
    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản.');
    }
    return user;
  }

  /**
   * Cập nhật hồ sơ bé (biệt danh, hình đại diện) và cấu hình cài đặt cá nhân hóa (cỡ chữ, giọng đọc, âm thanh...) lưu theo tài khoản trên DB.
   */
  async updateChildSettings(actor: AuthUser, dto: UpdateChildSettingsDto) {
    const existing = await this.prisma.childProfile.findUnique({
      where: { userId: actor.userId },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy hồ sơ học sinh.');
    }

    const prevSettings =
      existing.settingsJson && typeof existing.settingsJson === 'object'
        ? (existing.settingsJson as Record<string, unknown>)
        : {};

    const mergedSettings = dto.settings
      ? ({ ...prevSettings, ...dto.settings } as Prisma.InputJsonValue)
      : undefined;

    const updated = await this.prisma.childProfile.update({
      where: { userId: actor.userId },
      data: {
        ...(dto.displayName !== undefined ? { displayName: dto.displayName.trim() } : {}),
        ...(dto.avatarKey !== undefined ? { avatarKey: dto.avatarKey.trim() } : {}),
        ...(mergedSettings !== undefined ? { settingsJson: mergedSettings } : {}),
      },
      select: {
        userId: true,
        studentCode: true,
        displayName: true,
        avatarKey: true,
        classId: true,
        settingsJson: true,
      },
    });

    return updated;
  }

  async changePassword(actor: AuthUser, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: actor.userId } });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Không tìm thấy thông tin xác thực của tài khoản.');
    }

    const matched = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!matched) {
      throw new BadRequestException('Mật khẩu hiện tại chưa đúng.');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException('Mật khẩu mới cần khác với mật khẩu hiện tại.');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, 10);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash },
    });

    return { success: true };
  }
}
