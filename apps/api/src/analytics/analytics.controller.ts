import { Body, Controller, Get, Header, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types/auth-user.type';
import { AnalyticsService } from './analytics.service';
import { StartPlaySessionDto, SubmitAttemptDto } from './dto/analytics.dto';

@ApiTags('Play Sessions & Research Analytics')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller()
export class AnalyticsController {
  constructor(private readonly analyticsService: AnalyticsService) {}

  @Post('play/sessions/start')
  @Roles(UserRole.CHILD)
  startSession(@CurrentUser() user: AuthUser, @Body() dto: StartPlaySessionDto) {
    return this.analyticsService.startOrResumeSession(user, dto);
  }

  @Post('play/sessions/:sessionId/attempts')
  @Roles(UserRole.CHILD)
  submitAttempt(
    @CurrentUser() user: AuthUser,
    @Param('sessionId') sessionId: string,
    @Body() dto: SubmitAttemptDto,
  ) {
    return this.analyticsService.submitAttempt(user, sessionId, dto);
  }

  // Cho phép cả Giáo viên (xem thống kê lớp) và Học sinh/Phụ huynh dùng chung tài khoản CHILD (xem Nhật kí hành trình của riêng bé)
  @Get('analytics/journey')
  @Roles(UserRole.TEACHER, UserRole.CHILD)
  getJourney(
    @CurrentUser() user: AuthUser,
    @Query('classId') classId?: string,
    @Query('childId') childId?: string,
    @Query('assignmentId') assignmentId?: string,
  ) {
    return this.analyticsService.getJourneyReport(user, classId, childId, assignmentId);
  }

  @Get('analytics/export.csv')
  @Roles(UserRole.TEACHER)
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="vuon-quyen-lop-hoc.csv"')
  exportCsv(
    @CurrentUser() user: AuthUser,
    @Query('anonymize') anonymize?: string,
    @Query('classId') classId?: string,
    @Query('childId') childId?: string,
    @Query('assignmentId') assignmentId?: string,
  ) {
    return this.analyticsService.exportResearchCsv(user, {
      anonymize: anonymize !== 'false',
      classId,
      childId,
      assignmentId,
    });
  }
}
