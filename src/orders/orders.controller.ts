import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { OrderStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Orders')
@Controller('orders')
export class OrdersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all orders (admin / control panel)' })
  findAll(@Query('status') status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: status ? { status } : undefined,
      include: { items: true, user: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a new order from storefront checkout' })
  async create(
    @Body()
    body: {
      userId?: string;
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      shippingZoneId: string;
      address: string;
      city: string;
      notes?: string;
      subtotal: number;
      shippingFee: number;
      couponCode?: string;
      discountAmount?: number;
      total: number;
      paymentMethod?: string;
      items: Array<{
        productId?: string;
        productName: string;
        variantLabel?: string;
        quantity: number;
        unitPrice: number;
        totalPrice: number;
      }>;
    },
  ) {
    const orderNumber = `LF-${Date.now().toString().slice(-6)}`;
    const { items, ...orderData } = body;

    if (body.couponCode) {
      await this.prisma.coupon
        .updateMany({
          where: { code: body.couponCode.trim().toUpperCase() },
          data: { usedCount: { increment: 1 } },
        })
        .catch(() => {});
    }

    return this.prisma.order.create({
      data: {
        ...orderData,
        orderNumber,
        items: { create: items },
      },
      include: { items: true },
    });
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update order status' })
  updateStatus(
    @Param('id') id: string,
    @Body() body: { status: OrderStatus },
  ) {
    return this.prisma.order.update({
      where: { id },
      data: { status: body.status },
      include: { items: true },
    });
  }
}
