import { ChildPinType, UserRole } from '@prisma/client';
import {
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  MinLength,
} from 'class-validator';

export class CreateAdultUserDto {
  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsIn([UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT])
  role!: UserRole;

  @IsOptional()
  @IsString()
  @Length(4, 8)
  exitPin?: string;
}

export class CreateChildUserDto {
  @IsString()
  @IsNotEmpty()
  fullName!: string;

  @IsString()
  @IsNotEmpty()
  displayName!: string;

  @IsOptional()
  @IsString()
  avatarKey?: string;

  @IsOptional()
  @IsEnum(ChildPinType)
  pinType?: ChildPinType;

  @IsOptional()
  @IsString()
  @Length(2, 32)
  pin?: string;

  @IsOptional()
  @IsString()
  ageGroup?: string;

  @IsOptional()
  @IsString()
  classId?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  parentIds?: string[];
}

export class ToggleUserStatusDto {
  @IsBoolean()
  isActive!: boolean;
}

export class CreateClassroomDto {
  @IsString()
  @IsNotEmpty()
  name!: string;

  @IsString()
  @IsNotEmpty()
  teacherId!: string;

  @IsOptional()
  @IsString()
  @Length(4, 12)
  joinCode?: string;
}

export class ParentChildLinkDto {
  @IsString()
  @IsNotEmpty()
  parentId!: string;

  @IsString()
  @IsNotEmpty()
  childId!: string;
}
