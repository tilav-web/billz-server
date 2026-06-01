import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Length } from 'class-validator';

export class UpdateTenantDto {
  @ApiPropertyOptional({ example: 'My Shop' })
  @IsOptional()
  @IsString()
  @Length(2, 160)
  name?: string;

  @ApiPropertyOptional({ example: 'OOO "My Shop"' })
  @IsOptional()
  @IsString()
  @Length(2, 200)
  legalName?: string;

  @ApiPropertyOptional({ example: '301234567' })
  @IsOptional()
  @IsString()
  @Length(7, 20)
  inn?: string;

  @ApiPropertyOptional({ example: 'shop@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: '+998901234567' })
  @IsOptional()
  @IsString()
  phone?: string;

  @ApiPropertyOptional({ enum: ['uz', 'ru', 'en'] })
  @IsOptional()
  @IsString()
  language?: string;

  @ApiPropertyOptional({ example: 'Asia/Tashkent' })
  @IsOptional()
  @IsString()
  timezone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  logoUrl?: string;
}
