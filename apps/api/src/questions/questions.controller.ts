import { Body, Controller, Delete, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types/auth-user.type';
import {
  BulkImportQuestionsDto,
  CreateQuestionPackDto,
  UpsertQuestionItemDto,
} from './dto/questions.dto';
import { QuestionsService } from './questions.service';

@ApiTags('Questions')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
// Chỉ GIÁO VIÊN quản lý bộ câu hỏi & câu hỏi của lớp mình (Admin không quản lý bài học — ADR-014)
@Roles(UserRole.TEACHER)
@Controller('questions')
export class QuestionsController {
  constructor(private readonly questionsService: QuestionsService) {}

  @Get('packs')
  listPacks(@CurrentUser() user: AuthUser) {
    return this.questionsService.listPacks(user);
  }

  @Get('packs/:packId')
  getPack(@CurrentUser() user: AuthUser, @Param('packId') packId: string) {
    return this.questionsService.getPackWithQuestions(user, packId);
  }

  @Post('packs')
  createPack(@CurrentUser() user: AuthUser, @Body() dto: CreateQuestionPackDto) {
    return this.questionsService.createPack(user, dto);
  }

  @Post('packs/:packId/clone')
  clonePack(
    @CurrentUser() user: AuthUser,
    @Param('packId') packId: string,
    @Body('title') title?: string,
  ) {
    return this.questionsService.clonePackForTeacher(user, packId, title);
  }

  @Put('packs/:packId/items')
  upsertQuestion(
    @CurrentUser() user: AuthUser,
    @Param('packId') packId: string,
    @Body() dto: UpsertQuestionItemDto,
  ) {
    return this.questionsService.upsertQuestion(user, packId, dto);
  }

  @Post('packs/:packId/import')
  bulkImport(
    @CurrentUser() user: AuthUser,
    @Param('packId') packId: string,
    @Body() dto: BulkImportQuestionsDto,
  ) {
    return this.questionsService.bulkImportQuestions(user, packId, dto);
  }

  @Delete('packs/:packId/items/:questionId')
  deleteQuestion(
    @CurrentUser() user: AuthUser,
    @Param('packId') packId: string,
    @Param('questionId') questionId: string,
  ) {
    return this.questionsService.deleteQuestion(user, packId, questionId);
  }
}
