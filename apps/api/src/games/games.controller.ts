import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AssignmentStatus, UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types/auth-user.type';
import {
  CreateGameAssignmentDto,
  CreateGameTemplateDto,
  DuplicateGameAssignmentDto,
  UpdateGameAssignmentDto,
  UpdateGameTemplateDto,
} from './dto/games.dto';
import { GamesService } from './games.service';

@ApiTags('Games & Assignments')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('games')
export class GamesController {
  constructor(private readonly gamesService: GamesService) {}

  @Get()
  listGames() {
    return this.gamesService.listGames();
  }

  // Chỉ ADMIN quản lý khung trò chơi cốt lõi toàn hệ thống
  @Post()
  @Roles(UserRole.ADMIN)
  createGameTemplate(@Body() dto: CreateGameTemplateDto) {
    return this.gamesService.createGameTemplate(dto);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN)
  updateGameTemplate(@Param('id') id: string, @Body() dto: UpdateGameTemplateDto) {
    return this.gamesService.updateGameTemplate(id, dto);
  }

  // Chỉ GIÁO VIÊN quản lý trò chơi riêng của từng lớp (tạo, nhân bản, đổi tên/ảnh, ẩn, lưu trữ, xóa)
  @Get('assignments')
  @Roles(UserRole.TEACHER)
  listAssignments(
    @CurrentUser() user: AuthUser,
    @Query('classId') classId?: string,
    @Query('status') status?: AssignmentStatus,
  ) {
    return this.gamesService.listAssignments(user, classId, status);
  }

  @Post('assignments')
  @Roles(UserRole.TEACHER)
  createAssignment(@CurrentUser() user: AuthUser, @Body() dto: CreateGameAssignmentDto) {
    return this.gamesService.createAssignment(user, dto);
  }

  @Post('assignments/:id/duplicate')
  @Roles(UserRole.TEACHER)
  duplicateAssignment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: DuplicateGameAssignmentDto,
  ) {
    return this.gamesService.duplicateAssignment(user, id, dto);
  }

  @Post('assignments/:id/detach-pack')
  @Roles(UserRole.TEACHER)
  detachPackForEditing(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.gamesService.detachPackForEditing(user, id);
  }

  @Patch('assignments/:id')
  @Roles(UserRole.TEACHER)
  updateAssignment(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() dto: UpdateGameAssignmentDto,
  ) {
    return this.gamesService.updateAssignment(user, id, dto);
  }

  @Delete('assignments/:id')
  @Roles(UserRole.TEACHER)
  deleteAssignment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.gamesService.deleteAssignment(user, id);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN)
  deleteGameTemplate(@Param('id') id: string) {
    return this.gamesService.deleteGameTemplate(id);
  }

  @Get('my-play-hub')
  @Roles(UserRole.CHILD)
  getMyPlayHub(@CurrentUser() user: AuthUser) {
    return this.gamesService.getMyPlayHub(user);
  }
}
