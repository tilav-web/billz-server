import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId } from '../../../common/decorators/current-user.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { UnitsService } from '../services/units.service';
import { CreateUnitDto, UpdateUnitDto } from '../dto/unit.dto';

@ApiTags('catalog/units')
@ApiBearerAuth('access-token')
@Controller('units')
export class UnitsController {
  constructor(private readonly service: UnitsService) {}

  @Get()
  @Permissions('product.read')
  list(@CurrentTenantId() tenantId: string) {
    return this.service.list(tenantId);
  }

  @Post()
  @Permissions('settings.manage')
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateUnitDto) {
    return this.service.create(tenantId, dto);
  }

  @Patch(':id')
  @Permissions('settings.manage')
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateUnitDto,
  ) {
    return this.service.update(tenantId, id, dto);
  }
}
