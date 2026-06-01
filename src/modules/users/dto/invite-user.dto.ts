import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsEmail,
  IsEnum,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class InviteOverrideDto {
  @ApiProperty({ example: 'sale.refund' })
  @IsString()
  @MaxLength(80)
  permission!: string;

  @ApiProperty({ enum: ['grant', 'deny'] })
  @IsEnum(['grant', 'deny'])
  mode!: 'grant' | 'deny';
}

export class InviteUserDto {
  @ApiProperty({ example: 'Ali Valiyev' })
  @IsString()
  @Length(2, 160)
  fullName!: string;

  @ApiProperty({ example: '+998901234567' })
  @IsString()
  phone!: string;

  @ApiPropertyOptional({ example: 'ali@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiProperty({ description: 'Rol ID (system yoki custom)' })
  @IsUUID()
  roleId!: string;

  @ApiPropertyOptional({ type: [String], description: "Filiallar (kerak bo'lsa)" })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsUUID('4', { each: true })
  branchIds?: string[];

  @ApiPropertyOptional({ example: '1234', description: 'POS PIN (4-6 raqam)' })
  @IsOptional()
  @Matches(/^\d{4,6}$/, { message: "PIN 4-6 raqamli bo'lishi kerak" })
  pin?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isReadOnly?: boolean;

  @ApiPropertyOptional({ type: [InviteOverrideDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InviteOverrideDto)
  permissionOverrides?: InviteOverrideDto[];
}
