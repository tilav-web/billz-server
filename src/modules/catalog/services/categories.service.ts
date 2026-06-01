import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { Category } from '../entities/category.entity';
import { ensureUniqueSlug, slugify } from '../../../common/utils/slug.util';

export interface CategoryTreeNode {
  id: string;
  name: string;
  slug: string;
  path: string;
  depth: number;
  sortOrder: number;
  isActive: boolean;
  parentId: string | null;
  iconUrl: string | null;
  children: CategoryTreeNode[];
}

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category) private readonly repo: Repository<Category>,
    private readonly dataSource: DataSource,
  ) {}

  async create(
    tenantId: string,
    input: { name: string; parentId?: string | null; sortOrder?: number; iconUrl?: string | null },
  ): Promise<Category> {
    let parent: Category | null = null;
    if (input.parentId) {
      parent = await this.repo.findOne({ where: { id: input.parentId, tenantId } });
      if (!parent) {
        throw new BadRequestException({
          code: 'PARENT_NOT_FOUND',
          message: 'Ota kategoriya topilmadi',
        });
      }
    }

    const slug = await ensureUniqueSlug(slugify(input.name), async (s) => {
      const exists = await this.repo
        .createQueryBuilder('c')
        .where('c.tenant_id = :t AND c.slug = :s', { t: tenantId, s })
        .getCount();
      return exists > 0;
    });

    const path = parent ? `${parent.path}.${this.pathSegment(slug)}` : this.pathSegment(slug);
    const depth = parent ? parent.depth + 1 : 0;

    // Path uniqueness check (slug bilan birlamchi mos)
    const dup = await this.repo.findOne({ where: { tenantId, path } });
    if (dup) {
      throw new BadRequestException({
        code: 'CATEGORY_PATH_TAKEN',
        message: 'Bunday kategoriya bor',
      });
    }

    const cat = this.repo.create({
      tenantId,
      name: input.name,
      slug,
      parentId: parent?.id ?? null,
      path,
      depth,
      sortOrder: input.sortOrder ?? 0,
      iconUrl: input.iconUrl ?? null,
      isActive: true,
    });
    return this.repo.save(cat);
  }

  async update(
    tenantId: string,
    id: string,
    input: Partial<{ name: string; sortOrder: number; isActive: boolean; iconUrl: string | null }>,
  ): Promise<Category> {
    const cat = await this.repo.findOne({ where: { id, tenantId } });
    if (!cat)
      throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Kategoriya topilmadi' });
    if (input.name !== undefined) cat.name = input.name;
    if (input.sortOrder !== undefined) cat.sortOrder = input.sortOrder;
    if (input.isActive !== undefined) cat.isActive = input.isActive;
    if (input.iconUrl !== undefined) cat.iconUrl = input.iconUrl;
    return this.repo.save(cat);
  }

  async remove(tenantId: string, id: string): Promise<void> {
    const cat = await this.repo.findOne({ where: { id, tenantId } });
    if (!cat)
      throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Kategoriya topilmadi' });

    // bolasi bormi?
    const childCount: Array<{ count: string }> = await this.repo.query(
      `SELECT COUNT(*)::text AS count FROM categories WHERE tenant_id = $1 AND parent_id = $2`,
      [tenantId, id],
    );
    if (parseInt(childCount[0].count, 10) > 0) {
      throw new BadRequestException({
        code: 'CATEGORY_HAS_CHILDREN',
        message: "Avval ichidagi kategoriyalarni o'chiring yoki ko'chiring",
      });
    }
    await this.repo.softDelete(id);
  }

  async tree(tenantId: string): Promise<CategoryTreeNode[]> {
    const all = await this.repo.find({
      where: { tenantId },
      order: { path: 'ASC', sortOrder: 'ASC' },
    });
    const byId = new Map<string, CategoryTreeNode>();
    const roots: CategoryTreeNode[] = [];
    for (const c of all) {
      const node: CategoryTreeNode = {
        id: c.id,
        name: c.name,
        slug: c.slug,
        path: c.path,
        depth: c.depth,
        sortOrder: c.sortOrder,
        isActive: c.isActive,
        parentId: c.parentId,
        iconUrl: c.iconUrl,
        children: [],
      };
      byId.set(c.id, node);
      if (!c.parentId) {
        roots.push(node);
      } else {
        const parent = byId.get(c.parentId);
        if (parent) parent.children.push(node);
        else roots.push(node);
      }
    }
    return roots;
  }

  async findById(tenantId: string, id: string): Promise<Category> {
    const cat = await this.repo.findOne({ where: { id, tenantId } });
    if (!cat)
      throw new NotFoundException({ code: 'CATEGORY_NOT_FOUND', message: 'Kategoriya topilmadi' });
    return cat;
  }

  /** ltree segment uchun '-' belgilari taqiqlangan — '_' bilan almashtiramiz. */
  private pathSegment(slug: string): string {
    return slug.replace(/-/g, '_');
  }
}
