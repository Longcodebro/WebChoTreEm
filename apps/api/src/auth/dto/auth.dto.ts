import { IsEmail, IsNotEmpty, IsOptional, IsString, Length, MinLength } from 'class-validator';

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

export class LookupClassDto {
  @IsString()
  @Length(4, 12)
  joinCode!: string;
}

export class ChildLoginDto {
  @IsString()
  @Length(4, 12)
  joinCode!: string;

  @IsString()
  @IsNotEmpty()
  childId!: string;

  @IsOptional()
  @IsString()
  pin?: string;
}

export class EnterChildModeDto {
  @IsString()
  @IsNotEmpty()
  childId!: string;

  /** Bắt buộc khi người lớn chưa từng thiết lập mã PIN thoát Góc của bé */
  @IsOptional()
  @IsString()
  @Length(4, 8)
  setupExitPin?: string;
}

export class ExitChildModeDto {
  @IsString()
  @Length(4, 8)
  exitPin!: string;
}
