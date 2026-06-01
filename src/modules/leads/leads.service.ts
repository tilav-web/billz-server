import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { EventEmitter2 } from '@nestjs/event-emitter';

import { Lead, LeadSource, LeadStatus, RejectionReason, StoreType } from './entities/lead.entity';
import { LeadActivity, LeadActivityType } from './entities/lead-activity.entity';
import { TenantsService } from '../tenants/tenants.service';
import { UsersService } from '../users/users.service';
import { CryptoService } from '../../infrastructure/crypto/crypto.service';
import { SmsService } from '../../infrastructure/sms/sms.service';
import { normalizePhone } from '../../common/utils/phone.util';

export interface PublicLeadInput {
  fullName: string;
  phone: string;
  storeName: string;
  storeType?: StoreType;
  email?: string;
  region?: string;
  expectedBranches?: number;
  source?: LeadSource;
  utm?: Record<string, string | undefined>;
  ip?: string | null;
  userAgent?: string | null;
  referrer?: string | null;
}

export interface ListLeadsFilter {
  status?: LeadStatus;
  assignedToId?: string;
  source?: string;
  search?: string;
  page: number;
  limit: number;
}

@Injectable()
export class LeadsService {
  private readonly logger = new Logger(LeadsService.name);

  constructor(
    @InjectRepository(Lead) private readonly leadRepo: Repository<Lead>,
    @InjectRepository(LeadActivity) private readonly activityRepo: Repository<LeadActivity>,
    private readonly tenants: TenantsService,
    private readonly users: UsersService,
    private readonly crypto: CryptoService,
    private readonly sms: SmsService,
    private readonly dataSource: DataSource,
    private readonly events: EventEmitter2,
  ) {}

  // ─── Public submit ───────────────────────────────────────────────
  async submitPublic(input: PublicLeadInput): Promise<{ id: string }> {
    const phone = normalizePhone(input.phone);
    if (!phone) {
      throw new BadRequestException({ code: 'INVALID_PHONE', message: "Telefon raqami noto'g'ri" });
    }

    // Mavjud leadlarni bog'lash (dublikat bloklanmaydi)
    const previous = await this.leadRepo.find({
      where: { phone },
      select: ['id'],
      order: { createdAt: 'DESC' },
      take: 20,
    });
    const linkedIds = previous.map((p) => p.id);

    const lead = await this.leadRepo.save(
      this.leadRepo.create({
        fullName: input.fullName,
        phone,
        email: input.email ?? null,
        storeName: input.storeName,
        storeType: input.storeType ?? 'other',
        region: input.region ?? null,
        expectedBranches: input.expectedBranches ?? null,
        source: input.source ?? 'web',
        utmSource: input.utm?.source ?? null,
        utmMedium: input.utm?.medium ?? null,
        utmCampaign: input.utm?.campaign ?? null,
        utmContent: input.utm?.content ?? null,
        utmTerm: input.utm?.term ?? null,
        ip: input.ip ?? null,
        userAgent: input.userAgent ?? null,
        referrer: input.referrer ?? null,
        status: 'new',
        linkedLeadIds: linkedIds,
      }),
    );

    await this.activity(
      lead.id,
      null,
      'note',
      { source: input.source ?? 'web' },
      "Sayt formasidan so'rov",
    );

    // Telegram bot / sales managerlarga xabar
    this.events.emit('lead.created', {
      leadId: lead.id,
      fullName: lead.fullName,
      phone: lead.phone,
      storeName: lead.storeName,
    });

    return { id: lead.id };
  }

  // ─── Admin: list ─────────────────────────────────────────────────
  async list(filter: ListLeadsFilter): Promise<{ items: Lead[]; total: number }> {
    const qb = this.leadRepo.createQueryBuilder('l');
    if (filter.status) qb.andWhere('l.status = :s', { s: filter.status });
    if (filter.assignedToId) qb.andWhere('l.assigned_to_id = :a', { a: filter.assignedToId });
    if (filter.source) qb.andWhere('l.source = :src', { src: filter.source });
    if (filter.search) {
      qb.andWhere('(l.full_name ILIKE :q OR l.phone ILIKE :q OR l.store_name ILIKE :q)', {
        q: `%${filter.search}%`,
      });
    }
    const total = await qb.getCount();
    qb.orderBy('l.created_at', 'DESC')
      .skip((filter.page - 1) * filter.limit)
      .take(filter.limit);
    const items = await qb.getMany();
    return { items, total };
  }

