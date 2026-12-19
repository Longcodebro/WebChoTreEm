import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AuthUser } from '../common/types/auth-user.type';
import { PrismaService } from '../prisma/prisma.service';
import {
  BulkImportQuestionsDto,
  CreateQuestionPackDto,
  UpsertQuestionItemDto,
} from './dto/questions.dto';

@Injectable()
export class QuestionsService {
  constructor(private readonly prisma: PrismaService) {}

  async listPacks(actor: AuthUser) {
    const where: Prisma.QuestionPackWhereInput = {
      OR: [{ isShared: true }, { createdById: actor.userId }],
    };

    const packs = await this.prisma.questionPack.findMany({
      where,
      orderBy: [{ isShared: 'asc' }, { createdAt: 'desc' }],
      include: {
        _count: { select: { questions: true } },
      },
    });

    return packs.map((p) => ({
      ...p,
      canEdit: p.createdById === actor.userId,
    }));
  }

  async getPackWithQuestions(actor: AuthUser, packId: string) {
    const pack = await this.prisma.questionPack.findUnique({
      where: { id: packId },
      include: {
        questions: { orderBy: { orderIndex: 'asc' } },
      },
    });

    if (!pack) throw new NotFoundException('Không tìm thấy bộ câu hỏi.');
    if (!pack.isShared && pack.createdById !== actor.userId) {
      throw new ForbiddenException('Bạn không có quyền xem bộ câu hỏi này.');
    }

    return {
      ...pack,
      canEdit: pack.createdById === actor.userId,
    };
  }

  async createPack(actor: AuthUser, dto: CreateQuestionPackDto) {
    const created = await this.prisma.questionPack.create({
      data: {
        title: dto.title.trim(),
        topic: dto.topic.trim(),
        ageGroup: dto.ageGroup ?? '3-6',
        isShared: false,
        createdById: actor.userId,
      },
      include: {
        _count: { select: { questions: true } },
      },
    });
    return { ...created, canEdit: true };
  }

  /**
   * Nhân bản 1 bộ câu hỏi mẫu (isShared) hoặc bộ có sẵn thành bản riêng của Giáo viên để tùy biến cho từng lớp.
   */
  async clonePackForTeacher(actor: AuthUser, sourcePackId: string, customTitle?: string) {
    const source = await this.prisma.questionPack.findUnique({
      where: { id: sourcePackId },
      include: { questions: { orderBy: { orderIndex: 'asc' } } },
    });
    if (!source) throw new NotFoundException('Không tìm thấy bộ câu hỏi gốc.');
    if (!source.isShared && source.createdById !== actor.userId) {
      throw new ForbiddenException('Bạn không có quyền nhân bản bộ câu hỏi này.');
    }

    const title = customTitle?.trim() || `${source.title} (Bản lớp của tôi)`;
    const cloned = await this.prisma.questionPack.create({
      data: {
        title,
        topic: source.topic,
        ageGroup: source.ageGroup,
        isShared: false,
        createdById: actor.userId,
        questions: {
          create: source.questions.map((q) => ({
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
      include: {
        _count: { select: { questions: true } },
      },
    });

    return { ...cloned, canEdit: true };
  }

  private validateQuestionItem(item: UpsertQuestionItemDto): void {
    const optionKeys = new Set(item.options.map((o) => o.key));
    if (optionKeys.size !== item.options.length) {
      throw new BadRequestException(`Câu ${item.orderIndex} bị trùng khóa đáp án (A/B/C).`);
    }
    if (!optionKeys.has(item.correctKey)) {
      throw new BadRequestException(
        `Câu ${item.orderIndex} có đáp án đúng (${item.correctKey}) không nằm trong danh sách lựa chọn.`,
      );
    }
  }

  private async assertCanEditPack(actor: AuthUser, packId: string): Promise<void> {
    const pack = await this.prisma.questionPack.findUnique({ where: { id: packId } });
    if (!pack) throw new NotFoundException('Không tìm thấy bộ câu hỏi.');
    if (pack.createdById !== actor.userId) {
      throw new ForbiddenException(
        'Bộ mẫu dùng chung chỉ xem; hãy bấm "Tạo bản riêng cho lớp" để chỉnh sửa câu hỏi.',
      );
    }
  }

  async upsertQuestion(actor: AuthUser, packId: string, dto: UpsertQuestionItemDto) {
    await this.assertCanEditPack(actor, packId);
    this.validateQuestionItem(dto);

    return this.prisma.question.upsert({
      where: {
        packId_orderIndex: { packId, orderIndex: dto.orderIndex },
      },
      update: {
        promptText: dto.promptText.trim(),
        promptImageUrl: dto.promptImageUrl ?? null,
        audioUrl: dto.audioUrl ?? null,
        optionsJson: dto.options as unknown as Prisma.InputJsonValue,
        correctKey: dto.correctKey,
        metadataJson: (dto.metadata ?? {}) as Prisma.InputJsonValue,
      },
      create: {
        packId,
        orderIndex: dto.orderIndex,
        promptText: dto.promptText.trim(),
        promptImageUrl: dto.promptImageUrl ?? null,
        audioUrl: dto.audioUrl ?? null,
        optionsJson: dto.options as unknown as Prisma.InputJsonValue,
        correctKey: dto.correctKey,
        metadataJson: (dto.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  async bulkImportQuestions(actor: AuthUser, packId: string, dto: BulkImportQuestionsDto) {
    await this.assertCanEditPack(actor, packId);

    for (const item of dto.questions) {
      this.validateQuestionItem(item);
    }

    const results = await this.prisma.$transaction(
      dto.questions.map((item) =>
        this.prisma.question.upsert({
          where: {
            packId_orderIndex: { packId, orderIndex: item.orderIndex },
          },
          update: {
            promptText: item.promptText.trim(),
            promptImageUrl: item.promptImageUrl ?? null,
            audioUrl: item.audioUrl ?? null,
            optionsJson: item.options as unknown as Prisma.InputJsonValue,
            correctKey: item.correctKey,
            metadataJson: (item.metadata ?? {}) as Prisma.InputJsonValue,
          },
          create: {
            packId,
            orderIndex: item.orderIndex,
            promptText: item.promptText.trim(),
            promptImageUrl: item.promptImageUrl ?? null,
            audioUrl: item.audioUrl ?? null,
            optionsJson: item.options as unknown as Prisma.InputJsonValue,
            correctKey: item.correctKey,
            metadataJson: (item.metadata ?? {}) as Prisma.InputJsonValue,
          },
        }),
      ),
    );

    return { importedCount: results.length };
  }

  async deleteQuestion(actor: AuthUser, packId: string, questionId: string) {
    await this.assertCanEditPack(actor, packId);
    const question = await this.prisma.question.findFirst({
      where: { id: questionId, packId },
    });
    if (!question) {
      throw new NotFoundException('Không tìm thấy câu hỏi cần xóa.');
    }
    await this.prisma.question.delete({ where: { id: questionId } });
    return { deletedId: questionId };
  }
}
