import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';

import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { PhoneOtpCode } from '../auth/entities/phone-otp-code.entity';
import { Tenant } from '../tenants/entities/tenant.entity';
import { TenantSubscription } from '../tenants/entities/tenant-subscription.entity';

/**
 * Fon ishlari (cron). Vaqti o'tgan tokenlar/OTP tozalanadi va trial muddati
 * tugagan tenantlar suspended holatga o'tkaziladi.
 */
@Injectable()
export class MaintenanceService {
  private readonly logger = new Logger(MaintenanceService.name);

  constructor(
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
    @InjectRepository(PhoneOtpCode) private readonly otps: Repository<PhoneOtpCode>,
    @InjectRepository(Tenant) private readonly tenants: Repository<Tenant>,
    @InjectRepository(TenantSubscription)
    private readonly subscriptions: Repository<TenantSubscription>,
  ) {}

  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup-expired-tokens' })
  async cleanupExpiredTokens(): Promise<void> {
    const res = await this.tokens.delete({ expiresAt: LessThan(new Date()) });
    if (res.affected) this.logger.log(`Vaqti o'tgan ${res.affected} refresh token o'chirildi`);
  }

  @Cron(CronExpression.EVERY_HOUR, { name: 'cleanup-expired-otp' })
  async cleanupExpiredOtp(): Promise<void> {
    const res = await this.otps.delete({ expiresAt: LessThan(new Date()) });
    if (res.affected) this.logger.log(`Vaqti o'tgan ${res.affected} OTP kod o'chirildi`);
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT, { name: 'expire-trials' })
  async expireTrials(): Promise<void> {
    const now = new Date();
    const tenantRes = await this.tenants
      .createQueryBuilder()
      .update(Tenant)
      .set({ status: 'suspended' })
      .where('status = :s AND trial_ends_at IS NOT NULL AND trial_ends_at < :now', {
        s: 'trial',
        now,
      })
      .execute();

    const subRes = await this.subscriptions
      .createQueryBuilder()
      .update(TenantSubscription)
      .set({ status: 'expired' })
      .where('status IN (:...st) AND current_period_end < :now', {
        st: ['trial', 'past_due'],
        now,
      })
      .execute();

    if (tenantRes.affected || subRes.affected) {
      this.logger.log(
        `Trial muddati tugadi: ${tenantRes.affected ?? 0} tenant suspended, ${subRes.affected ?? 0} obuna expired`,
      );
    }
  }
}
