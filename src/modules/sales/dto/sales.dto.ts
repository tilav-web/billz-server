import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  Min,
  ValidateNested,
} from 'class-validator';

// ─── Shift ──────────────────────────────────────────────────────────
export class OpenShiftDto {
  @ApiProperty()
  @IsUUID()
  cashboxId!: string;

  @ApiPropertyOptional({ example: 100000, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  openingCash?: number;
}

export class CloseShiftDto {
  @ApiProperty({ example: 1500000 })
  @IsNumber()
  @Min(0)
  countedCash!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

// ─── Sale ───────────────────────────────────────────────────────────
export class SaleItemInputDto {
  @ApiProperty()
  @IsUUID()
  variantId!: string;

  @ApiProperty({ example: 2 })
  @IsNumber()
  @IsPositive()
  quantity!: number;

  @ApiPropertyOptional({ description: 'Berilmasa variant default narxi' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @ApiPropertyOptional({ description: 'Satr chegirmasi (mutlaq summa)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  discount?: number;
}

export class SalePaymentInputDto {
  @ApiProperty({ example: 'cash' })
  @IsString()
  methodCode!: string;

  @ApiProperty({ example: 50000 })
  @IsNumber()
  @IsPositive()
  amount!: number;
}

export class CalculateSaleDto {
  @ApiProperty()
  @IsUUID()
  warehouseId!: string;

  @ApiProperty({ type: [SaleItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaleItemInputDto)
  items!: SaleItemInputDto[];

  @ApiPropertyOptional({ description: "Butun chekka qo'lda chegirma (mutlaq)" })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cartDiscount?: number;

  @ApiPropertyOptional({ description: 'Mijoz (guruh chegirmasi uchun)' })
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({ description: 'Kupon kodi' })
  @IsOptional()
  @IsString()
  couponCode?: string;
}

export class CreateSaleDto {
  @ApiProperty()
  @IsUUID()
  shiftId!: string;

  @ApiProperty({ type: [SaleItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SaleItemInputDto)
  items!: SaleItemInputDto[];

  @ApiProperty({ type: [SalePaymentInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => SalePaymentInputDto)
  payments!: SalePaymentInputDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  cartDiscount?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  customerId?: string;

  @ApiPropertyOptional({ description: 'Kupon kodi' })
  @IsOptional()
  @IsString()
  couponCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

// ─── Return ─────────────────────────────────────────────────────────
export class ReturnItemInputDto {
  @ApiProperty()
  @IsUUID()
  saleItemId!: string;

  @ApiProperty({ example: 1 })
  @IsNumber()
  @IsPositive()
  quantity!: number;
}

export class CreateSaleReturnDto {
  @ApiProperty()
  @IsUUID()
  shiftId!: string;

  @ApiProperty({ type: [ReturnItemInputDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ReturnItemInputDto)
  items!: ReturnItemInputDto[];

  @ApiPropertyOptional({ enum: ['defective', 'wrong_item', 'customer_changed_mind', 'other'] })
  @IsOptional()
  @IsEnum(['defective', 'wrong_item', 'customer_changed_mind', 'other'])
  reason?: 'defective' | 'wrong_item' | 'customer_changed_mind' | 'other';

  @ApiPropertyOptional({ example: 'cash' })
  @IsOptional()
  @IsString()
  refundMethodCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class ListSalesQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  branchId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  shiftId?: string;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  limit?: number = 20;
}
