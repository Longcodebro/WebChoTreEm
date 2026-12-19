import { DeviceType } from '@prisma/client';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from 'class-validator';

export class StartPlaySessionDto {
  @IsString()
  @IsNotEmpty()
  assignmentId!: string;

  @IsOptional()
  @IsEnum(DeviceType)
  deviceType?: DeviceType;

  @IsOptional()
  @IsBoolean()
  forceRestart?: boolean;
}

export class SubmitAttemptDto {
  @IsUUID()
  clientAttemptId!: string;

  @IsString()
  @IsNotEmpty()
  questionId!: string;

  @IsIn(['A', 'B', 'C'])
  selectedKey!: 'A' | 'B' | 'C';

  @IsInt()
  @Min(0)
  responseTimeMs!: number;
}
