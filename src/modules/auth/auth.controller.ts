import { Body, Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { AuthService } from './services/auth.service';
import { TokenService } from './services/token.service';
import { Public } from '../../common/decorators/public.decorator';
import { AllowWhenPasswordChangeRequired } from '../../common/decorators/allow-password-change.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthUser } from '../../common/types/auth-user.type';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  ForgotPasswordVerifyDto,
  LoginDto,
  RefreshDto,
  ResetPasswordDto,
  SwitchTenantDto,
  TwoFactorVerifyDto,
} from './dto/login.dto';
import { RegisterCompanyDto } from './dto/register-company.dto';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly tokens: TokenService,
  ) {}

  private ctxFromReq(req: Request & { id?: string }) {
    return {
      ip: (req.ip ?? null) as string | null,
      userAgent: (req.headers['user-agent'] ?? null) as string | null,
      requestId: req.id ?? null,
    };
  }

  @Public()
  @Post('register-company')
  @HttpCode(201)
  @ApiOperation({ summary: "Yangi kompaniya + owner ro'yxatdan o'tishi" })
  async registerCompany(@Body() dto: RegisterCompanyDto) {
    return this.auth.registerCompany({
      phone: dto.phone,
      fullName: dto.fullName,
      password: dto.password,
      email: dto.email ?? null,
      companyName: dto.companyName,
    });
  }

  @Public()
  @Post('login')
  @HttpCode(200)
  @ApiOperation({ summary: 'Login (telefon + parol)' })
  async login(@Body() dto: LoginDto, @Req() req: Request & { id?: string }) {
    return this.auth.login(
      { phone: dto.phone, password: dto.password, deviceName: dto.deviceName },
      { ...this.ctxFromReq(req), deviceName: dto.deviceName },
    );
  }

  @Public()
  @Post('2fa/verify')
  @HttpCode(200)
  @ApiOperation({ summary: '2FA TOTP kodni tasdiqlash' })
  async verify2fa(@Body() dto: TwoFactorVerifyDto, @Req() req: Request & { id?: string }) {
    return this.auth.verifyTwoFactor(dto.twoFactorToken, dto.code, this.ctxFromReq(req));
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  @ApiOperation({ summary: 'Access tokenni yangilash (refresh rotation)' })
  async refresh(@Body() dto: RefreshDto, @Req() req: Request & { id?: string }) {
    return this.auth.refresh(dto.refreshToken, this.ctxFromReq(req));
  }

  @ApiBearerAuth('access-token')
  @AllowWhenPasswordChangeRequired()
  @Post('logout')
  @HttpCode(204)
  @ApiOperation({ summary: 'Joriy sessiyani yopish' })
  async logout(@Body() dto: RefreshDto): Promise<void> {
    await this.auth.logout(dto.refreshToken);
  }

  @ApiBearerAuth('access-token')
  @AllowWhenPasswordChangeRequired()
  @Post('logout-all')
  @HttpCode(204)
  @ApiOperation({ summary: 'Barcha sessiyalardan chiqish' })
  async logoutAll(@CurrentUser() user: AuthUser): Promise<void> {
    await this.auth.logoutAll(user.userId);
  }

  // ─── Forgot password ─────────────────────────────────────────────
  @Public()
  @Post('forgot-password')
  @HttpCode(200)
  @ApiOperation({ summary: 'Parol tiklash: OTP yuborish' })
  async forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request & { id?: string }) {
    await this.auth.forgotPassword(dto.phone, this.ctxFromReq(req));
    return { message: "Agar telefon ro'yxatda bo'lsa, SMS yuborildi" };
  }

  @Public()
  @Post('forgot-password/verify')
  @HttpCode(200)
  @ApiOperation({ summary: 'OTP-ni tasdiqlash → reset token' })
  async forgotPasswordVerify(@Body() dto: ForgotPasswordVerifyDto) {
    return this.auth.verifyForgotPassword(dto.phone, dto.code);
  }

  @Public()
  @Post('forgot-password/reset')
  @HttpCode(200)
  @ApiOperation({ summary: "Reset token bilan yangi parol o'rnatish" })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request & { id?: string }) {
    await this.auth.resetPassword(dto.resetToken, dto.newPassword, this.ctxFromReq(req));
    return { message: 'Parol yangilandi. Endi login qiling.' };
  }

  // ─── Change / switch ─────────────────────────────────────────────
  @ApiBearerAuth('access-token')
  @AllowWhenPasswordChangeRequired()
  @Post('change-password')
  @HttpCode(200)
  @ApiOperation({ summary: "Hozirgi parol bilan parolni o'zgartirish" })
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    await this.auth.changePassword(user.userId, dto.currentPassword, dto.newPassword);
    return { message: 'Parol yangilandi' };
  }

  @ApiBearerAuth('access-token')
  @Post('switch-tenant')
  @HttpCode(200)
  @ApiOperation({ summary: "Active tenantni o'zgartirish" })
  async switchTenant(
    @CurrentUser() user: AuthUser,
    @Body() dto: SwitchTenantDto,
    @Req() req: Request & { id?: string },
  ) {
    return this.auth.switchTenant(user.userId, dto.tenantId, this.ctxFromReq(req));
  }

  // ─── Sessions ────────────────────────────────────────────────────
  @ApiBearerAuth('access-token')
  @Get('sessions')
  @ApiOperation({ summary: "Aktiv sessiyalar ro'yxati" })
  async sessions(@CurrentUser() user: AuthUser) {
    const list = await this.tokens.listUserSessions(user.userId);
    return list.map((s) => ({
      id: s.id,
      sessionType: s.sessionType,
      deviceName: s.deviceName,
      ip: s.ip,
      lastUsedAt: s.lastUsedAt,
      expiresAt: s.expiresAt,
      isCurrent: s.id === user.jti,
    }));
  }
}
