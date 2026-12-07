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

@ApiTags('Catalog — Products, Meals & Equipment')
@Controller('products')
export class ProductsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({
    summary:
      'List products (filterable by vertical: supplements | healthy_meals | equipment, category, brand, deals, bundles, search)',
  })
  findAll(
    @Query('vertical') vertical?: ProductVertical,
    @Query('categorySlug') categorySlug?: string,
    @Query('brandSlug') brandSlug?: string,
    @Query('isHotDeal') isHotDeal?: string,
    @Query('isNewArrival') isNewArrival?: string,
    @Query('isBundle') isBundle?: string,
    @Query('q') q?: string,
    @Query('includeHidden') includeHidden?: string,
  ) {
    const where: Prisma.ProductWhereInput = {};
    if (includeHidden !== 'true') where.isVisible = true;
    if (vertical) where.vertical = vertical;
    if (categorySlug) where.category = { slug: categorySlug };
    if (brandSlug) where.brand = { slug: brandSlug };
    if (isHotDeal === 'true') where.isHotDeal = true;
    if (isNewArrival === 'true') where.isNewArrival = true;
    if (isBundle === 'true') where.isBundle = true;
    if (q) {
      where.OR = [
        { nameEn: { contains: q, mode: 'insensitive' } },
        { nameAr: { contains: q, mode: 'insensitive' } },
        { sku: { contains: q, mode: 'insensitive' } },
      ];
    }

    return this.prisma.product.findMany({
      where,
      include: {
        category: true,
        brand: true,
        origin: true,
        variants: true,
        branchStock: { include: { branch: true } },
      },
      orderBy: { createdAt: 'desc' },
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
        reviews: true,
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
