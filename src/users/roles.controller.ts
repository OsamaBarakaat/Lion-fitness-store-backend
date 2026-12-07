import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Roles & Permissions (Super Admin)')
@Controller('roles')
export class RolesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all roles and their permissions' })
  findAll() {
    return this.prisma.roleDefinition.findMany({
      include: { _count: { select: { users: true } } },
      orderBy: { createdAt: 'asc' },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a custom role with permissions' })
  create(
    @Body()
    body: {
      nameEn: string;
      nameAr: string;
      slug?: string;
      descriptionEn?: string;
      descriptionAr?: string;
      permissions: string[];
    },
  ) {
    const slug =
      body.slug?.trim() ||
      body.nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    return this.prisma.roleDefinition.create({
      data: {
        nameEn: body.nameEn,
        nameAr: body.nameAr,
        slug,
        descriptionEn: body.descriptionEn,
        descriptionAr: body.descriptionAr,
        permissions: body.permissions || [],
      },
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a role and its permissions' })
  update(
    @Param('id') id: string,
    @Body()
    body: {
      nameEn?: string;
      nameAr?: string;
      descriptionEn?: string;
      descriptionAr?: string;
      permissions?: string[];
    },
  ) {
    return this.prisma.roleDefinition.update({
      where: { id },
      data: body,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a custom role' })
  async remove(@Param('id') id: string) {
    const role = await this.prisma.roleDefinition.findUnique({ where: { id } });
    if (role?.isSystem) {
      throw new BadRequestException('System roles cannot be deleted');
    }
    return this.prisma.roleDefinition.delete({ where: { id } });
  }
}
