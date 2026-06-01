import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId } from '../../common/decorators/current-user.decorator';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../common/pipes/parse-uuid.pipe';
import { CustomersService } from './services/customers.service';
import { CustomerGroupsService } from './services/customer-groups.service';
import {
  CreateCustomerDto,
  CreateCustomerGroupDto,
  ListCustomersQueryDto,
  UpdateCustomerDto,
  UpdateCustomerGroupDto,
} from './dto/customers.dto';

@ApiTags('customers')
@ApiBearerAuth('access-token')
@Controller('customers')
export class CustomersController {
  constructor(
    private readonly customers: CustomersService,
    private readonly groups: CustomerGroupsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Mijozlar qidiruvi (telefon, ism, karta)' })
  @Permissions('customer.read')
  async list(@CurrentTenantId() tenantId: string, @Query() query: ListCustomersQueryDto) {
    const res = await this.customers.search(tenantId, query.search ?? '', {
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

  // ─── Groups (mijozlardan oldin route order uchun) ────────────────
  @Get('groups')
  @Permissions('customer.read')
  listGroups(@CurrentTenantId() tenantId: string) {
    return this.groups.list(tenantId);
  }

  @Post('groups')
  @Permissions('loyalty.manage')
  createGroup(@CurrentTenantId() tenantId: string, @Body() dto: CreateCustomerGroupDto) {
    return this.groups.create(tenantId, dto);
  }

  @Patch('groups/:id')
  @Permissions('loyalty.manage')
  updateGroup(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateCustomerGroupDto,
  ) {
    return this.groups.update(tenantId, id, dto);
  }

  @Get(':id')
  @Permissions('customer.read')
  detail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.customers.findById(tenantId, id);
  }

  @Post()
  @Permissions('customer.create')
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateCustomerDto) {
    return this.customers.create(tenantId, dto);
  }

  @Patch(':id')
  @Permissions('customer.update')
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateCustomerDto,
  ) {
    return this.customers.update(tenantId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('customer.delete')
  async remove(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.customers.remove(tenantId, id);
  }
}
