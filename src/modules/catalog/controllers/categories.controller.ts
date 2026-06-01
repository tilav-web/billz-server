import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';

import { CurrentTenantId } from '../../../common/decorators/current-user.decorator';
import { Permissions } from '../../../common/decorators/permissions.decorator';
import { ParseUuidPipe } from '../../../common/pipes/parse-uuid.pipe';
import { CategoriesService } from '../services/categories.service';
import { CreateCategoryDto, UpdateCategoryDto } from '../dto/category.dto';

@ApiTags('catalog/categories')
@ApiBearerAuth('access-token')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly service: CategoriesService) {}

  @Get()
  @ApiOperation({ summary: 'Kategoriya daraxti' })
  @Permissions('category.read')
  tree(@CurrentTenantId() tenantId: string) {
    return this.service.tree(tenantId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Kategoriya detali' })
  @Permissions('category.read')
  detail(@CurrentTenantId() tenantId: string, @Param('id', ParseUuidPipe) id: string) {
    return this.service.findById(tenantId, id);
  }

  @Post()
  @ApiOperation({ summary: "Kategoriya qo'shish" })
  @Permissions('category.create')
  create(@CurrentTenantId() tenantId: string, @Body() dto: CreateCategoryDto) {
    return this.service.create(tenantId, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Kategoriya yangilash' })
  @Permissions('category.update')
  update(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.service.update(tenantId, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: "Kategoriya o'chirish (soft)" })
  @Permissions('category.delete')
  async remove(
    @CurrentTenantId() tenantId: string,
    @Param('id', ParseUuidPipe) id: string,
  ): Promise<void> {
    await this.service.remove(tenantId, id);
  }
}
