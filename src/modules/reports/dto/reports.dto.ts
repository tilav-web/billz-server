import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class DateRangeQueryDto {
  @ApiPropertyOptional({ example: '2026-01-01' })
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional({ example: '2026-12-31' })
  @IsOptional()
  @IsString()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string;
}

export class SalesReportQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({
    enum: ['day', 'week', 'month', 'branch', 'cashier', 'product', 'category'],
    default: 'day',
  })
  @IsOptional()
  @IsEnum(['day', 'week', 'month', 'branch', 'cashier', 'product', 'category'])
  groupBy?: 'day' | 'week' | 'month' | 'branch' | 'cashier' | 'product' | 'category';
}

export class TopQueryDto extends DateRangeQueryDto {
  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}

export class InventoryReportQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  warehouseId?: string;
}
