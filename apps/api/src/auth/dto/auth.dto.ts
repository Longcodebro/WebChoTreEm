import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class AdultLoginDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(6)
  password!: string;
}

export class RefreshTokenDto {
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

export class ChildPreferencesDto {
  @IsOptional()
  @IsIn(['normal', 'large', 'xlarge'])
  fontSizeScale?: 'normal' | 'large' | 'xlarge';

  @IsOptional()
  @IsIn(['female', 'male'])
  voiceGender?: 'female' | 'male';

  @IsOptional()
  @IsIn(['slow', 'normal', 'fast'])
  speechRate?: 'slow' | 'normal' | 'fast';

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  voiceVolume?: number;

  @IsOptional()
  @IsBoolean()
  sfxEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  autoReadPrompt?: boolean;

  @IsOptional()
  @IsBoolean()
  hoverReadOptions?: boolean;
}

export class UpdateChildSettingsDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  displayName?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  avatarKey?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => ChildPreferencesDto)
  settings?: ChildPreferencesDto;
}

export class ChangePasswordDto {
  @IsString()
  @MinLength(6)
  currentPassword!: string;

  @IsString()
  @MinLength(8)
  newPassword!: string;
}
