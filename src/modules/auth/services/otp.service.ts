import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';

import { OtpPurpose, PhoneOtpCode } from '../entities/phone-otp-code.entity';
import { CryptoService } from '../../../infrastructure/crypto/crypto.service';

const OTP_TTL_MS = 5 * 60 * 1000;
const OTP_MAX_ATTEMPTS = 5;
const OTP_PER_MIN_PHONE = 1;
const OTP_PER_HOUR_PHONE = 5;

@Injectable()
export class OtpService {
  constructor(
    @InjectRepository(PhoneOtpCode) private readonly repo: Repository<PhoneOtpCode>,
    private readonly crypto: CryptoService,
  ) {}

  /**
   * Yangi OTP yaratish. Rate-limit qoidalari:
   * - bitta telefondan 1 ta OTP/daqiqa
   * - bitta telefondan 5 ta/soat
   */
  async issue(phone: string, purpose: OtpPurpose, ip?: string | null): Promise<string> {
    const now = Date.now();
    const lastMinute = new Date(now - 60_000);
    const lastHour = new Date(now - 60 * 60_000);

    const recentMinute = await this.repo.count({
      where: { phone, purpose, createdAt: LessThan(new Date()) as never },
    });
    if (recentMinute >= 1000) {
      // sanity guard, real check below
    }

    const counts: Array<{ minute: string; hour: string }> = await this.repo.query(
      `SELECT
        SUM(CASE WHEN created_at >= $3 THEN 1 ELSE 0 END)::text AS minute,
        SUM(CASE WHEN created_at >= $4 THEN 1 ELSE 0 END)::text AS hour
       FROM phone_otp_codes
       WHERE phone = $1 AND purpose = $2`,
      [phone, purpose, lastMinute, lastHour],
    );
    const minuteCount = parseInt(counts[0].minute ?? '0', 10);
    const hourCount = parseInt(counts[0].hour ?? '0', 10);

    if (minuteCount >= OTP_PER_MIN_PHONE) {
      throw new BadRequestException({
        code: 'OTP_RATE_LIMITED',
        message: "Tez-tez so'rovlar. Daqiqada bir martadan ko'p OTP yuborib bo'lmaydi",
      });
    }
    if (hourCount >= OTP_PER_HOUR_PHONE) {
      throw new BadRequestException({
        code: 'OTP_HOURLY_LIMIT',
        message: "Soatlik OTP limiti tugadi. Keyinroq urinib ko'ring",
      });
    }

    const code = this.crypto.randomDigits(6);
    const codeHash = this.crypto.hashSha256(code);

    const record = this.repo.create({
      phone,
      codeHash,
      purpose,
      expiresAt: new Date(now + OTP_TTL_MS),
      ip: ip ?? null,
    });
    await this.repo.save(record);
    return code;
  }

  /**
   * OTP-ni verify qiladi. Muvaffaqiyatda usedAt-ni belgilaydi.
   */
  async verify(phone: string, code: string, purpose: OtpPurpose): Promise<boolean> {
    const now = new Date();
    const codeHash = this.crypto.hashSha256(code);

    const record = await this.repo
      .createQueryBuilder('o')
      .where('o.phone = :phone', { phone })
      .andWhere('o.purpose = :purpose', { purpose })
      .andWhere('o.used_at IS NULL')
      .andWhere('o.expires_at > :now', { now })
      .orderBy('o.created_at', 'DESC')
      .getOne();

    if (!record) {
      return false;
    }
    if (record.attempts >= OTP_MAX_ATTEMPTS) {
      await this.repo.update(record.id, { usedAt: now });
      return false;
    }
    await this.repo.update(record.id, { attempts: record.attempts + 1 });

    if (record.codeHash !== codeHash) {
      return false;
    }
    await this.repo.update(record.id, { usedAt: now });
    return true;
  }
}
