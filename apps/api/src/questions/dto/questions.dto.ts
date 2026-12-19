import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class QuestionOptionDto {
  @IsIn(['A', 'B', 'C'])
  key!: 'A' | 'B' | 'C';

  @IsString()
  @IsNotEmpty()
  text!: string;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;
}

export class CreateQuestionPackDto {
  @IsString()
  @IsNotEmpty()
  title!: string;

  @IsString()
  @IsNotEmpty()
  topic!: string;

  @IsOptional()
  @IsString()
  ageGroup?: string;

  @IsOptional()
  @IsBoolean()
  isShared?: boolean;
}

export class UpsertQuestionItemDto {
  @IsInt()
  @Min(1)
  orderIndex!: number;

  @IsString()
  @IsNotEmpty()
  promptText!: string;

  @IsOptional()
  @IsString()
  promptImageUrl?: string | null;

  @IsOptional()
  @IsString()
  audioUrl?: string | null;

  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(3)
  @ValidateNested({ each: true })
  @Type(() => QuestionOptionDto)
  options!: QuestionOptionDto[];

  @IsIn(['A', 'B', 'C'])
  correctKey!: 'A' | 'B' | 'C';

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class BulkImportQuestionsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => UpsertQuestionItemDto)
  questions!: UpsertQuestionItemDto[];
}
