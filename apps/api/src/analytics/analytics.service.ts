import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AssignmentStatus, DeviceType, PlaySessionStatus, Prisma, UserRole } from '@prisma/client';
import { AuthUser } from '../common/types/auth-user.type';
import { PrismaService } from '../prisma/prisma.service';
import { StartPlaySessionDto, SubmitAttemptDto } from './dto/analytics.dto';

function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  private resolveActingChildId(actor: AuthUser): string {
    if (actor.role !== UserRole.CHILD) {
      throw new ForbiddenException('Chỉ tài khoản học sinh mới được gửi lượt chơi.');
    }
    return actor.userId;
  }

  /**
   * Bắt đầu hoặc tiếp tục (resume) một phiên chơi IN_PROGRESS nếu trẻ tải lại trang giữa chừng.
   */
  async startOrResumeSession(actor: AuthUser, dto: StartPlaySessionDto) {
    const childId = this.resolveActingChildId(actor);
    const child = await this.prisma.childProfile.findUnique({ where: { userId: childId } });
    if (!child) throw new NotFoundException('Không tìm thấy hồ sơ trẻ.');

    const assignment = await this.prisma.gameAssignment.findUnique({
      where: { id: dto.assignmentId },
      include: {
        game: true,
        pack: {
          include: {
            questions: { orderBy: { orderIndex: 'asc' } },
          },
        },
      },
    });

    if (!assignment || !assignment.isActive || assignment.status !== AssignmentStatus.ACTIVE) {
      throw new NotFoundException('Trò chơi này hiện chưa mở hoặc đã được ẩn/lưu trữ.');
    }

    const authorizedForChild =
      assignment.childId === childId ||
      (assignment.classId !== null && assignment.classId === child.classId);
    if (!authorizedForChild) {
      throw new ForbiddenException('Trẻ không thuộc danh sách được giao trò chơi này.');
    }

    // Dùng advisory lock theo cặp (childId, assignmentId) để chống race condition (StrictMode / double-tap) tạo 2 phiên IN_PROGRESS trùng nhau
    const session = await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${childId}:${assignment.id}`}))`;

      // Khi bé bấm "Chơi lại": khép lại phiên IN_PROGRESS cũ (giữ nguyên lịch sử lượt trả lời) để mở phiên mới từ câu 1
      if (dto.forceRestart) {
        await tx.playSession.updateMany({
          where: {
            childId,
            assignmentId: assignment.id,
            status: PlaySessionStatus.IN_PROGRESS,
          },
          data: {
            status: PlaySessionStatus.COMPLETED,
            completedAt: new Date(),
          },
        });
      } else {
        const existing = await tx.playSession.findFirst({
          where: {
            childId,
            assignmentId: assignment.id,
            status: PlaySessionStatus.IN_PROGRESS,
          },
          include: {
            attempts: { where: { isCorrect: true }, select: { questionId: true } },
          },
          orderBy: [{ answeredCount: 'desc' }, { startedAt: 'desc' }],
        });

        if (existing) {
          // Đồng bộ lại totalQuestions nếu giáo viên vừa nạp hoặc bổ sung câu hỏi cho bộ đề mới tạo
          if (existing.totalQuestions !== assignment.pack.questions.length) {
            return tx.playSession.update({
              where: { id: existing.id },
              data: { totalQuestions: assignment.pack.questions.length },
              include: {
                attempts: { where: { isCorrect: true }, select: { questionId: true } },
              },
            });
          }
          return existing;
        }
      }

      return tx.playSession.create({
        data: {
          childId,
          assignmentId: assignment.id,
          deviceType: dto.deviceType ?? DeviceType.DESKTOP,
          totalQuestions: assignment.pack.questions.length,
          status: PlaySessionStatus.IN_PROGRESS,
        },
        include: {
          attempts: { where: { isCorrect: true }, select: { questionId: true } },
        },
      });
    });

    const answeredQuestionIds = Array.from(new Set(session.attempts.map((a) => a.questionId)));

    // Không gửi trường correctKey xuống client để tránh lộ đáp án trước khi trẻ trả lời
    return {
      child: {
        displayName: child.displayName,
        ageGroup: child.ageGroup,
      },
      session: {
        id: session.id,
        status: session.status,
        totalQuestions: session.totalQuestions,
        answeredCount: session.answeredCount,
        firstTryCorrectCount: session.firstTryCorrectCount,
        answeredQuestionIds,
      },
      game: {
        ...assignment.game,
        name: assignment.customTitle?.trim() || assignment.game.name,
      },
      assignment: {
        id: assignment.id,
        customTitle: assignment.customTitle,
        customCoverUrl: assignment.customCoverUrl,
        timeLimitSeconds: assignment.timeLimitSeconds,
      },
      packTitle: assignment.pack.title,
      questions: assignment.pack.questions.map((q) => ({
        id: q.id,
        orderIndex: q.orderIndex,
        promptText: q.promptText,
        promptImageUrl: q.promptImageUrl,
        audioUrl: q.audioUrl,
        options: q.optionsJson,
        metadata: q.metadataJson,
      })),
    };
  }

  /**
   * Ghi nhận 1 lần chọn đáp án có tính idempotent qua clientAttemptId (chống ghi đúp khi double-tap hoặc sync lại).
   * Cho phép trẻ chọn lại khi sai, đồng thời lưu trung thực số lần sai và độ chính xác lần đầu cho NCKH.
   */
  async submitAttempt(actor: AuthUser, sessionId: string, dto: SubmitAttemptDto) {
    const childId = this.resolveActingChildId(actor);

    const session = await this.prisma.playSession.findUnique({
      where: { id: sessionId },
      include: { assignment: true },
    });

    if (!session) throw new NotFoundException('Không tìm thấy phiên chơi.');
    if (session.childId !== childId) {
      throw new ForbiddenException('Không có quyền gửi đáp án cho phiên chơi của bé khác.');
    }

    // Kiểm tra idempotency: nếu clientAttemptId đã tồn tại, trả nguyên kết quả trước đó
    const existingAttempt = await this.prisma.questionAttempt.findUnique({
      where: { clientAttemptId: dto.clientAttemptId },
    });
    if (existingAttempt) {
      return {
        attemptId: existingAttempt.id,
        idempotentReplay: true,
        isCorrect: existingAttempt.isCorrect,
        attemptNumber: existingAttempt.attemptNumber,
        feedbackText: existingAttempt.isCorrect
          ? 'Đúng rồi! Bé giỏi quá!'
          : 'Ôi, chưa đúng rồi! Bé chọn lại nhé!',
      };
    }

    const question = await this.prisma.question.findUnique({ where: { id: dto.questionId } });
    if (!question || question.packId !== session.assignment.packId) {
      throw new BadRequestException('Câu hỏi không thuộc bộ đề của phiên chơi này.');
    }

    const priorAttempts = await this.prisma.questionAttempt.findMany({
      where: { sessionId: session.id, questionId: question.id },
      orderBy: { attemptNumber: 'asc' },
    });

    const alreadySolved = priorAttempts.some((a) => a.isCorrect);
    const attemptNumber = priorAttempts.length + 1;
    const isCorrect = question.correctKey === dto.selectedKey;

    const created = await this.prisma.questionAttempt.create({
      data: {
        clientAttemptId: dto.clientAttemptId,
        sessionId: session.id,
        questionId: question.id,
        attemptNumber,
        selectedKey: dto.selectedKey,
        isCorrect,
        responseTimeMs: dto.responseTimeMs,
      },
    });

    let answeredCount = session.answeredCount;
    let firstTryCorrectCount = session.firstTryCorrectCount;
    let status = session.status;

    if (isCorrect && !alreadySolved) {
      answeredCount += 1;
      if (attemptNumber === 1) {
        firstTryCorrectCount += 1;
      }
      const completed = answeredCount >= session.totalQuestions;
      status = completed ? PlaySessionStatus.COMPLETED : PlaySessionStatus.IN_PROGRESS;

      await this.prisma.playSession.update({
        where: { id: session.id },
        data: {
          answeredCount,
          firstTryCorrectCount,
          status,
          completedAt: completed ? new Date() : null,
        },
      });
    }

    return {
      attemptId: created.id,
      idempotentReplay: false,
      isCorrect,
      attemptNumber,
      answeredCount,
      totalQuestions: session.totalQuestions,
      sessionStatus: status,
      feedbackText: isCorrect ? 'Đúng rồi! Bé giỏi quá!' : 'Ôi, chưa đúng rồi! Bé chọn lại nhé!',
    };
  }

  private async getAuthorizedChildIds(actor: AuthUser, filterClassId?: string): Promise<string[]> {
    if (actor.role === UserRole.ADMIN) {
      const profiles = await this.prisma.childProfile.findMany({
        where: filterClassId ? { classId: filterClassId } : undefined,
        select: { userId: true },
      });
      return profiles.map((p) => p.userId);
    }

    if (actor.role === UserRole.TEACHER) {
      const classes = await this.prisma.classroom.findMany({
        where: {
          teacherId: actor.userId,
          ...(filterClassId ? { id: filterClassId } : {}),
        },
        select: { id: true },
      });
      const classIds = classes.map((c) => c.id);
      if (filterClassId && classIds.length === 0) {
        throw new ForbiddenException('Giáo viên không có quyền xem dữ liệu của lớp khác.');
      }
      const profiles = await this.prisma.childProfile.findMany({
        where: { classId: { in: classIds } },
        select: { userId: true },
      });
      return profiles.map((p) => p.userId);
    }

    if (actor.role === UserRole.CHILD) {
      return [actor.userId];
    }

    return [actor.userId];
  }

  /**
   * Trả dữ liệu "Nhật Ký Hành Trình" & "Bảng Xếp Hạng Thành Tích Thi Đấu" theo đúng phạm vi của Giáo viên / Phụ huynh.
   */
  async getJourneyReport(
    actor: AuthUser,
    filterClassId?: string,
    filterChildId?: string,
    filterAssignmentId?: string,
  ) {
    const allowedChildIds = await this.getAuthorizedChildIds(actor, filterClassId);

    if (filterChildId && !allowedChildIds.includes(filterChildId)) {
      throw new ForbiddenException('Bạn không có quyền xem hành trình của bé này.');
    }

    const targetIds = filterChildId ? [filterChildId] : allowedChildIds;

    const managedClasses =
      actor.role === UserRole.TEACHER
        ? await this.prisma.classroom.findMany({
            where: { teacherId: actor.userId },
            select: { id: true, name: true, joinCode: true },
            orderBy: { name: 'asc' },
          })
        : [];
    const managedClassIds = managedClasses.map((c) => c.id);

    const sessionWhere: Prisma.PlaySessionWhereInput = {
      childId: { in: targetIds },
      ...(filterAssignmentId ? { assignmentId: filterAssignmentId } : {}),
    };

    const [childProfiles, teacherAssignments, sessions, wrongAttempts, speedAgg] =
      await Promise.all([
        this.prisma.childProfile.findMany({
          where: { userId: { in: allowedChildIds } },
          include: {
            user: { select: { id: true, fullName: true } },
            classroom: { select: { id: true, name: true, joinCode: true } },
          },
          orderBy: { displayName: 'asc' },
        }),
        actor.role === UserRole.TEACHER
          ? this.prisma.gameAssignment.findMany({
              where: {
                classId: { in: filterClassId ? [filterClassId] : managedClassIds },
              },
              include: {
                game: { select: { id: true, key: true, name: true, iconKey: true } },
                classroom: { select: { id: true, name: true } },
                pack: { select: { _count: { select: { questions: true } } } },
              },
              orderBy: { createdAt: 'desc' },
            })
          : Promise.resolve([]),
        this.prisma.playSession.findMany({
          where: sessionWhere,
          include: {
            assignment: {
              include: {
                game: true,
                pack: { select: { _count: { select: { questions: true } } } },
              },
            },
            child: {
              select: {
                id: true,
                fullName: true,
                childProfile: {
                  select: {
                    studentCode: true,
                    displayName: true,
                    avatarKey: true,
                    classroom: { select: { name: true } },
                  },
                },
              },
            },
          },
          orderBy: { startedAt: 'desc' },
        }),
        this.prisma.questionAttempt.findMany({
          where: {
            isCorrect: false,
            session: sessionWhere,
          },
          include: {
            question: {
              select: {
                id: true,
                orderIndex: true,
                promptText: true,
                pack: { select: { title: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          take: 200,
        }),
        this.prisma.questionAttempt.findMany({
          where: {
            isCorrect: true,
            session: sessionWhere,
          },
          select: {
            responseTimeMs: true,
            session: { select: { childId: true } },
          },
          take: 2000,
        }),
      ]);

    const classMap = new Map<string, { id: string; name: string; joinCode: string }>();
    for (const cls of managedClasses) {
      classMap.set(cls.id, cls);
    }
    for (const cp of childProfiles) {
      if (cp.classroom) {
        classMap.set(cp.classroom.id, cp.classroom);
      }
    }

    const totalAnswered = sessions.reduce((acc, s) => acc + s.answeredCount, 0);
    const totalFirstTry = sessions.reduce((acc, s) => acc + s.firstTryCorrectCount, 0);
    const firstTryAccuracyPct =
      totalAnswered > 0 ? Math.round((totalFirstTry / totalAnswered) * 100) : 0;

    // Tính tốc độ trung bình (ms) cho từng bé
    const speedByChild = new Map<string, { sum: number; count: number }>();
    for (const att of speedAgg) {
      const cid = att.session.childId;
      const cur = speedByChild.get(cid) ?? { sum: 0, count: 0 };
      cur.sum += att.responseTimeMs;
      cur.count += 1;
      speedByChild.set(cid, cur);
    }

    // Bảng điểm thành tích thi đấu cuối buổi:
    // +10đ mỗi câu đúng lần đầu, +5đ mỗi câu đúng sau khi chọn lại, +20đ thưởng hoàn thành trọn trò chơi
    const leaderboardRows = childProfiles
      .filter((cp) => targetIds.includes(cp.userId))
      .map((cp) => {
        const childSessions = sessions.filter((s) => s.childId === cp.userId);
        // Lấy phiên tốt nhất trên mỗi trò chơi để tránh cày điểm trùng 1 bài
        const bestByAssignment = new Map<string, (typeof childSessions)[number]>();
        for (const s of childSessions) {
          const prev = bestByAssignment.get(s.assignmentId);
          if (
            !prev ||
            s.firstTryCorrectCount > prev.firstTryCorrectCount ||
            (s.firstTryCorrectCount === prev.firstTryCorrectCount &&
              s.answeredCount > prev.answeredCount)
          ) {
            bestByAssignment.set(s.assignmentId, s);
          }
        }
        const bests = Array.from(bestByAssignment.values());
        const answered = bests.reduce((acc, s) => acc + s.answeredCount, 0);
        const firstTry = bests.reduce((acc, s) => acc + s.firstTryCorrectCount, 0);
        const retryCorrect = Math.max(0, answered - firstTry);
        // Không thưởng hoàn thành cho phiên dở dang được đóng lại khi trẻ bấm chơi lại.
        const completedGames = bests.filter(
          (s) => s.status === PlaySessionStatus.COMPLETED && s.answeredCount >= s.totalQuestions,
        ).length;
        const totalScore = firstTry * 10 + retryCorrect * 5 + completedGames * 20;
        const accuracyPct = answered > 0 ? Math.round((firstTry / answered) * 100) : 0;
        const sp = speedByChild.get(cp.userId);
        const avgResponseTimeMs = sp && sp.count > 0 ? Math.round(sp.sum / sp.count) : null;

        return {
          childId: cp.userId,
          displayName: cp.displayName,
          fullName: cp.user.fullName,
          studentCode: cp.studentCode,
          avatarKey: cp.avatarKey,
          className: cp.classroom?.name ?? null,
          totalScore,
          totalAnswered: answered,
          firstTryCorrect: firstTry,
          firstTryAccuracyPct: accuracyPct,
          completedGames,
          avgResponseTimeMs,
        };
      })
      .sort((a, b) => {
        if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
        if (b.firstTryAccuracyPct !== a.firstTryAccuracyPct) {
          return b.firstTryAccuracyPct - a.firstTryAccuracyPct;
        }
        return (
          (a.avgResponseTimeMs ?? Number.MAX_SAFE_INTEGER) -
          (b.avgResponseTimeMs ?? Number.MAX_SAFE_INTEGER)
        );
      })
      .map((row, idx) => ({
        ...row,
        rank: idx + 1,
        rewardBadge:
          row.totalScore > 0 && idx === 0
            ? ('GOLD' as const)
            : row.totalScore > 0 && idx === 1
              ? ('SILVER' as const)
              : row.totalScore > 0 && idx === 2
                ? ('BRONZE' as const)
                : ('STAR' as const),
      }));

    // Gom nhóm & đếm số lần sai theo từng câu hỏi
    const mistakeMap = new Map<
      string,
      {
        questionId: string;
        packTitle: string;
        orderIndex: number;
        promptText: string;
        wrongCount: number;
        latestAt: number;
      }
    >();
    for (const attempt of wrongAttempts) {
      const existing = mistakeMap.get(attempt.question.id);
      if (existing) {
        existing.wrongCount += 1;
        existing.latestAt = Math.max(existing.latestAt, attempt.createdAt.getTime());
      } else {
        mistakeMap.set(attempt.question.id, {
          questionId: attempt.question.id,
          packTitle: attempt.question.pack.title,
          orderIndex: attempt.question.orderIndex,
          promptText: attempt.question.promptText,
          wrongCount: 1,
          latestAt: attempt.createdAt.getTime(),
        });
      }
    }
    const frequentMistakes = Array.from(mistakeMap.values())
      .sort((a, b) => b.wrongCount - a.wrongCount || b.latestAt - a.latestAt)
      .slice(0, 8)
      .map((item) => ({
        questionId: item.questionId,
        packTitle: item.packTitle,
        orderIndex: item.orderIndex,
        promptText: item.promptText,
        wrongCount: item.wrongCount,
      }));

    // Với CHILD (tài khoản Học sinh dùng chung với Phụ huynh): lấy đúng danh sách trò chơi đang mở của lớp bé
    const childOwnClassId = childProfiles[0]?.classId ?? null;
    const childClassAssignments =
      actor.role === UserRole.CHILD
        ? await this.prisma.gameAssignment.findMany({
            where: {
              status: AssignmentStatus.ACTIVE,
              isActive: true,
              game: { isComingSoon: false },
              OR: [
                { childId: actor.userId },
                ...(childOwnClassId ? [{ classId: childOwnClassId }] : []),
              ],
            },
            include: {
              game: { select: { id: true, key: true, name: true, iconKey: true } },
              classroom: { select: { id: true, name: true } },
              pack: { select: { _count: { select: { questions: true } } } },
            },
            orderBy: [{ game: { sortOrder: 'asc' } }, { createdAt: 'desc' }],
          })
        : [];

    // Cả Giáo viên và Học sinh/Phụ huynh đều xem tiến độ theo đúng danh sách trò chơi thực tế của lớp
    const gardenProgress =
      actor.role === UserRole.TEACHER
        ? teacherAssignments
            .filter((a) => !filterAssignmentId || a.id === filterAssignmentId)
            .map((a) => {
              const aSessions = sessions.filter((s) => s.assignmentId === a.id);
              const bestByChild = new Map<string, (typeof aSessions)[number]>();
              for (const s of aSessions) {
                const prev = bestByChild.get(s.childId);
                if (!prev || s.answeredCount > prev.answeredCount) {
                  bestByChild.set(s.childId, s);
                }
              }
              const childBests = Array.from(bestByChild.values());
              const latest = aSessions[0] ?? null;
              const avgCompleted =
                childBests.length > 0
                  ? Math.round(
                      childBests.reduce((acc, s) => acc + s.answeredCount, 0) /
                        Math.max(1, targetIds.length),
                    )
                  : 0;
              return {
                assignmentId: a.id,
                gameKey: a.game.key,
                iconKey: a.game.iconKey,
                gameName: a.customTitle?.trim() || a.game.name,
                className: a.classroom?.name ?? null,
                status: a.status,
                isComingSoon: false,
                completedQuestions: avgCompleted,
                totalQuestions: a.pack._count.questions,
                lastPlayedAt: latest?.completedAt ?? latest?.startedAt ?? null,
              };
            })
        : childClassAssignments.map((a) => {
            const aSessions = sessions.filter((s) => s.assignmentId === a.id);
            const inProgress =
              aSessions.find((s) => s.status === PlaySessionStatus.IN_PROGRESS) ?? null;
            const bestAnswered = aSessions.reduce((max, s) => Math.max(max, s.answeredCount), 0);
            const latest = aSessions[0] ?? null;
            const effectiveCompleted =
              inProgress && inProgress.answeredCount > 0 ? inProgress.answeredCount : bestAnswered;
            return {
              assignmentId: a.id,
              gameKey: a.game.key,
              iconKey: a.game.iconKey,
              gameName: a.customTitle?.trim() || a.game.name,
              className: a.classroom?.name ?? null,
              status: a.status,
              isComingSoon: false,
              completedQuestions: effectiveCompleted,
              totalQuestions: a.pack._count.questions,
              lastPlayedAt: latest?.completedAt ?? latest?.startedAt ?? null,
            };
          });

    return {
      summary: {
        childrenCount: targetIds.length,
        sessionsCount: sessions.length,
        totalAnswered,
        firstTryAccuracyPct,
      },
      classes: Array.from(classMap.values()),
      assignments: teacherAssignments.map((a) => ({
        id: a.id,
        title: a.customTitle?.trim() || a.game.name,
        classId: a.classroom?.id ?? null,
        className: a.classroom?.name ?? null,
        status: a.status,
      })),
      children: childProfiles.map((cp) => ({
        childId: cp.userId,
        displayName: cp.displayName,
        fullName: cp.user.fullName,
        studentCode: cp.studentCode,
        classId: cp.classId,
        className: cp.classroom?.name ?? null,
      })),
      leaderboard: leaderboardRows,
      gardens: gardenProgress,
      frequentMistakes,
    };
  }

  /**
   * Xuất CSV số liệu nghiên cứu khoa học cho Admin / Giáo viên.
   * Hỗ trợ cờ anonymize=true thay họ tên bằng student_code (HS-001) để bảo vệ danh tính trẻ.
   */
  async exportResearchCsv(
    actor: AuthUser,
    opts: { anonymize: boolean; classId?: string; childId?: string; assignmentId?: string },
  ): Promise<string> {
    if (actor.role !== UserRole.TEACHER) {
      throw new ForbiddenException('Chỉ Giáo viên được xuất báo cáo CSV tiến độ của lớp mình.');
    }

    const allowedChildIds = await this.getAuthorizedChildIds(actor, opts.classId);
    if (opts.childId && !allowedChildIds.includes(opts.childId)) {
      throw new ForbiddenException('Bạn không có quyền xuất dữ liệu của trẻ này.');
    }
    const targetIds = opts.childId ? [opts.childId] : allowedChildIds;

    const attempts = await this.prisma.questionAttempt.findMany({
      where: {
        session: {
          childId: { in: targetIds },
          ...(opts.assignmentId ? { assignmentId: opts.assignmentId } : {}),
        },
      } as Prisma.QuestionAttemptWhereInput,
      include: {
        question: { select: { orderIndex: true, promptText: true, correctKey: true } },
        session: {
          include: {
            assignment: { include: { game: { select: { key: true, name: true } } } },
            child: {
              select: {
                fullName: true,
                childProfile: {
                  select: {
                    studentCode: true,
                    displayName: true,
                    classroom: { select: { name: true } },
                  },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const headers = [
      'student_code',
      'student_name',
      'class_name',
      'game_key',
      'device_type',
      'question_order',
      'attempt_number',
      'selected_key',
      'correct_key',
      'is_correct',
      'response_time_ms',
      'created_at',
    ];

    const rows = attempts.map((a) => {
      const profile = a.session.child.childProfile;
      const studentCode = profile?.studentCode ?? 'UNKNOWN';
      const studentName = opts.anonymize ? studentCode : a.session.child.fullName;

      return [
        studentCode,
        studentName,
        profile?.classroom?.name ?? '',
        a.session.assignment.game.key,
        a.session.deviceType,
        a.question.orderIndex,
        a.attemptNumber,
        a.selectedKey,
        a.question.correctKey,
        a.isCorrect,
        a.responseTimeMs,
        a.createdAt.toISOString(),
      ]
        .map(escapeCsvCell)
        .join(',');
    });

    // Thêm UTF-8 BOM để Excel trên Windows/macOS mở tiếng Việt không bị lỗi font
    return `\uFEFF${headers.join(',')}\n${rows.join('\n')}\n`;
  }
}
