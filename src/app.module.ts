import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { ScheduleModule } from '@nestjs/schedule';
import { APP_GUARD } from '@nestjs/core';

import {
  appConfig,
  databaseConfig,
  DatabaseConfig,
  jwtConfig,
  meilisearchConfig,
  redisConfig,
  s3Config,
  sentryConfig,
  throttleConfig,
  ThrottleConfig,
  validationSchema,
} from './config';
import { LoggerModule } from './infrastructure/logger/logger.module';
import { CryptoModule } from './infrastructure/crypto/crypto.module';
import { SmsModule } from './infrastructure/sms/sms.module';
import { CacheModule } from './infrastructure/cache/cache.module';
import { QueueModule } from './infrastructure/queue/queue.module';
import { StorageModule } from './infrastructure/storage/storage.module';
import { SearchModule } from './infrastructure/search/search.module';
import { RequestIdMiddleware } from './common/middlewares/request-id.middleware';
import { HealthModule } from './modules/health/health.module';
import { AuditModule } from './modules/audit/audit.module';
import { RbacModule } from './modules/rbac/rbac.module';
import { TenantsModule } from './modules/tenants/tenants.module';
import { BranchesModule } from './modules/branches/branches.module';
import { UsersModule } from './modules/users/users.module';
import { AuthModule } from './modules/auth/auth.module';
import { CatalogModule } from './modules/catalog/catalog.module';
import { InventoryModule } from './modules/inventory/inventory.module';
import { ProcurementModule } from './modules/procurement/procurement.module';
import { CashboxModule } from './modules/cashbox/cashbox.module';
import { SalesModule } from './modules/sales/sales.module';
import { CustomersModule } from './modules/customers/customers.module';
import { LoyaltyModule } from './modules/loyalty/loyalty.module';
import { DiscountsModule } from './modules/discounts/discounts.module';
import { ReportsModule } from './modules/reports/reports.module';
import { LeadsModule } from './modules/leads/leads.module';
import { MaintenanceModule } from './modules/maintenance/maintenance.module';
import { JwtAuthGuard } from './modules/auth/guards/jwt-auth.guard';
import { MustChangePasswordGuard } from './modules/auth/guards/must-change-password.guard';
import { PermissionsGuard } from './modules/auth/guards/permissions.guard';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      load: [
        appConfig,
        databaseConfig,
        redisConfig,
        jwtConfig,
        s3Config,
        meilisearchConfig,
        sentryConfig,
        throttleConfig,
      ],
      validationSchema,
      validationOptions: {
        abortEarly: false,
        allowUnknown: true,
      },
    }),

    EventEmitterModule.forRoot(),
    ScheduleModule.forRoot(),

    LoggerModule,
    CryptoModule,
    SmsModule,
    CacheModule,
    QueueModule,
    StorageModule,
    SearchModule,

    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const db = config.getOrThrow<DatabaseConfig>('database');
        return {
          type: 'postgres',
          host: db.host,
          port: db.port,
          username: db.username,
          password: db.password,
          database: db.database,
          ssl: db.ssl ? { rejectUnauthorized: false } : false,
          synchronize: false,
          logging: db.logging,
          autoLoadEntities: true,
          migrationsRun: false,
        };
      },
    }),

    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const t = config.getOrThrow<ThrottleConfig>('throttle');
        return [{ ttl: t.ttl * 1000, limit: t.limit }];
      },
    }),

    AuditModule,
    RbacModule,
    TenantsModule,
    BranchesModule,
    UsersModule,
    AuthModule,
    CatalogModule,
    InventoryModule,
    ProcurementModule,
    CashboxModule,
    CustomersModule,
    LoyaltyModule,
    DiscountsModule,
    SalesModule,
    ReportsModule,
    LeadsModule,
    MaintenanceModule,
    HealthModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: MustChangePasswordGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
