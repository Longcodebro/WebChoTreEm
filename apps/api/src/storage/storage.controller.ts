import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRole } from '@prisma/client';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { PresignUploadDto } from './dto/storage.dto';
import { StorageService } from './storage.service';

@ApiTags('Storage (S3 / MinIO / R2)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
// Chỉ GIÁO VIÊN tải ảnh/âm thanh câu hỏi cho bài học của lớp mình (ADR-014)
@Roles(UserRole.TEACHER)
@Controller('storage')
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @Post('presign-upload')
  presignUpload(@Body() dto: PresignUploadDto) {
    return this.storageService.createPresignedUpload(dto);
  }
}
