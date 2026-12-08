import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Customers')
@Controller('customers')
export class CustomersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all registered customers (Control Panel)' })
  findAll() {
    return this.prisma.customer.findMany({
      include: {
        _count: { select: { orders: true } },
        orders: {
          select: { total: true, status: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single customer with orders' })
  async findOne(@Param('id') id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
      include: {
        orders: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!customer) throw new NotFoundException('Customer not found');
    return customer;
  }

  @Patch(':id/phone')
  @ApiOperation({ summary: 'Save or update customer phone number (onboarding step)' })
  async updatePhone(
    @Param('id') id: string,
    @Body() body: { phone: string },
  ) {
    const cleanPhone = (body.phone || '').trim();
    const digits = cleanPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      throw new BadRequestException(
        'Please enter a valid phone number (at least 10 digits)',
      );
    }

    const existing = await this.prisma.customer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Customer not found');

    return this.prisma.customer.update({
      where: { id },
      data: { phone: cleanPhone },
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update customer profile or active status' })
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      fullName?: string;
      phone?: string;
      isActive?: boolean;
    },
  ) {
    return this.prisma.customer.update({
      where: { id },
      data: {
        fullName: body.fullName,
        phone: body.phone,
        isActive: body.isActive,
      },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a customer' })
  remove(@Param('id') id: string) {
    return this.prisma.customer.delete({ where: { id } });
  }
}
