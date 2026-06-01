import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { MockSmsProvider, SmsProvider, SmsService } from './sms.service';

@Global()
@Module({
  providers: [
    MockSmsProvider,
    {
      provide: 'SMS_PROVIDER',
      inject: [ConfigService, MockSmsProvider],
      useFactory: (_config: ConfigService, mock: MockSmsProvider): SmsProvider => {
        // Kelajakda: agar SMS_PROVIDER=eskiz bo'lsa, Eskiz adapterini qaytaramiz.
        // Hozircha hamma muhitda mock.
        return mock;
      },
    },
    SmsService,
  ],
  exports: [SmsService],
})
export class SmsModule {}
