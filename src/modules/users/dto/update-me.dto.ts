import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

export class UpdateMeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(2, 160)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  avatarUrl?: string;

  @ApiPropertyOptional({ example: 'uz' })
  @IsOptional()
  @IsString()
  language?: string;

  @ApiPropertyOptional({ example: 'Asia/Tashkent' })
  @IsOptional()
  @IsString()
  timezone?: string;
}

export class SetPinDto {
  @ApiProperty({ example: '1234', description: '4-6 raqamli PIN' })
  @Matches(/^\d{4,6}$/)
  pin!: string;
}

export class AddOverrideDto {
  @ApiProperty({ example: 'sale.refund' })
  @IsString()
  @MaxLength(80)
  permission!: string;

  @ApiProperty({ enum: ['grant', 'deny'] })
  @IsEnum(['grant', 'deny'])
  mode!: 'grant' | 'deny';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  reason?: string;
}
