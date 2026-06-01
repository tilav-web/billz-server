import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId } from '../../../common/decorators/current-user.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { PriceListsService } from '../services/price-lists.service';
import { CreatePriceListDto, UpdatePriceListDto } from '../dto/price-list.dto';

@ApiTags('catalog/price-lists')
@ApiBearerAuth('access-token')
@Controller('price-lists')
export class PriceListsController {
  constructor(private readonly service: PriceListsService) {}

  @Get()
  @Permissions('price.read')
  list(@CurrentTenantId() tenantId: string) {
    return this.service.list(tenantId);
  }

  @Post()
  @Permissions('price.update')
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreatePriceListDto) {
    return this.service.create(tenantId, dto);
  }

  @Patch(':id')
  @Permissions('price.update')
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdatePriceListDto,
  ) {
    return this.service.update(tenantId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('price.update')
  async remove(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.service.remove(tenantId, id);
  }
}
