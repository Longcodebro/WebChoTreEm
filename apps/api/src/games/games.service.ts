import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AssignmentStatus, Prisma, ProgressionType, UserRole } from '@prisma/client';
import { AuthUser } from '../common/types/auth-user.type';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateGameAssignmentDto,
  CreateGameTemplateDto,
  DuplicateGameAssignmentDto,
  UpdateGameAssignmentDto,
  UpdateGameTemplateDto,
} from './dto/games.dto';

@Injectable()
export class GamesService {
  constructor(private readonly prisma: PrismaService) {}

  async listGames() {
    return this.prisma.game.findMany({
      orderBy: { sortOrder: 'asc' },
    });
  }

  async createGameTemplate(dto: CreateGameTemplateDto) {
    const key = dto.key.trim().toLowerCase();
    const existing = await this.prisma.game.findUnique({ where: { key } });
    if (existing) {
      throw new ConflictException(`Mã trò chơi "${key}" đã tồn tại.`);
    }

    const total = await this.prisma.game.count();
    return this.prisma.game.create({
      data: {
        key,
        name: dto.name.trim(),
        subtitle: dto.subtitle.trim(),
        iconKey: dto.iconKey?.trim() || 'sparkles',
        progressionType: dto.progressionType ?? ProgressionType.LINEAR,
        isComingSoon: dto.isComingSoon ?? false,
        sortOrder: dto.sortOrder ?? total + 1,
      },
    });
  }

  async updateGameTemplate(gameId: string, dto: UpdateGameTemplateDto) {
    const existing = await this.prisma.game.findUnique({ where: { id: gameId } });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy trò chơi.');
    }

