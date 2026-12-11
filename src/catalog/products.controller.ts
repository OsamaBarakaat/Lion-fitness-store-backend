import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Prisma, ProductVertical } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

function normalizeSearch(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .trim();
}

@ApiTags('Catalog — Products, Meals & Equipment')
@Controller('products')
export class ProductsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({
    summary:
      'List products with optional server-side filtering, sorting, and pagination',
  })
  async findAll(
    @Query('vertical') vertical?: ProductVertical,
    @Query('categorySlug') categorySlug?: string,
    @Query('brandSlug') brandSlug?: string,
    @Query('originCode') originCode?: string,
    @Query('isHotDeal') isHotDeal?: string,
    @Query('isNewArrival') isNewArrival?: string,
    @Query('isBundle') isBundle?: string,
    @Query('maxPrice') maxPrice?: string,
    @Query('sort') sort?: string,
    @Query('q') q?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @Query('includeHidden') includeHidden?: string,
  ) {
    const where: Prisma.ProductWhereInput = {};
    if (includeHidden !== 'true') where.isVisible = true;
    if (vertical) where.vertical = vertical;
    if (categorySlug) {
      if (categorySlug === 'hot-deals') {
        where.isHotDeal = true;
      } else if (categorySlug === 'bundles') {
        where.isBundle = true;
      } else {
        where.category = { slug: categorySlug };
      }
    }
    if (brandSlug) where.brand = { slug: brandSlug };
    if (originCode) where.originCode = originCode;
    if (isHotDeal === 'true') where.isHotDeal = true;
    if (isNewArrival === 'true') where.isNewArrival = true;
    if (isBundle === 'true') where.isBundle = true;
    if (maxPrice && !Number.isNaN(Number(maxPrice))) {
      const maxVal = Number(maxPrice);
      where.AND = [
        {
          OR: [
            { salePrice: { lte: maxVal } },
            { AND: [{ salePrice: null }, { price: { lte: maxVal } }] },
          ],
        },
      ];
    }
    const searchTerm = q?.trim() ? normalizeSearch(q.trim()) : '';

    let orderBy: Prisma.ProductOrderByWithRelationInput = { reviewCount: 'desc' };
    if (sort === 'rating') orderBy = { rating: 'desc' };
    else if (sort === 'latest') orderBy = { createdAt: 'desc' };
    else if (sort === 'price-asc') orderBy = { price: 'asc' };
    else if (sort === 'price-desc') orderBy = { price: 'desc' };

    const include = {
      category: true,
      brand: true,
      origin: true,
      variants: true,
      branchStock: { include: { branch: true } },
    };

    if (searchTerm) {
      const candidates = await this.prisma.product.findMany({
        where,
        include,
        orderBy,
      });

      const filtered = candidates.filter((p) => {
        const haystack = [
          p.nameEn,
          p.nameAr,
          p.shortDescriptionEn,
          p.shortDescriptionAr,
          p.descriptionEn,
          p.descriptionAr,
          p.sku,
          p.brand?.name,
          p.category?.nameEn,
          p.category?.nameAr,
          ...(p.tags || []),
        ]
          .filter(Boolean)
          .map((s) => normalizeSearch(String(s)))
          .join(' ');
        return haystack.includes(searchTerm);
      });

      if (page || limit) {
        const pageNum = Math.max(1, Number(page) || 1);
        const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));
        const start = (pageNum - 1) * limitNum;
        return {
          items: filtered.slice(start, start + limitNum),
          total: filtered.length,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.max(1, Math.ceil(filtered.length / limitNum)),
        };
      }

      return filtered;
    }

    if (page || limit) {
      const pageNum = Math.max(1, Number(page) || 1);
      const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));
      const [items, total] = await Promise.all([
        this.prisma.product.findMany({
          where,
          include,
          orderBy,
          skip: (pageNum - 1) * limitNum,
          take: limitNum,
        }),
        this.prisma.product.count({ where }),
      ]);
      return {
        items,
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.max(1, Math.ceil(total / limitNum)),
      };
    }

    return this.prisma.product.findMany({
      where,
      include,
      orderBy,
    });
  }

  @Get(':slugOrId')
  @ApiOperation({ summary: 'Get a single product by slug or id' })
  findOne(@Param('slugOrId') slugOrId: string) {
    return this.prisma.product.findFirst({
      where: { OR: [{ slug: slugOrId }, { id: slugOrId }] },
      include: {
        category: true,
        brand: true,
        origin: true,
        variants: true,
        reviews: {
          where: { isApproved: true },
          orderBy: { createdAt: 'desc' },
        },
        branchStock: { include: { branch: true } },
      },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a product (supplement, meal, equipment, or bundle)' })
  create(@Body() body: Prisma.ProductUncheckedCreateInput) {
    return this.prisma.product.create({
      data: body,
      include: { category: true, brand: true, origin: true, variants: true },
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a product' })
  update(
    @Param('id') id: string,
    @Body() body: Prisma.ProductUncheckedUpdateInput,
  ) {
    return this.prisma.product.update({
      where: { id },
      data: body,
      include: { category: true, brand: true, origin: true, variants: true },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a product' })
  remove(@Param('id') id: string) {
    return this.prisma.product.delete({ where: { id } });
  }
}
