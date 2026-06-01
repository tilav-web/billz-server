import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, Length, Min } from 'class-validator';

export class CreateUnitDto {
  @ApiProperty({ example: 'pcs' })
  @IsString()
  @Length(1, 20)
  code!: string;

  @ApiProperty({ example: 'Dona' })
  @IsString()
  @Length(1, 60)
  name!: string;

  @ApiProperty({ example: 'dona' })
  @IsString()
  @Length(1, 10)
  shortName!: string;

  @ApiPropertyOptional({ enum: ['piece', 'weight', 'volume', 'length', 'time', 'other'] })
  @IsOptional()
  @IsEnum(['piece', 'weight', 'volume', 'length', 'time', 'other'])
  unitType?: 'piece' | 'weight' | 'volume' | 'length' | 'time' | 'other';

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowFractional?: boolean;

  @ApiPropertyOptional({ example: 3 })
  @IsOptional()
  @IsInt()
  @Min(0)
  precision?: number;
}

export class UpdateUnitDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 60)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(1, 10)
  shortName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  allowFractional?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  precision?: number;
}