  async findById(id: string): Promise<Lead> {
    const lead = await this.leadRepo.findOne({ where: { id } });
    if (!lead) throw new NotFoundException({ code: 'LEAD_NOT_FOUND', message: 'Lead topilmadi' });
    return lead;
  }

  async getActivities(leadId: string): Promise<LeadActivity[]> {
    return this.activityRepo.find({ where: { leadId }, order: { createdAt: 'DESC' } });
  }

  // ─── Admin: update (status transitions) ──────────────────────────
  async update(
    id: string,
    actorId: string,
    patch: { assignedToId?: string | null; notes?: string; status?: LeadStatus },
    canAssignOthers: boolean,
  ): Promise<Lead> {
    const lead = await this.findById(id);
    if (lead.status === 'converted') {
      throw new BadRequestException({
        code: 'LEAD_CONVERTED',
        message: "Konvertatsiya qilingan leadni o'zgartirib bo'lmaydi",
      });
    }

    if (patch.assignedToId !== undefined) {
      if (!canAssignOthers && patch.assignedToId !== actorId) {
        throw new BadRequestException({
          code: 'CANNOT_ASSIGN_OTHERS',
          message: "Faqat o'zingizga biriktira olasiz",
        });
      }
      lead.assignedToId = patch.assignedToId;
      await this.activity(id, actorId, 'assigned', { assignedToId: patch.assignedToId });
    }
    if (patch.notes !== undefined) lead.notes = patch.notes;

    if (patch.status) {
      if (patch.status === 'converted' || patch.status === 'rejected') {
        throw new BadRequestException({
          code: 'USE_DEDICATED_ENDPOINT',
          message: 'convert/reject endpointlaridan foydalaning',
        });
      }
      const from = lead.status;
      lead.status = patch.status;
      if (patch.status === 'contacted' && !lead.contactedAt) lead.contactedAt = new Date();
      if (patch.status === 'qualified' && !lead.qualifiedAt) lead.qualifiedAt = new Date();
      await this.activity(id, actorId, 'status_changed', { from, to: patch.status });
      this.events.emit('lead.status.changed', { leadId: id, from, to: patch.status });
    }

    return this.leadRepo.save(lead);
  }

  // ─── Admin: add activity ─────────────────────────────────────────
  async addActivity(
    leadId: string,
    actorId: string,
    type: LeadActivityType,
    payload: Record<string, unknown>,
    body?: string,
  ): Promise<LeadActivity> {
    await this.findById(leadId);
    // Call uchun contacted_at avto
    if (type === 'call') {
      await this.leadRepo
        .createQueryBuilder()
        .update(Lead)
        .set({
          contactedAt: () => 'COALESCE(contacted_at, now())',
          status: () => `CASE WHEN status = 'new' THEN 'contacted' ELSE status END`,
        })
        .where('id = :id', { id: leadId })
        .execute();
    }
    return this.activity(leadId, actorId, type, payload, body);
  }

  // ─── Admin: convert (atomik) ─────────────────────────────────────
  async convert(
    id: string,
    actorId: string,
    input: { ownerEmail?: string; customTenantName?: string },
  ): Promise<{ tenantId: string; userId: string; temporaryPassword: string }> {
    const lead = await this.findById(id);
    if (lead.status === 'converted') {
      throw new BadRequestException({
        code: 'ALREADY_CONVERTED',
        message: 'Allaqachon konvertatsiya qilingan',
      });
    }
    if (lead.status === 'rejected') {
      throw new BadRequestException({
        code: 'LEAD_REJECTED',
        message: "Rad etilgan leadni konvertatsiya qilib bo'lmaydi",
      });
    }

    // Owner user — phone lead-dan, verified (Billz manager bog'langan), parol generatsiya
    const existingUser = await this.users.findByPhone(lead.phone);
    if (existingUser) {
      throw new BadRequestException({
        code: 'PHONE_ALREADY_USER',
        message: "Bu telefon allaqachon foydalanuvchi sifatida ro'yxatda",
      });
    }
    const temporaryPassword = this.crypto.randomPassword(12);
    const owner = await this.users.createUserWithPassword({
      phone: lead.phone,
      fullName: lead.fullName,
      email: input.ownerEmail ?? lead.email ?? null,
      password: temporaryPassword,
      mustChangePassword: true,
      phoneVerified: true,
    });

    const { tenant } = await this.tenants.createTenantWithOwner({
      name: input.customTenantName ?? lead.storeName,
      ownerUserId: owner.id,
      phone: lead.phone,
      email: input.ownerEmail ?? lead.email ?? null,
    });

    // Lead-ni converted qilamiz
    await this.dataSource.transaction(async (em) => {
      await em.update(Lead, lead.id, {
        status: 'converted',
        convertedAt: new Date(),
        convertedTenantId: tenant.id,
      });
      await em.save(
        em.create(LeadActivity, {
          leadId: lead.id,
          actorId,
          type: 'converted',
          payload: { tenantId: tenant.id, userId: owner.id },
        }),
      );
    });

    await this.sms.sendInvitation(lead.phone, lead.fullName, temporaryPassword);
    this.events.emit('lead.converted', {
      leadId: lead.id,
      tenantId: tenant.id,
      userId: owner.id,
    });

    return { tenantId: tenant.id, userId: owner.id, temporaryPassword };
  }

