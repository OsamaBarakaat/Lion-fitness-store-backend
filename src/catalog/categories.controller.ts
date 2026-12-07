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
import { CategoryVertical } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Catalog — Categories & Subcategories')
@Controller('categories')
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all categories with subcategories' })
  findAll(@Query('includeHidden') includeHidden?: string) {
    return this.prisma.category.findMany({
      where: includeHidden === 'true' ? undefined : { isVisible: true },
      include: {
        subcategories: {
          where: includeHidden === 'true' ? undefined : { isVisible: true },
          orderBy: { sortOrder: 'asc' },
        },
        _count: { select: { products: true } },
      },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a category' })
  create(
    @Body()
    body: {
      slug: string;
      nameEn: string;
      nameAr: string;
      vertical?: CategoryVertical;
      iconName?: string;
      railIconImage?: string;
      image: string;
      featuredOnHome?: boolean;
      promoTitleEn?: string;
      promoTitleAr?: string;
      sortOrder?: number;
      isVisible?: boolean;
    },
  ) {
    return this.prisma.category.create({
      data: body,
      include: { subcategories: true },
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a category' })
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.prisma.category.update({
      where: { id },
      data: body,
      include: { subcategories: true },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a category' })
  remove(@Param('id') id: string) {
    return this.prisma.category.delete({ where: { id } });
  }

  @Post(':categoryId/subcategories')
  @ApiOperation({ summary: 'Add a subcategory to a category' })
  createSubcategory(
    @Param('categoryId') categoryId: string,
    @Body()
    body: {
      slug: string;
      labelEn: string;
      labelAr: string;
      sortOrder?: number;
      isVisible?: boolean;
    },
  ) {
    return this.prisma.subCategory.create({
      data: { ...body, categoryId },
    });
  }

  @Patch('subcategories/:subId')
  @ApiOperation({ summary: 'Update a subcategory' })
  updateSubcategory(
    @Param('subId') subId: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.prisma.subCategory.update({
      where: { id: subId },
      data: body,
    });
  }

  @Delete('subcategories/:subId')
  @ApiOperation({ summary: 'Delete a subcategory' })
  removeSubcategory(@Param('subId') subId: string) {
    return this.prisma.subCategory.delete({ where: { id: subId } });
  }
}
