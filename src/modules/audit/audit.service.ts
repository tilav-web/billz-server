import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { AuditLog } from './entities/audit-log.entity';

export interface AuditEvent {
  tenantId?: string | null;
  actorUserId?: string | null;
  actorLabel?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  targetLabel?: string | null;
  payload?: Record<string, unknown>;
  ip?: string | null;
  userAgent?: string | null;
  requestId?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectRepository(AuditLog) private readonly repo: Repository<AuditLog>) {}

  async log(event: AuditEvent): Promise<void> {
    try {
      await this.repo.insert({
        tenantId: event.tenantId ?? null,
        actorUserId: event.actorUserId ?? null,
        actorLabel: event.actorLabel ?? null,
        action: event.action,
        targetType: event.targetType ?? null,
        targetId: event.targetId ?? null,
        targetLabel: event.targetLabel ?? null,
        payload: (event.payload ?? {}) as Record<string, unknown> & object,
        ip: event.ip ?? null,
        userAgent: event.userAgent ?? null,
        requestId: event.requestId ?? null,
      });
    } catch (err) {
      // Audit log yozilmaganligi asosiy operatsiyani buzmasligi kerak.
      this.logger.error(`audit log failed (${event.action}): ${(err as Error).message}`);
    }
  }
}