    return this.prisma.game.update({
      where: { id: gameId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.subtitle !== undefined ? { subtitle: dto.subtitle.trim() } : {}),
        ...(dto.iconKey !== undefined ? { iconKey: dto.iconKey.trim() } : {}),
        ...(dto.progressionType !== undefined ? { progressionType: dto.progressionType } : {}),
        ...(dto.isComingSoon !== undefined ? { isComingSoon: dto.isComingSoon } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
  }

  async deleteGameTemplate(gameId: string) {
    const existing = await this.prisma.game.findUnique({
      where: { id: gameId },
      include: { _count: { select: { assignments: true } } },
    });
    if (!existing) {
      throw new NotFoundException('Không tìm thấy trò chơi.');
    }
    if (['safe_garden', 'egg_picker', 'care_garden'].includes(existing.key)) {
      throw new BadRequestException(
        'Không thể xóa 3 khung trò chơi cốt lõi của hệ thống (Bong bóng, Gắp trứng, Trồng cây).',
      );
    }
    if (existing._count.assignments > 0) {
      throw new BadRequestException(
        'Khung trò chơi này đang được giao cho lớp học, vui lòng xóa trò chơi của lớp trước.',
      );
    }
    await this.prisma.game.delete({ where: { id: gameId } });
    return { deleted: true, id: gameId };
  }

  private formatAssignment(
    a: {
      id: string;
      gameId: string;
      packId: string;
      classId: string | null;
      childId: string | null;
      customTitle: string | null;
      customCoverUrl: string | null;
      timeLimitSeconds: number | null;
      status: AssignmentStatus;
      isActive: boolean;
      createdAt: Date;
      game: { id: string; key: string; name: string; subtitle: string; iconKey: string };
      pack: {
        id: string;
        title: string;
        topic: string;
        isShared: boolean;
        createdById: string | null;
        _count: { questions: number };
      };
      classroom: { id: string; name: string; joinCode: string } | null;
      _count?: { sessions: number };
    },
    actorUserId: string,
  ) {
    return {
      ...a,
      displayTitle: a.customTitle?.trim() || a.game.name,
      pack: {
        ...a.pack,
        canEdit: a.pack.createdById === actorUserId,
      },
    };
  }

  async listAssignments(actor: AuthUser, filterClassId?: string, status?: AssignmentStatus) {
    const classes = await this.prisma.classroom.findMany({
      where: {
        teacherId: actor.userId,
        ...(filterClassId ? { id: filterClassId } : {}),
      },
      select: { id: true },
    });
    const classIds = classes.map((c) => c.id);
    if (filterClassId && classIds.length === 0) {
      throw new ForbiddenException('Giáo viên chỉ được xem trò chơi của lớp mình quản lý.');
    }

    const rows = await this.prisma.gameAssignment.findMany({
      where: {
        classId: { in: classIds },
        ...(status ? { status } : {}),
      },
      include: {
        game: { select: { id: true, key: true, name: true, subtitle: true, iconKey: true } },
        pack: {
          select: {
            id: true,
            title: true,
            topic: true,
            isShared: true,
            createdById: true,
            _count: { select: { questions: true } },
          },
        },
        classroom: { select: { id: true, name: true, joinCode: true } },
        _count: { select: { sessions: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return rows.map((r) => this.formatAssignment(r, actor.userId));
  }

  async createAssignment(actor: AuthUser, dto: CreateGameAssignmentDto) {
    if (!dto.classId && !dto.childId) {
      throw new BadRequestException('Cần chọn lớp học (classId) hoặc trẻ cụ thể (childId).');
    }

    const game = await this.prisma.game.findUnique({ where: { id: dto.gameId } });
    if (!game) throw new NotFoundException('Không tìm thấy khung trò chơi.');
    if (game.isComingSoon) {
      throw new BadRequestException('Khung trò chơi này đang ở trạng thái Sắp mở, chưa thể tạo.');
    }

    if (dto.classId) {
      const cls = await this.prisma.classroom.findUnique({ where: { id: dto.classId } });
      if (!cls || cls.teacherId !== actor.userId) {
        throw new ForbiddenException('Giáo viên chỉ được tạo trò chơi cho lớp mình quản lý.');
      }
    }
    if (dto.childId) {
      const child = await this.prisma.childProfile.findUnique({
        where: { userId: dto.childId },
        include: { classroom: true },
      });
      if (!child?.classroom || child.classroom.teacherId !== actor.userId) {
        throw new ForbiddenException('Giáo viên chỉ được tạo trò chơi cho trẻ thuộc lớp mình.');
      }
    }

    // Nếu giáo viên không chọn bộ câu hỏi sẵn -> tự tạo bộ câu hỏi riêng cho trò chơi mới này
    let resolvedPackId = dto.packId;
    if (resolvedPackId) {
      const pack = await this.prisma.questionPack.findUnique({ where: { id: resolvedPackId } });
      if (!pack) throw new NotFoundException('Không tìm thấy bộ câu hỏi.');
      if (!pack.isShared && pack.createdById !== actor.userId) {
        throw new ForbiddenException(
          'Giáo viên chỉ được dùng bộ câu hỏi dùng chung hoặc của mình.',
        );
      }
    } else {
      const newPack = await this.prisma.questionPack.create({
        data: {
          title: dto.customTitle?.trim() || `${game.name} — Bộ đề mới`,
          topic: game.name,
          ageGroup: '3-6',
          isShared: false,
          createdById: actor.userId,
        },
      });
      resolvedPackId = newPack.id;
    }

    const status = dto.status ?? AssignmentStatus.ACTIVE;

    // Không tắt các trò chơi khác cùng khung gameId để 1 lớp có thể tạo/nhân bản nhiều trò chơi thi đấu song song
    const created = await this.prisma.gameAssignment.create({
      data: {
        gameId: dto.gameId,
        packId: resolvedPackId,
        classId: dto.classId ?? null,
        childId: dto.childId ?? null,
        assignedById: actor.userId,
        customTitle: dto.customTitle?.trim() || null,
        customCoverUrl: dto.customCoverUrl?.trim() || null,
        timeLimitSeconds: dto.timeLimitSeconds ?? null,
        status,
        isActive: status === AssignmentStatus.ACTIVE,
      },
      include: {
        game: { select: { id: true, key: true, name: true, subtitle: true, iconKey: true } },
        pack: {
          select: {
            id: true,
            title: true,
            topic: true,
            isShared: true,
            createdById: true,
            _count: { select: { questions: true } },
          },
        },
        classroom: { select: { id: true, name: true, joinCode: true } },
        _count: { select: { sessions: true } },
      },
    });

    return this.formatAssignment(created, actor.userId);
  }

  private async assertTeacherOwnsAssignment(actor: AuthUser, assignmentId: string) {
    const assignment = await this.prisma.gameAssignment.findUnique({
      where: { id: assignmentId },
      include: {
        classroom: true,
        game: true,
        pack: { include: { questions: { orderBy: { orderIndex: 'asc' } } } },
      },
    });
    if (!assignment) {
      throw new NotFoundException('Không tìm thấy trò chơi của lớp.');
    }
    const ownsClass = assignment.classroom && assignment.classroom.teacherId === actor.userId;
    const ownsCreator = assignment.assignedById === actor.userId;
    if (!ownsClass && !ownsCreator) {
      throw new ForbiddenException('Giáo viên chỉ được quản lý trò chơi của lớp mình phụ trách.');
    }
    return assignment;
  }

  /**
   * Nhân bản 1 trò chơi kèm toàn bộ câu hỏi thành 1 phiên bản mới độc lập (cùng lớp hoặc lớp khác của giáo viên).
   */
  async duplicateAssignment(
    actor: AuthUser,
    assignmentId: string,
    dto: DuplicateGameAssignmentDto,
  ) {
    const source = await this.assertTeacherOwnsAssignment(actor, assignmentId);
    const targetClassId = dto.classId ?? source.classId;
    if (targetClassId) {
      const cls = await this.prisma.classroom.findUnique({ where: { id: targetClassId } });
      if (!cls || cls.teacherId !== actor.userId) {
        throw new ForbiddenException(
          'Giáo viên chỉ được nhân bản trò chơi vào lớp mình phụ trách.',
        );
      }
    }

    const baseTitle = source.customTitle?.trim() || source.game.name;
    const nextTitle = dto.customTitle?.trim() || `${baseTitle} (Bản sao)`;

    const clonedPack = await this.prisma.questionPack.create({
      data: {
        title: `${nextTitle} — Câu hỏi`,
        topic: source.pack.topic,
        ageGroup: source.pack.ageGroup,
        isShared: false,
        createdById: actor.userId,
        questions: {
          create: source.pack.questions.map((q) => ({
            orderIndex: q.orderIndex,
            promptText: q.promptText,
            promptImageUrl: q.promptImageUrl,
            audioUrl: q.audioUrl,
            optionsJson: q.optionsJson as Prisma.InputJsonValue,
            correctKey: q.correctKey,
            metadataJson: (q.metadataJson ?? {}) as Prisma.InputJsonValue,
          })),
        },
      },
    });

    const duplicated = await this.prisma.gameAssignment.create({
      data: {
        gameId: source.gameId,
        packId: clonedPack.id,
        classId: targetClassId,
        childId: targetClassId ? null : source.childId,
        assignedById: actor.userId,
        customTitle: nextTitle,
        customCoverUrl: source.customCoverUrl,
        timeLimitSeconds:
          dto.timeLimitSeconds !== undefined ? dto.timeLimitSeconds : source.timeLimitSeconds,
        status: AssignmentStatus.ACTIVE,
        isActive: true,
      },
      include: {
        game: { select: { id: true, key: true, name: true, subtitle: true, iconKey: true } },
        pack: {
          select: {
            id: true,
            title: true,
            topic: true,
            isShared: true,
            createdById: true,
            _count: { select: { questions: true } },
          },
        },
        classroom: { select: { id: true, name: true, joinCode: true } },
        _count: { select: { sessions: true } },
      },
    });

    return this.formatAssignment(duplicated, actor.userId);
  }

  /**
   * Tách bộ đề mẫu dùng chung thành bộ đề riêng của trò chơi này để giáo viên tự do thêm/sửa/xóa câu hỏi.
   */
  async detachPackForEditing(actor: AuthUser, assignmentId: string) {
    const source = await this.assertTeacherOwnsAssignment(actor, assignmentId);
    if (source.pack.createdById === actor.userId) {
      return { packId: source.packId, alreadyEditable: true };
    }

    const baseTitle = source.customTitle?.trim() || source.game.name;
    const clonedPack = await this.prisma.questionPack.create({
      data: {
        title: `${baseTitle} (${source.classroom?.name ?? 'Lớp của tôi'})`,
        topic: source.pack.topic,
        ageGroup: source.pack.ageGroup,
        isShared: false,
        createdById: actor.userId,
        questions: {
          create: source.pack.questions.map((q) => ({
            orderIndex: q.orderIndex,
            promptText: q.promptText,
            promptImageUrl: q.promptImageUrl,
            audioUrl: q.audioUrl,
            optionsJson: q.optionsJson as Prisma.InputJsonValue,
            correctKey: q.correctKey,
            metadataJson: (q.metadataJson ?? {}) as Prisma.InputJsonValue,
          })),
        },
      },
    });

    await this.prisma.gameAssignment.update({
      where: { id: source.id },
      data: { packId: clonedPack.id },
    });

    return { packId: clonedPack.id, alreadyEditable: false };
  }

  async updateAssignment(actor: AuthUser, assignmentId: string, dto: UpdateGameAssignmentDto) {
    await this.assertTeacherOwnsAssignment(actor, assignmentId);

    if (dto.gameId) {
      const game = await this.prisma.game.findUnique({ where: { id: dto.gameId } });
      if (!game) throw new NotFoundException('Không tìm thấy lõi trò chơi.');
    }

    if (dto.packId) {
      const pack = await this.prisma.questionPack.findUnique({ where: { id: dto.packId } });
      if (!pack) throw new NotFoundException('Không tìm thấy bộ câu hỏi.');
      if (!pack.isShared && pack.createdById !== actor.userId) {
        throw new ForbiddenException('Bạn không có quyền gán bộ câu hỏi riêng của giáo viên khác.');
      }
    }

    let nextStatus = dto.status;
    let nextIsActive = dto.isActive;
    if (nextStatus !== undefined) {
      nextIsActive = nextStatus === AssignmentStatus.ACTIVE;
    } else if (nextIsActive !== undefined) {
      nextStatus = nextIsActive ? AssignmentStatus.ACTIVE : AssignmentStatus.HIDDEN;
    }

    const updated = await this.prisma.gameAssignment.update({
      where: { id: assignmentId },
      data: {
        ...(dto.gameId !== undefined ? { gameId: dto.gameId } : {}),
        ...(dto.packId !== undefined ? { packId: dto.packId } : {}),
        ...(dto.customTitle !== undefined ? { customTitle: dto.customTitle?.trim() || null } : {}),
        ...(dto.customCoverUrl !== undefined
          ? { customCoverUrl: dto.customCoverUrl?.trim() || null }
          : {}),
        ...(dto.timeLimitSeconds !== undefined ? { timeLimitSeconds: dto.timeLimitSeconds } : {}),
        ...(nextStatus !== undefined ? { status: nextStatus } : {}),
        ...(nextIsActive !== undefined ? { isActive: nextIsActive } : {}),
      },
      include: {
        game: { select: { id: true, key: true, name: true, subtitle: true, iconKey: true } },
        pack: {
          select: {
            id: true,
            title: true,
            topic: true,
            isShared: true,
            createdById: true,
            _count: { select: { questions: true } },
          },
        },
        classroom: { select: { id: true, name: true, joinCode: true } },
        _count: { select: { sessions: true } },
      },
    });

    return this.formatAssignment(updated, actor.userId);
  }

  async deleteAssignment(actor: AuthUser, assignmentId: string) {
    await this.assertTeacherOwnsAssignment(actor, assignmentId);
    await this.prisma.gameAssignment.delete({
      where: { id: assignmentId },
    });
    return { deletedId: assignmentId };
  }

  /**
   * Trả dữ liệu Trang chủ "Vườn Quyền Của Bé" cho bé đang chơi:
   * hiển thị ĐẦY ĐỦ tất cả các trò chơi (kể cả trò nhân bản/đổi tên/đổi ảnh) đang ở trạng thái ACTIVE của lớp bé.
   */
  async getMyPlayHub(actor: AuthUser) {
    if (actor.role !== UserRole.CHILD) {
      throw new ForbiddenException('Chỉ tài khoản học sinh mới mở được Play Hub.');
    }
    const childId = actor.userId;

    const child = await this.prisma.childProfile.findUnique({
      where: { userId: childId },
      include: { classroom: { select: { id: true, name: true, joinCode: true } } },
    });
    if (!child) {
      throw new NotFoundException('Không tìm thấy hồ sơ bé.');
    }

    const [games, assignments] = await Promise.all([
      this.prisma.game.findMany({ orderBy: { sortOrder: 'asc' } }),
      this.prisma.gameAssignment.findMany({
        where: {
          status: AssignmentStatus.ACTIVE,
          isActive: true,
          game: { isComingSoon: false },
          OR: [{ childId }, ...(child.classId ? [{ classId: child.classId }] : [])],
        },
        include: {
          game: true,
          pack: { select: { id: true, title: true, _count: { select: { questions: true } } } },
          sessions: {
            where: { childId },
            orderBy: [{ startedAt: 'desc' }],
            include: {
              attempts: {
                orderBy: { createdAt: 'desc' },
                take: 1,
                select: { createdAt: true },
              },
            },
          },
        },
        orderBy: [{ game: { sortOrder: 'asc' } }, { createdAt: 'desc' }],
      }),
    ]);

    const activeCards = assignments.map((a) => {
      const totalQ = a.pack._count.questions;
      const inProgress = a.sessions.find((s) => s.status === 'IN_PROGRESS') ?? null;
      const bestAnswered = a.sessions.reduce((max, s) => Math.max(max, s.answeredCount), 0);
      const latestSession = a.sessions[0] ?? null;
      const latestAttemptAt = latestSession?.attempts[0]?.createdAt ?? null;
      const lastPlayedAt =
        latestSession?.completedAt ?? latestAttemptAt ?? latestSession?.startedAt ?? null;

      // Nếu bé đang chơi dở lượt mới (answeredCount > 0) thì hiện tiến độ lượt mới; nếu chưa làm câu nào ở lượt mới mà từng hoàn thành 100% thì giữ nguyên 5 sao để hiện nút "Chơi lại"
      const effectiveAnswered =
        inProgress && inProgress.answeredCount > 0 ? inProgress.answeredCount : bestAnswered;

      return {
        gameId: a.id,
        templateGameId: a.gameId,
        key: a.game.key,
        name: a.customTitle?.trim() || a.game.name,
        subtitle: a.game.subtitle,
        iconKey: a.game.iconKey,
        coverUrl: a.customCoverUrl || null,
        timeLimitSeconds: a.timeLimitSeconds ?? null,
        progressionType: a.game.progressionType,
        isComingSoon: false,
        assignmentId: a.id,
        totalQuestions: totalQ,
        answeredCount: effectiveAnswered,
        sessionStatus: (inProgress ?? latestSession)?.status ?? null,
        lastPlayedAt,
      };
    });

    const upcomingCards = games
      .filter((g) => g.isComingSoon)
      .map((g) => ({
        gameId: g.id,
        templateGameId: g.id,
        key: g.key,
        name: g.name,
        subtitle: g.subtitle,
        iconKey: g.iconKey,
        coverUrl: null,
        timeLimitSeconds: null,
        progressionType: g.progressionType,
        isComingSoon: true,
        assignmentId: null,
        totalQuestions: 30,
        answeredCount: 0,
        sessionStatus: null,
        lastPlayedAt: null,
      }));

    return {
      child: {
        childId: child.userId,
        displayName: child.displayName,
        avatarKey: child.avatarKey,
        className: child.classroom?.name ?? null,
      },
      gardens: [...activeCards, ...upcomingCards],
    };
  }
}
