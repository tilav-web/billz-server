import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Length,
} from 'class-validator';

export class CreateCashboxDto {
  @ApiProperty()
  @IsUUID()
  branchId!: string;

  @ApiProperty({ example: 'Kassa #1' })
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class CreateExpenseDto {
  @ApiProperty()
  @IsUUID()
  cashboxId!: string;

  @ApiPropertyOptional({
    enum: ['rent', 'salary', 'utilities', 'supplies', 'marketing', 'transport', 'tax', 'other'],
  })
  @IsOptional()
  @IsEnum(['rent', 'salary', 'utilities', 'supplies', 'marketing', 'transport', 'tax', 'other'])
  category?:
    | 'rent'
    | 'salary'
    | 'utilities'
    | 'supplies'
    | 'marketing'
    | 'transport'
    | 'tax'
    | 'other';

  @ApiProperty({ example: 500000 })
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isCash?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateIncomeDto {
  @ApiProperty()
  @IsUUID()
  cashboxId!: string;

  @ApiPropertyOptional({ example: 'rent_income' })
  @IsOptional()
  @IsString()
  source?: string;

  @ApiProperty({ example: 200000 })
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isCash?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class CreateCashMovementDto {
  @ApiProperty()
  @IsUUID()
  cashboxId!: string;

  @ApiProperty({ enum: ['in', 'out'] })
  @IsEnum(['in', 'out'])
  direction!: 'in' | 'out';

  @ApiProperty({ example: 1000000 })
  @IsNumber()
  @IsPositive()
  amount!: number;

  @ApiPropertyOptional({ example: 'Inkassatsiya' })
  @IsOptional()
  @IsString()
  note?: string;
}
