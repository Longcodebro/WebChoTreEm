import { IsIn, IsInt, IsNotEmpty, IsString, Max, Min } from 'class-validator';

export class PresignUploadDto {
  @IsIn(['audio', 'image'])
  mediaType!: 'audio' | 'image';

  @IsString()
  @IsNotEmpty()
  contentType!: string;

  @IsInt()
  @Min(1)
  @Max(5 * 1024 * 1024)
  fileSizeBytes!: number;

  @IsString()
  @IsNotEmpty()
  fileName!: string;
}
