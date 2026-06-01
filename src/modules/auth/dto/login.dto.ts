import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MinLength } from 'class-validator';

export class LoginDto {
  @ApiProperty({ example: '+998901234567' })
  @IsString()
  phone!: string;

  @ApiProperty({ example: 'StrongPass123' })
  @IsString()
  @MinLength(1)
  password!: string;

  @ApiPropertyOptional({ description: "Cihaz nomi (sessiya jadvalida ko'rinadi)" })
  @IsOptional()
  @IsString()
  deviceName?: string;
}

export class RefreshDto {
  @ApiProperty()
  @IsString()
  refreshToken!: string;
}

export class TwoFactorVerifyDto {
  @ApiProperty()
  @IsString()
  twoFactorToken!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  code!: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @IsString()
  currentPassword!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  newPassword!: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: '+998901234567' })
  @IsString()
  phone!: string;
}

export class ForgotPasswordVerifyDto {
  @ApiProperty()
  @IsString()
  phone!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  code!: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  resetToken!: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  newPassword!: string;
}

export class SwitchTenantDto {
  @ApiProperty()
  @IsString()
  tenantId!: string;
}

export class SwitchBranchDto {
  @ApiProperty()
  @IsString()
  branchId!: string;
}
