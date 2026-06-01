import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  Min,
} from 'class-validator';

const STORE_TYPES = ['retail', 'restaurant', 'pharmacy', 'service', 'wholesale', 'other'];
const SOURCES = ['web', 'landing', 'telegram', 'instagram', 'call', 'partner', 'referral', 'other'];

export class PublicLeadDto {
  @ApiProperty({ example: 'Ali Valiyev' })
  @IsString()
  @Length(2, 120)
  fullName!: string;

  @ApiProperty({ example: '+998901234567' })
  @IsString()
  phone!: string;

  @ApiProperty({ example: "Mening do'konim" })
  @IsString()
  @Length(1, 160)
  storeName!: string;

  @ApiPropertyOptional({ enum: STORE_TYPES })
  @IsOptional()
  @IsEnum(STORE_TYPES)
  storeType?: 'retail' | 'restaurant' | 'pharmacy' | 'service' | 'wholesale' | 'other';

  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  region?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  expectedBranches?: number;

  @ApiPropertyOptional({ enum: SOURCES })
  @IsOptional()
  @IsEnum(SOURCES)
  source?: 'web' | 'landing' | 'telegram' | 'instagram' | 'call' | 'partner' | 'referral' | 'other';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  utmSource?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  utmMedium?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  utmCampaign?: string;

  // Honeypot — bot to'ldirsa, rad etamiz. Odam ko'rmaydi.
  @ApiPropertyOptional({ description: "Honeypot — bo'sh qoldiring" })
  @IsOptional()
  @IsString()
  website?: string;

  @ApiPropertyOptional({ description: 'Recaptcha v3 token' })
  @IsOptional()
  @IsString()
  recaptchaToken?: string;
}

export class ListLeadsQueryDto {
  @ApiPropertyOptional({ enum: ['new', 'contacted', 'qualified', 'converted', 'rejected'] })
  @IsOptional()
  @IsEnum(['new', 'contacted', 'qualified', 'converted', 'rejected'])
  status?: 'new' | 'contacted' | 'qualified' | 'converted' | 'rejected';

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assignedToId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  source?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;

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

export class UpdateLeadDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  assignedToId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiPropertyOptional({ enum: ['new', 'contacted', 'qualified'] })
  @IsOptional()
  @IsEnum(['new', 'contacted', 'qualified'])
  status?: 'new' | 'contacted' | 'qualified';
}

export class AddLeadActivityDto {
  @ApiProperty({ enum: ['note', 'call', 'meeting'] })
  @IsEnum(['note', 'call', 'meeting'])
  type!: 'note' | 'call' | 'meeting';

  @ApiPropertyOptional({ description: 'Erkin matn' })
  @IsOptional()
  @IsString()
  body?: string;

  @ApiPropertyOptional({
    description: "Qo'ng'iroq natijasi (call uchun)",
    enum: ['answered', 'no_answer', 'wrong_number', 'busy'],
  })
  @IsOptional()
  @IsEnum(['answered', 'no_answer', 'wrong_number', 'busy'])
  outcome?: 'answered' | 'no_answer' | 'wrong_number' | 'busy';

  @ApiPropertyOptional()
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  durationSec?: number;
}

export class ConvertLeadDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsEmail()
  ownerEmail?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Length(2, 160)
  customTenantName?: string;
}

export class RejectLeadDto {
  @ApiProperty({ enum: ['not_interested', 'wrong_number', 'competitor', 'price', 'spam', 'other'] })
  @IsEnum(['not_interested', 'wrong_number', 'competitor', 'price', 'spam', 'other'])
  reason!: 'not_interested' | 'wrong_number' | 'competitor' | 'price' | 'spam' | 'other';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  note?: string;
}

export class LeadAnalyticsQueryDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  to?: string;
}