  // ─── Admin: reject ───────────────────────────────────────────────
  async reject(id: string, actorId: string, reason: RejectionReason, note?: string): Promise<Lead> {
    const lead = await this.findById(id);
    if (lead.status === 'converted') {
      throw new BadRequestException({
        code: 'LEAD_CONVERTED',
        message: "Konvertatsiya qilingan leadni rad etib bo'lmaydi",
      });
    }
    lead.status = 'rejected';
    lead.rejectedAt = new Date();
    lead.rejectionReason = reason;
    if (note) lead.notes = note;
    await this.leadRepo.save(lead);
    await this.activity(id, actorId, 'rejected', { reason }, note);
    this.events.emit('lead.rejected', { leadId: id, reason });
    return lead;
  }

  // ─── Analytics (voronka) ─────────────────────────────────────────
  async analytics(range: { from?: string; to?: string }): Promise<Record<string, unknown>> {
    const where: string[] = [];
    const params: unknown[] = [];
    let idx = 1;
    if (range.from) {
      where.push(`created_at >= $${idx++}`);
      params.push(range.from);
    }
    if (range.to) {
      where.push(`created_at <= $${idx++}`);
      params.push(range.to);
    }
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';

    const funnel: Array<{ status: string; count: string }> = await this.leadRepo.query(
      `SELECT status, COUNT(*)::text AS count FROM leads ${whereSql} GROUP BY status`,
      params,
    );
    const bySource: Array<{ source: string; count: string; converted: string }> =
      await this.leadRepo.query(
        `SELECT source, COUNT(*)::text AS count,
                SUM(CASE WHEN status = 'converted' THEN 1 ELSE 0 END)::text AS converted
         FROM leads ${whereSql} GROUP BY source`,
        params,
      );

    const funnelMap: Record<string, number> = {};
    let totalLeads = 0;
    for (const r of funnel) {
      funnelMap[r.status] = parseInt(r.count, 10);
      totalLeads += parseInt(r.count, 10);
    }
    const converted = funnelMap['converted'] ?? 0;
    const conversionRate = totalLeads > 0 ? Math.round((converted / totalLeads) * 10000) / 100 : 0;

    return {
      totalLeads,
      funnel: funnelMap,
      conversionRate,
      bySource: bySource.map((s) => ({
        source: s.source,
        count: parseInt(s.count, 10),
        converted: parseInt(s.converted, 10),
        conversionRate:
          parseInt(s.count, 10) > 0
            ? Math.round((parseInt(s.converted, 10) / parseInt(s.count, 10)) * 10000) / 100
            : 0,
      })),
    };
  }

  // ─── Internal ────────────────────────────────────────────────────
  private async activity(
    leadId: string,
    actorId: string | null,
    type: LeadActivityType,
    payload: Record<string, unknown>,
    body?: string,
  ): Promise<LeadActivity> {
    return this.activityRepo.save(
      this.activityRepo.create({ leadId, actorId, type, payload, body: body ?? null }),
    );
  }

  // ─── Anti-spam: rate-limit hisoblagich ───────────────────────────
  async countRecentByPhone(phone: string, sinceMs: number): Promise<number> {
    const since = new Date(Date.now() - sinceMs);
    return this.leadRepo
      .createQueryBuilder('l')
      .where('l.phone = :p AND l.created_at >= :since', { p: phone, since })
      .getCount();
  }

  async countRecentByIp(ip: string, sinceMs: number): Promise<number> {
    const since = new Date(Date.now() - sinceMs);
    return this.leadRepo
      .createQueryBuilder('l')
      .where('l.ip = :ip AND l.created_at >= :since', { ip, since })
      .getCount();
  }
}
