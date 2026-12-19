import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { AllowChildMode, Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AuthUser } from '../common/types/auth-user.type';
import { AuthService } from './auth.service';
import {
  AdultLoginDto,
  ChildLoginDto,
  EnterChildModeDto,
  ExitChildModeDto,
  LookupClassDto,
  RefreshTokenDto,
} from './dto/auth.dto';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  loginAdult(@Body() dto: AdultLoginDto) {
    return this.authService.loginAdult(dto);
  }

  @Post('child/lookup-class')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  lookupClass(@Body() dto: LookupClassDto) {
    return this.authService.lookupClassForChild(dto);
  }

  @Post('child/login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  loginChild(@Body() dto: ChildLoginDto) {
    return this.authService.loginChild(dto);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto.refreshToken);
  }

  @Get('me')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @AllowChildMode()
  me(@CurrentUser() user: AuthUser) {
    return this.authService.getMe(user);
  }

  @Post('child-mode/enter')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.PARENT)
  enterChildMode(@CurrentUser() user: AuthUser, @Body() dto: EnterChildModeDto) {
    return this.authService.enterChildMode(user, dto);
  }

  @Post('child-mode/exit')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @UseGuards(JwtAuthGuard, RolesGuard)
  @AllowChildMode()
  exitChildMode(@CurrentUser() user: AuthUser, @Body() dto: ExitChildModeDto) {
    return this.authService.exitChildMode(user, dto);
  }
}
