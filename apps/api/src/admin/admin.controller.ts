import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminService } from './admin.service';
import {
  CreateAdultUserDto,
  CreateChildUserDto,
  CreateClassroomDto,
  ToggleUserStatusDto,
} from './dto/admin.dto';

@ApiTags('Admin Provisioning')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Post('users/adult')
  createAdult(@Body() dto: CreateAdultUserDto) {
    return this.adminService.createAdultUser(dto);
  }

  @Post('users/child')
  createChild(@Body() dto: CreateChildUserDto) {
    return this.adminService.createChildUser(dto);
  }

  @Get('users')
  listUsers(@Query('role') role?: UserRole) {
    return this.adminService.listUsers(role);
  }

  @Patch('users/:id/status')
  toggleStatus(@Param('id') id: string, @Body() dto: ToggleUserStatusDto) {
    return this.adminService.toggleUserStatus(id, dto.isActive);
  }

  @Post('classes')
  createClassroom(@Body() dto: CreateClassroomDto) {
    return this.adminService.createClassroom(dto);
  }

  @Get('classes')
  listClassrooms() {
    return this.adminService.listClassrooms();
  }

  @Patch('classes/:classId/children/:childId')
  assignChild(@Param('classId') classId: string, @Param('childId') childId: string) {
    return this.adminService.assignChildToClass(classId, childId);
  }
}
