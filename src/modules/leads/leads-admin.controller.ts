import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';

import { LeadsService } from './leads.service';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { Permissions, PlatformOnly } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { AuthUser } from '../../common/types/auth-user.type';
import {
  AddLeadActivityDto,
  ConvertLeadDto,
  LeadAnalyticsQueryDto,
  ListLeadsQueryDto,
  RejectLeadDto,
  UpdateLeadDto,
} from './dto/leads.dto';

@ApiTags('admin/leads')
@ApiBearerAuth('access-token')
@PlatformOnly()
@Controller('admin/leads')
export class LeadsAdminController {
  constructor(private readonly leads: LeadsService) {}

  @Get('analytics')
  @ApiOperation({ summary: 'Lead voronka analitikasi' })
  @Permissions('platform.leads.read')
  analytics(@Query() query: LeadAnalyticsQueryDto) {
    return this.leads.analytics(query);
  }

  @Get()
  @ApiOperation({ summary: "Leadlar ro'yxati (filter + voronka)" })
  @Permissions('platform.leads.read')
  async list(@Query() query: ListLeadsQueryDto) {
    const res = await this.leads.list({
      status: query.status,
      assignedToId: query.assignedToId,
      source: query.source,
      search: query.search,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
    });
    return {
      items: res.items,
      pagination: {
        page: query.page ?? 1,
        limit: query.limit ?? 20,
        total: res.total,
        totalPages: Math.ceil(res.total / (query.limit ?? 20)),
      },
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Lead detali + activities' })
  @Permissions('platform.leads.read')
  async detail(@Param('id', ParseUuidPipe) id: string) {
    const lead = await this.leads.findById(id);
    const activities = await this.leads.getActivities(id);
    return { ...lead, activities };
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Lead yangilash (status, assigned, notes)' })
  @Permissions('platform.leads.manage')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateLeadDto,
  ) {
    const canAssignOthers = user.platformRole === 'superadmin';
    return this.leads.update(id, user.userId, dto, canAssignOthers);
  }

  @Post(':id/activities')
  @ApiOperation({ summary: "Activity qo'shish (note/call/meeting)" })
  @Permissions('platform.leads.manage')
  addActivity(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: AddLeadActivityDto,
  ) {
    const payload: Record<string, unknown> = {};
    if (dto.outcome) payload.outcome = dto.outcome;
    if (dto.durationSec !== undefined) payload.durationSec = dto.durationSec;
    return this.leads.addActivity(id, user.userId, dto.type, payload, dto.body);
  }

  @Post(':id/convert')
  @ApiOperation({ summary: 'Lead → tenant + owner user (atomik, Idempotency-Key)' })
  @ApiHeader({ name: 'Idempotency-Key', required: false })
  @Permissions('platform.leads.manage')
  convert(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: ConvertLeadDto,
  ) {
    return this.leads.convert(id, user.userId, {
      ownerEmail: dto.ownerEmail,
      customTenantName: dto.customTenantName,
    });
  }

  @Post(':id/reject')
  @ApiOperation({ summary: 'Lead rad etish' })
  @Permissions('platform.leads.manage')
  reject(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: RejectLeadDto,
  ) {
    return this.leads.reject(id, user.userId, dto.reason, dto.note);
  }
}
