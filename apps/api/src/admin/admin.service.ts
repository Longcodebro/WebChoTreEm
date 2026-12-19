import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChildPinType, UserRole } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAdultUserDto,
  CreateChildUserDto,
  CreateClassroomDto,
  ParentChildLinkDto,
} from './dto/admin.dto';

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
    const exitPinHash = dto.exitPin ? await bcrypt.hash(dto.exitPin, 10) : null;

    const user = await this.prisma.user.create({
      data: {
        email,
        passwordHash,
        exitPinHash,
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

    return user;
  }

  async createChildUser(dto: CreateChildUserDto) {
    const pinType = dto.pinType ?? ChildPinType.NONE;
    if (pinType !== ChildPinType.NONE && !dto.pin) {
      throw new BadRequestException('Cần nhập giá trị pin khi bật chế độ PIN cho trẻ.');
    }

    if (dto.classId) {
      const cls = await this.prisma.classroom.findUnique({ where: { id: dto.classId } });
      if (!cls) throw new NotFoundException('Không tìm thấy lớp học được chọn.');
    }

    if (dto.parentIds && dto.parentIds.length > 0) {
      const parents = await this.prisma.user.findMany({
        where: { id: { in: dto.parentIds }, role: UserRole.PARENT },
      });
      if (parents.length !== dto.parentIds.length) {
        throw new BadRequestException('Một hoặc nhiều tài khoản phụ huynh không hợp lệ.');
      }
    }

    const studentCode = await this.generateStudentCode();
    const pinHash = dto.pin ? await bcrypt.hash(dto.pin, 10) : null;

    const child = await this.prisma.user.create({
      data: {
        role: UserRole.CHILD,
        fullName: dto.fullName.trim(),
        childProfile: {
          create: {
            studentCode,
            displayName: dto.displayName.trim(),
            avatarKey: dto.avatarKey ?? 'rabbit',
            pinType,
            pinHash,
            ageGroup: dto.ageGroup ?? '4-8',
            classId: dto.classId ?? null,
          },
        },
        childLinks:
          dto.parentIds && dto.parentIds.length > 0
            ? {
                create: dto.parentIds.map((parentId) => ({ parentId })),
              }
            : undefined,
      },
      select: {
        id: true,
        role: true,
        fullName: true,
        isActive: true,
        childProfile: {
          select: {
            studentCode: true,
            displayName: true,
            avatarKey: true,
            pinType: true,
            ageGroup: true,
            classId: true,
          },
        },
        childLinks: {
          select: { parentId: true },
        },
      },
    });

    return child;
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
            pinType: true,
            classId: true,
            classroom: { select: { id: true, name: true, joinCode: true } },
          },
        },
        childLinks: {
          select: {
            parent: { select: { id: true, fullName: true, email: true } },
          },
        },
        parentLinks: {
          select: {
            child: {
              select: {
                id: true,
                fullName: true,
                childProfile: { select: { studentCode: true, displayName: true } },
              },
            },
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

  async linkParentChild(dto: ParentChildLinkDto) {
    const [parent, child] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: dto.parentId } }),
      this.prisma.user.findUnique({ where: { id: dto.childId } }),
    ]);

    if (!parent || parent.role !== UserRole.PARENT) {
      throw new BadRequestException('Tài khoản phụ huynh không hợp lệ.');
    }
    if (!child || child.role !== UserRole.CHILD) {
      throw new BadRequestException('Tài khoản trẻ em không hợp lệ.');
    }

    return this.prisma.parentChildLink.upsert({
      where: {
        parentId_childId: { parentId: dto.parentId, childId: dto.childId },
      },
      update: {},
      create: {
        parentId: dto.parentId,
        childId: dto.childId,
      },
    });
  }

  async unlinkParentChild(dto: ParentChildLinkDto) {
    await this.prisma.parentChildLink.deleteMany({
      where: { parentId: dto.parentId, childId: dto.childId },
    });
    return { success: true };
  }
}
