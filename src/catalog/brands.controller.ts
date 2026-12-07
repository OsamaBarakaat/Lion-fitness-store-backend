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
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Catalog — Brands & Origins')
@Controller('brands')
export class BrandsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all brands' })
  findAll(@Query('includeHidden') includeHidden?: string) {
    return this.prisma.brand.findMany({
      where: includeHidden === 'true' ? undefined : { isVisible: true },
      include: { _count: { select: { products: true } } },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a brand' })
  create(
    @Body()
    body: {
      slug: string;
      name: string;
      countryEn: string;
      countryAr: string;
      logoText: string;
      logoImage?: string;
      accentColor?: string;
      sortOrder?: number;
      isVisible?: boolean;
    },
  ) {
    return this.prisma.brand.create({ data: body });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a brand' })
  update(@Param('id') id: string, @Body() body: Record<string, unknown>) {
    return this.prisma.brand.update({ where: { id }, data: body });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a brand' })
  remove(@Param('id') id: string) {
    return this.prisma.brand.delete({ where: { id } });
  }
}
