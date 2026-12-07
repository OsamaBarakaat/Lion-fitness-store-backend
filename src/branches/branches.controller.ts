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
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Branches & Origins')
@Controller()
export class BranchesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('branches')
  @ApiOperation({ summary: 'List store branches' })
  findAll(@Query('includeHidden') includeHidden?: string) {
    return this.prisma.branch.findMany({
      where: includeHidden === 'true' ? undefined : { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Post('branches')
  @ApiOperation({ summary: 'Create a store branch' })
  create(@Body() body: Prisma.BranchCreateInput) {
    return this.prisma.branch.create({ data: body });
  }

  @Patch('branches/:id')
  @ApiOperation({ summary: 'Update a store branch' })
  update(@Param('id') id: string, @Body() body: Prisma.BranchUpdateInput) {
    return this.prisma.branch.update({ where: { id }, data: body });
  }

  @Delete('branches/:id')
  @ApiOperation({ summary: 'Delete a store branch' })
  remove(@Param('id') id: string) {
    return this.prisma.branch.delete({ where: { id } });
  }

  @Get('origins')
  @ApiOperation({ summary: 'List origin countries' })
  getOrigins() {
    return this.prisma.originCountry.findMany({ orderBy: { code: 'asc' } });
  }

  @Post('origins')
  @ApiOperation({ summary: 'Create or update an origin country' })
  upsertOrigin(@Body() body: Prisma.OriginCountryCreateInput) {
    return this.prisma.originCountry.upsert({
      where: { code: body.code },
      update: body,
      create: body,
    });
  }
}
