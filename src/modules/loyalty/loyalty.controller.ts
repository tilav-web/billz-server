import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsNumber, IsOptional, IsString, Length, Min } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

import { CurrentTenantId } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { LoyaltyService } from './services/loyalty.service';

class CreateProgramDto {
  @ApiProperty({ example: 'Cashback 5%' })
  @IsString()
  @Length(1, 120)
  name!: string;

  @ApiPropertyOptional({ enum: ['cashback', 'discount_tier', 'punch_card'] })
  @IsOptional()
  @IsEnum(['cashback', 'discount_tier', 'punch_card'])
  type?: 'cashback' | 'discount_tier' | 'punch_card';

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  cashbackPercent?: number;

  @ApiPropertyOptional({ example: 50 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  maxRedeemPercent?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber()
  @Min(0)
  bonusExpiryDays?: number;
}

@ApiTags('loyalty')
@ApiBearerAuth('access-token')
@Controller('loyalty')
export class LoyaltyController {
  constructor(private readonly loyalty: LoyaltyService) {}

  @Get('programs')
  @Permissions('loyalty.read')
  listPrograms(@CurrentTenantId() tenantId: string) {
    return this.loyalty.listPrograms(tenantId);
  }

  @Post('programs')
  @ApiOperation({ summary: 'Sodiqlik dasturi yaratish (faol bittasi)' })
  @Permissions('loyalty.manage')
  createProgram(@CurrentTenantId() tenantId: string, @Body() dto: CreateProgramDto) {
    return this.loyalty.createProgram(tenantId, dto);
  }

  @Get('customers/:customerId/balance')
  @ApiOperation({ summary: "Mijoz bonus qoldig'i" })
  @Permissions('loyalty.read')
  async balance(
    @CurrentTenantId() tenantId: string,
    @Param('customerId', ParseUuidPipe) customerId: string,
  ) {
    return { balance: await this.loyalty.getBalance(tenantId, customerId) };
  }

  @Get('customers/:customerId/transactions')
  @ApiOperation({ summary: 'Bonus tarixi' })
  @Permissions('loyalty.read')
  transactions(
    @CurrentTenantId() tenantId: string,
    @Param('customerId', ParseUuidPipe) customerId: string,
  ) {
    return this.loyalty.getTransactions(tenantId, customerId);
  }
}
