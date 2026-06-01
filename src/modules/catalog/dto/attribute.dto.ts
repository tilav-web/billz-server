import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
} from 'class-validator';

export class CreateAttributeDto {
  @ApiProperty({ example: 'Rang' })
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiPropertyOptional({ enum: ['select', 'multiselect', 'text', 'number', 'boolean'] })
  @IsOptional()
  @IsEnum(['select', 'multiselect', 'text', 'number', 'boolean'])
  kind?: 'select' | 'multiselect' | 'text' | 'number' | 'boolean';

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isVariantAxis?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateAttributeDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsEnum(['select', 'multiselect', 'text', 'number', 'boolean'])
  kind?: 'select' | 'multiselect' | 'text' | 'number' | 'boolean';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isVariantAxis?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class AddAttributeValueDto {
  @ApiProperty({ example: 'Qizil' })
  @IsString()
  @Length(1, 120)
  value!: string;

  @ApiPropertyOptional({ example: '#FF0000' })
  @IsOptional()
  @Matches(/^#[0-9A-Fa-f]{6,8}$/)
  hexColor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
