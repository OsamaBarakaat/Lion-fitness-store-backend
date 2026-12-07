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
import { DiscountType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@ApiTags('Discount Coupons')
@Controller('coupons')
export class CouponsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @ApiOperation({ summary: 'List all discount coupons' })
  findAll() {
    return this.prisma.coupon.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Create a new discount coupon with expiration date' })
  async create(
    @Body()
    body: {
      code: string;
      titleEn?: string;
      titleAr?: string;
      discountType: DiscountType;
      discountValue: number;
      minOrderAmount?: number | null;
      maxDiscountAmount?: number | null;
      maxUses?: number | null;
      startsAt?: string | null;
      expiresAt: string;
      isActive?: boolean;
    },
  ) {
    const code = body.code.trim().toUpperCase();
    if (!code) throw new BadRequestException('Coupon code is required');

    const exists = await this.prisma.coupon.findUnique({ where: { code } });
    if (exists) throw new BadRequestException('Coupon code already exists');

    return this.prisma.coupon.create({
      data: {
        code,
        titleEn: body.titleEn,
        titleAr: body.titleAr,
        discountType: body.discountType,
        discountValue: Number(body.discountValue),
        minOrderAmount: body.minOrderAmount ? Number(body.minOrderAmount) : null,
        maxDiscountAmount: body.maxDiscountAmount
          ? Number(body.maxDiscountAmount)
          : null,
        maxUses: body.maxUses ? Number(body.maxUses) : null,
        startsAt: body.startsAt ? new Date(body.startsAt) : null,
        expiresAt: new Date(body.expiresAt),
        isActive: body.isActive ?? true,
      },
    });
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a discount coupon' })
  update(
    @Param('id') id: string,
    @Body()
    body: {
      code?: string;
      titleEn?: string;
      titleAr?: string;
      discountType?: DiscountType;
      discountValue?: number;
      minOrderAmount?: number | null;
      maxDiscountAmount?: number | null;
      maxUses?: number | null;
      startsAt?: string | null;
      expiresAt?: string;
      isActive?: boolean;
    },
  ) {
    return this.prisma.coupon.update({
      where: { id },
      data: {
        ...body,
        ...(body.code ? { code: body.code.trim().toUpperCase() } : {}),
        ...(body.discountValue !== undefined
          ? { discountValue: Number(body.discountValue) }
          : {}),
        ...(body.startsAt !== undefined
          ? { startsAt: body.startsAt ? new Date(body.startsAt) : null }
          : {}),
        ...(body.expiresAt ? { expiresAt: new Date(body.expiresAt) } : {}),
      },
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a discount coupon' })
  remove(@Param('id') id: string) {
    return this.prisma.coupon.delete({ where: { id } });
  }

  @Post('validate')
  @ApiOperation({ summary: 'Validate a promo coupon against subtotal & expiration date' })
  async validate(@Body() body: { code: string; subtotal: number }) {
    const code = (body.code || '').trim().toUpperCase();
    const subtotal = Number(body.subtotal) || 0;

    if (!code) {
      throw new BadRequestException('Please enter a coupon code');
    }

    const coupon = await this.prisma.coupon.findUnique({ where: { code } });
    if (!coupon || !coupon.isActive) {
      throw new BadRequestException('Invalid or inactive coupon code');
    }

    const now = new Date();
    if (coupon.startsAt && coupon.startsAt > now) {
      throw new BadRequestException('This coupon is not active yet');
    }
    if (coupon.expiresAt <= now) {
      throw new BadRequestException('This coupon has expired');
    }
    if (coupon.maxUses !== null && coupon.usedCount >= coupon.maxUses) {
      throw new BadRequestException('This coupon has reached its usage limit');
    }
    if (coupon.minOrderAmount !== null && subtotal < coupon.minOrderAmount) {
      throw new BadRequestException(
        `Minimum order amount is ${coupon.minOrderAmount} EGP`,
      );
    }

    let discountAmount =
      coupon.discountType === DiscountType.PERCENTAGE
        ? Math.round((subtotal * coupon.discountValue) / 100)
        : Math.round(coupon.discountValue);

    if (
      coupon.maxDiscountAmount !== null &&
      discountAmount > coupon.maxDiscountAmount
    ) {
      discountAmount = coupon.maxDiscountAmount;
    }
    discountAmount = Math.min(discountAmount, subtotal);

    return {
      valid: true,
      coupon,
      discountAmount,
    };
  }
}
