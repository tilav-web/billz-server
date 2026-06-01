import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Min,
} from 'class-validator';

export class CreateDiscountDto {
  @ApiProperty()
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiProperty({ enum: ['product', 'category', 'cart', 'volume', 'time', 'customer_group'] })
  @IsEnum(['product', 'category', 'cart', 'volume', 'time', 'customer_group'])
  type!: 'product' | 'category' | 'cart' | 'volume' | 'time' | 'customer_group';

  @ApiProperty({ enum: ['percent', 'fixed'] })
  @IsEnum(['percent', 'fixed'])
  valueType!: 'percent' | 'fixed';

  @ApiProperty({ example: '10' })
  @IsString()
  value!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  targetProductId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  targetVariantId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  targetCategoryId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  minQuantity?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  minCartTotal?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  customerGroupId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  priority?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  stackable?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateCouponDto {
  @ApiProperty({ example: 'SUMMER10' })
  @IsString()
  @Length(1, 40)
  code!: string;

  @ApiProperty({ enum: ['percent', 'fixed'] })
  @IsEnum(['percent', 'fixed'])
  valueType!: 'percent' | 'fixed';

  @ApiProperty({ example: '10' })
  @IsString()
  value!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  minCartTotal?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  maxUses?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  perCustomerLimit?: number;
}

export class CreatePromotionDto {
  @ApiProperty({ example: '2+1' })
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiProperty({ example: 2 })
  @IsInt()
  @Min(1)
  buyQty!: number;

  @ApiProperty({ example: 1 })
  @IsInt()
  @Min(1)
  getQty!: number;

  @ApiPropertyOptional({ example: '100' })
  @IsOptional()
  @IsString()
  getDiscountPercent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  targetVariantId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  targetCategoryId?: string;
}
