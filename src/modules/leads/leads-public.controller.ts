import { BadRequestException, Body, Controller, HttpCode, Post, Req } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';

import { LeadsService } from './leads.service';
import { Public } from '../../common/decorators/public.decorator';
import { normalizePhone } from '../../common/utils/phone.util';
import { PublicLeadDto } from './dto/leads.dto';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;

@ApiTags('public/leads')
@Controller({ path: 'public/leads', version: '1' })
export class LeadsPublicController {
  constructor(private readonly leads: LeadsService) {}

  @Public()
  @Post()
  @HttpCode(200)
  // IP bo'yicha: 5/min (throttler global TTL ham bor). Qo'shimcha kunlik/soatlik DB-check pastda.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({ summary: "Marketing saytdan so'rov (anonim, rate-limited, honeypot)" })
  async submit(@Body() dto: PublicLeadDto, @Req() req: Request) {
    // Honeypot — bot to'ldirsa, jim "muvaffaqiyat" qaytaramiz (botni chalg'itish)
    if (dto.website && dto.website.trim().length > 0) {
      return { success: true, message: "Tez orada bog'lanamiz" };
    }

    const ip = req.ip ?? null;
    const phone = normalizePhone(dto.phone);
    if (!phone) {
      throw new BadRequestException({ code: 'INVALID_PHONE', message: "Telefon raqami noto'g'ri" });
    }

    // Telefon bo'yicha: 3/sutka
    const byPhone = await this.leads.countRecentByPhone(phone, DAY_MS);
    if (byPhone >= 3) {
      throw new BadRequestException({
        code: 'TOO_MANY_REQUESTS',
        message: "Bu raqamdan ko'p so'rov yuborildi, tez orada bog'lanamiz",
      });
    }
    // IP bo'yicha: 10/soat
    if (ip) {
      const byIp = await this.leads.countRecentByIp(ip, HOUR_MS);
      if (byIp >= 10) {
        throw new BadRequestException({ code: 'TOO_MANY_REQUESTS', message: "Juda ko'p so'rov" });
      }
    }

    // TODO: RECAPTCHA_ENABLED bo'lsa dto.recaptchaToken ni tekshirish (Sprint 9 notifications bilan).

    await this.leads.submitPublic({
      fullName: dto.fullName,
      phone: dto.phone,
      storeName: dto.storeName,
      storeType: dto.storeType,
      email: dto.email,
      region: dto.region,
      expectedBranches: dto.expectedBranches,
      source: dto.source ?? 'web',
      utm: { source: dto.utmSource, medium: dto.utmMedium, campaign: dto.utmCampaign },
      ip,
      userAgent: (req.headers['user-agent'] ?? null) as string | null,
      referrer: (req.headers['referer'] ?? null) as string | null,
    });

    // Lead ID qaytarilmaydi (xavfsizlik)
    return { success: true, message: "Tez orada bog'lanamiz" };
  }
}
