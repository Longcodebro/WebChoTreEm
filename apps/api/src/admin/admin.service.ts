import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { CreateAdultUserDto, CreateChildUserDto, CreateClassroomDto } from './dto/admin.dto';

// Bộ ký tự không gây nhầm lẫn (bỏ 0, O, 1, I) cho mã lớp 6 ký tự
const SAFE_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  private generateJoinCode(length = 6): string {
    const bytes = crypto.randomBytes(length);
    let result = '';
    for (let i = 0; i < length; i += 1) {
      result += SAFE_CODE_ALPHABET[bytes[i] % SAFE_CODE_ALPHABET.length];
    }
    return result;
  }

  private async generateStudentCode(): Promise<string> {
    const count = await this.prisma.childProfile.count();
    for (let offset = 1; offset <= 1000; offset += 1) {
      const candidate = `HS-${String(count + offset).padStart(3, '0')}`;
      const exists = await this.prisma.childProfile.findUnique({
        where: { studentCode: candidate },
      });
      if (!exists) return candidate;
    }
    return `HS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  }

  async createAdultUser(dto: CreateAdultUserDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email này đã tồn tại trong hệ thống.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        email,
        passwordHash,
        role: dto.role,
        fullName: dto.fullName.trim(),
      },
      select: {
        id: true,
        email: true,
        role: true,
        fullName: true,
        isActive: true,
        createdAt: true,
      },
    });
  }

  async createChildUser(dto: CreateChildUserDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('Email này đã tồn tại trong hệ thống.');
    }

    if (dto.classId) {
      const cls = await this.prisma.classroom.findUnique({ where: { id: dto.classId } });
      if (!cls) throw new NotFoundException('Không tìm thấy lớp học được chọn.');
    }

    const studentCode = await this.generateStudentCode();
    const passwordHash = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        email,
        passwordHash,
        role: UserRole.CHILD,
        fullName: dto.fullName.trim(),
        childProfile: {
          create: {
            studentCode,
            displayName: dto.displayName.trim(),
            avatarKey: dto.avatarKey ?? 'rabbit',
            ageGroup: dto.ageGroup ?? '4-8',
            classId: dto.classId ?? null,
          },
        },
      },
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
            ageGroup: true,
            classId: true,
          },
        },
      },
    });
  }

  async listUsers(role?: UserRole) {
    return this.prisma.user.findMany({
      where: role ? { role } : undefined,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        fullName: true,
        isActive: true,
        createdAt: true,
        childProfile: {
          select: {
            studentCode: true,
            displayName: true,
            avatarKey: true,
            classId: true,
            classroom: { select: { id: true, name: true, joinCode: true } },
          },
        },
      },
    });
  }

  async toggleUserStatus(userId: string, isActive: boolean) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) throw new NotFoundException('Không tìm thấy tài khoản.');

    return this.prisma.user.update({
      where: { id: userId },
      data: { isActive },
      select: { id: true, role: true, fullName: true, isActive: true },
    });
  }

  async createClassroom(dto: CreateClassroomDto) {
    const teacher = await this.prisma.user.findUnique({ where: { id: dto.teacherId } });
    if (!teacher || teacher.role !== UserRole.TEACHER) {
      throw new BadRequestException('Người quản lý lớp phải là tài khoản GIÁO VIÊN hợp lệ.');
    }

    let joinCode = dto.joinCode?.trim().toUpperCase() || this.generateJoinCode();
    const conflict = await this.prisma.classroom.findUnique({ where: { joinCode } });
    if (conflict) {
      if (dto.joinCode) {
        throw new ConflictException('Mã lớp này đã tồn tại.');
      }
      joinCode = this.generateJoinCode(6);
    }

    return this.prisma.classroom.create({
      data: {
        name: dto.name.trim(),
        joinCode,
        teacherId: dto.teacherId,
      },
      include: {
        teacher: { select: { id: true, fullName: true, email: true } },
      },
    });
  }

  async listClassrooms() {
    return this.prisma.classroom.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        teacher: { select: { id: true, fullName: true, email: true } },
        _count: { select: { children: true, assignments: true } },
      },
    });
  }

  async assignChildToClass(classId: string, childId: string) {
    const [cls, profile] = await Promise.all([
      this.prisma.classroom.findUnique({ where: { id: classId } }),
      this.prisma.childProfile.findUnique({ where: { userId: childId } }),
    ]);

    if (!cls) throw new NotFoundException('Không tìm thấy lớp học.');
    if (!profile) throw new NotFoundException('Không tìm thấy hồ sơ trẻ em.');

    return this.prisma.childProfile.update({
      where: { userId: childId },
      data: { classId },
      select: { userId: true, studentCode: true, displayName: true, classId: true },
    });
  }
}
