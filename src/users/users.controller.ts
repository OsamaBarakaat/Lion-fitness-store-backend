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
import { AuthProvider, UserRole } from '@prisma/client';
import { randomBytes, scryptSync } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

@ApiTags('Users & Customers')
@Controller('users')
export class UsersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all admin & staff users (separated from customers)' })
  findAll() {
    return this.prisma.user.findMany({
      where: {
        role: { in: [UserRole.ADMIN, UserRole.SUPER_ADMIN] },
      },
      include: {
        customRole: true,
        _count: { select: { orders: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a new user or admin (Super Admin)' })
  async create(
    @Body()
    body: {
      email: string;
      fullName: string;
      phone?: string;
      password?: string;
      role?: UserRole;
      customRoleId?: string | null;
      isActive?: boolean;
    },
  ) {
    const email = body.email.trim().toLowerCase();
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) {
      throw new BadRequestException('A user with this email already exists');
    }

    return this.prisma.user.create({
      data: {
        email,
        fullName: body.fullName,
        phone: body.phone,
        passwordHash: body.password ? hashPassword(body.password) : null,
        provider: AuthProvider.EMAIL,
        role: body.role || UserRole.ADMIN,
        customRoleId: body.customRoleId || null,
        isActive: body.isActive ?? true,
      },
      include: { customRole: true },
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update user role, custom role, password, or active status' })
  update(
    @Param('id') id: string,
    @Body()
    body: {
      role?: UserRole;
      customRoleId?: string | null;
      isActive?: boolean;
      fullName?: string;
      phone?: string;
      password?: string;
    },
  ) {
    const { password, ...rest } = body;
    return this.prisma.user.update({
      where: { id },
      data: {
        ...rest,
        ...(password ? { passwordHash: hashPassword(password) } : {}),
      },
      include: { customRole: true },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a user' })
  remove(@Param('id') id: string) {
    return this.prisma.user.delete({ where: { id } });
  }
}
