import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

export class RichTextSpanDto {
  @IsInt()
  @Min(0)
  start!: number;

  @IsInt()
  @Min(0)
  end!: number;

  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(64)
  fontSizePx?: number;

  @IsOptional()
  @IsBoolean()
  bold?: boolean;
}

export class QuestionOptionDto {
  @IsIn(['A', 'B', 'C'])
  key!: 'A' | 'B' | 'C';

  @IsString()
  @IsNotEmpty()
  text!: string;

  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @IsOptional()
  @IsIn(['sm', 'md', 'lg'])
  imageSize?: 'sm' | 'md' | 'lg' | null;

  @IsOptional()
  @IsInt()
  @Min(24)
  @Max(420)
  imageWidthPx?: number | null;

  @IsOptional()
  @IsInt()
  @Min(24)
  @Max(280)
  imageHeightPx?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(-50)
  @Max(150)
  imagePosX?: number | null;

  @IsOptional()
  @IsNumber()
  @Min(-50)
  @Max(150)
  imagePosY?: number | null;

  @IsOptional()
  @IsIn(['sm', 'md', 'lg'])
  textScale?: 'sm' | 'md' | 'lg' | null;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RichTextSpanDto)
  textSpans?: RichTextSpanDto[] | null;

  @IsOptional()
  @IsString()
  audioUrl?: string | null;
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
