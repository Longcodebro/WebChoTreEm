import { AssignmentStatus, ProgressionType } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from 'class-validator';

export class CreateGameTemplateDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-z0-9_]+$/, {
    message: 'Mã trò chơi (key) chỉ gồm chữ thường, số và dấu gạch dưới (vd: math_garden).',
  })
  key!: string;

  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  subtitle!: string;

  @IsOptional()
  @IsString()
  iconKey?: string;

  @IsOptional()
  @IsEnum(ProgressionType)
  progressionType?: ProgressionType;

  @IsOptional()
  @IsBoolean()
  isComingSoon?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  sortOrder?: number;
}

export class UpdateGameTemplateDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  subtitle?: string;

  @IsOptional()
  @IsString()
  iconKey?: string;

  @IsOptional()
  @IsEnum(ProgressionType)
  progressionType?: ProgressionType;

  @IsOptional()
  @IsBoolean()
  isComingSoon?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  sortOrder?: number;
}

export class CreateGameAssignmentDto {
  @IsString()
  @IsNotEmpty()
  gameId!: string;

  /** Tùy chọn: nếu để trống hệ thống sẽ tự tạo 1 bộ câu hỏi riêng mới cho trò chơi này */
  @IsOptional()
  @IsString()
  packId?: string;

  @IsOptional()
  @IsString()
  classId?: string;

  @IsOptional()
  @IsString()
  childId?: string;

  /** Tên trò chơi riêng do giáo viên đặt (giữ nguyên cốt lõi giao diện trò chơi) */
  @IsOptional()
  @IsString()
  customTitle?: string | null;

  /** Ảnh bìa trò chơi do giáo viên tải lên S3/R2 */
  @IsOptional()
  @IsString()
  customCoverUrl?: string | null;

  /** Thời gian thi đấu ngắn tính bằng giây (vd 120s, 300s); null = không giới hạn */
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(3600)
  timeLimitSeconds?: number | null;

  @IsOptional()
  @IsEnum(AssignmentStatus)
  status?: AssignmentStatus;
}

export class UpdateGameAssignmentDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  gameId?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  packId?: string;

  @IsOptional()
  @IsString()
  customTitle?: string | null;

  @IsOptional()
  @IsString()
  customCoverUrl?: string | null;

  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(3600)
  timeLimitSeconds?: number | null;

  @IsOptional()
  @IsEnum(AssignmentStatus)
  status?: AssignmentStatus;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class DuplicateGameAssignmentDto {
  @IsOptional()
  @IsString()
  customTitle?: string;

  @IsOptional()
  @IsString()
  classId?: string;

  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(3600)
  timeLimitSeconds?: number | null;
}
