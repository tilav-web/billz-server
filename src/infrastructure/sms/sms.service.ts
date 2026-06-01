import { Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { maskPhone } from '../../common/utils/phone.util';

export interface SmsPayload {
  phone: string;
  text: string;
  template?: string;
}

export interface SmsProvider {
  send(payload: SmsPayload): Promise<void>;
}

/**
 * Mock provayder: faqat log-ga yozadi. Dev va test uchun.
 * Eskiz/Playmobile uchun keyingi sprintlarda alohida adapter qo'shiladi.
 */
@Injectable()
export class MockSmsProvider implements SmsProvider {
  private readonly logger = new Logger('MockSmsProvider');

  async send(payload: SmsPayload): Promise<void> {
    this.logger.log(`[SMS] → ${maskPhone(payload.phone)} :: ${payload.text}`);
  }
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(
    private readonly config: ConfigService,
    @Inject('SMS_PROVIDER') private readonly provider: SmsProvider,
  ) {}

  async send(payload: SmsPayload): Promise<void> {
    try {
      await this.provider.send(payload);
    } catch (err) {
      this.logger.error(`SMS yuborib bo'lmadi: ${(err as Error).message}`, (err as Error).stack);
      // Yumshoq fail — auth oqimini buzmaymiz. Lekin OTP yo'qolsa user keyin qayta so'raydi.
    }
  }

  async sendOtp(phone: string, code: string): Promise<void> {
    return this.send({
      phone,
      text: `Billz tasdiqlash kodi: ${code}\nKodni hech kimga aytmang. Amal qilish muddati: 5 daqiqa.`,
      template: 'otp',
    });
  }

  async sendInvitation(phone: string, name: string, password: string): Promise<void> {
    return this.send({
      phone,
      text:
        `Salom, ${name}!\nBillz akkauntingiz tayyor.\n` +
        `Telefon: ${phone}\nVaqtinchalik parol: ${password}\n` +
        `Birinchi loginda parolni almashtiring.`,
      template: 'invitation',
    });
  }

  async sendPasswordChanged(phone: string): Promise<void> {
    return this.send({
      phone,
      text: "Billz: parolingiz o'zgartirildi. Agar siz emassiz, biz bilan bog'laning.",
      template: 'password_changed',
    });
  }
}
