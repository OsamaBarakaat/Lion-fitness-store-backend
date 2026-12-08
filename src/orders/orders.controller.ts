import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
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

  @Get('customer')
  @ApiOperation({ summary: 'List orders for a specific logged-in customer' })
  findByCustomer(
    @Query('customerId') customerId?: string,
    @Query('userId') userId?: string,
    @Query('email') email?: string,
  ) {
    const filters: Array<{
      customerId?: string;
      userId?: string;
      customerEmail?: string;
    }> = [];
    if (customerId?.trim()) filters.push({ customerId: customerId.trim() });
    if (userId?.trim()) filters.push({ userId: userId.trim() });
    if (email?.trim())
      filters.push({ customerEmail: email.trim().toLowerCase() });
    if (filters.length === 0) return [];
    return this.prisma.order.findMany({
      where: { OR: filters },
      include: {
        items: {
          include: {
            product: { select: { id: true, slug: true, sku: true, images: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get single order with full items & customer details' })
  async findOne(@Param('id') id: string) {
    const cleanId = id.trim().replace(/^#/, '');
    const order = await this.prisma.order.findFirst({
      where: {
        OR: [
          { id },
          { orderNumber: cleanId.toUpperCase() },
          { orderNumber: cleanId },
        ],
      },
      include: {
        items: { include: { product: { select: { id: true, slug: true, sku: true, images: true } } } },
        user: true,
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  @Post()
  @ApiOperation({ summary: 'Create a new order from storefront checkout' })
  async create(
    @Body()
    body: {
      customerId?: string;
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

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an order' })
  remove(@Param('id') id: string) {
    return this.prisma.order.delete({ where: { id } });
  }
}
