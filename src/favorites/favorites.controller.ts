import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { SupabaseAuthGuard } from '../auth/guards/supabase-auth.guard';
import { PrismaService } from '../prisma/prisma.service';

interface AuthenticatedRequest {
  user: { id: string; email?: string };
}

@ApiTags('Favorites')
@ApiBearerAuth()
@UseGuards(SupabaseAuthGuard)
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly prisma: PrismaService) {}

  private async getCustomerFavorites(customerId: string) {
    const rows = await this.prisma.favorite.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      include: {
        product: {
          include: {
            category: true,
            brand: true,
            origin: true,
            variants: true,
          },
        },
      },
    });

    return {
      productIds: rows.map((r) => r.productId),
      products: rows.map((r) => r.product),
    };
  }

  @Get()
  @ApiOperation({ summary: 'Get authenticated customer favorites list' })
  async list(@Req() req: AuthenticatedRequest) {
    return this.getCustomerFavorites(req.user.id);
  }

  @Post('toggle')
  @ApiOperation({ summary: 'Toggle a product in customer favorites' })
  async toggle(
    @Req() req: AuthenticatedRequest,
    @Body() body: { productId?: string },
  ) {
    const productId = body?.productId?.trim();
    if (!productId) {
      throw new BadRequestException('productId is required');
    }

    const existing = await this.prisma.favorite.findUnique({
      where: {
        customerId_productId: {
          customerId: req.user.id,
          productId,
        },
      },
    });

    let wishlisted: boolean;
    if (existing) {
      await this.prisma.favorite.delete({ where: { id: existing.id } });
      wishlisted = false;
    } else {
      const product = await this.prisma.product.findUnique({
        where: { id: productId },
        select: { id: true },
      });
      if (!product) {
        throw new NotFoundException('Product not found');
      }
      await this.prisma.favorite.create({
        data: {
          customerId: req.user.id,
          productId,
        },
      });
      wishlisted = true;
    }

    const data = await this.getCustomerFavorites(req.user.id);
    return { wishlisted, ...data };
  }

  @Post(':productId')
  @ApiOperation({ summary: 'Add a product to customer favorites' })
  async add(
    @Req() req: AuthenticatedRequest,
    @Param('productId') productId: string,
  ) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) {
      throw new NotFoundException('Product not found');
    }

    await this.prisma.favorite.upsert({
      where: {
        customerId_productId: {
          customerId: req.user.id,
          productId,
        },
      },
      update: {},
      create: {
        customerId: req.user.id,
        productId,
      },
    });

    const data = await this.getCustomerFavorites(req.user.id);
    return { wishlisted: true, ...data };
  }

  @Delete(':productId')
  @ApiOperation({ summary: 'Remove a product from customer favorites' })
  async remove(
    @Req() req: AuthenticatedRequest,
    @Param('productId') productId: string,
  ) {
    await this.prisma.favorite.deleteMany({
      where: {
        customerId: req.user.id,
        productId,
      },
    });

    const data = await this.getCustomerFavorites(req.user.id);
    return { wishlisted: false, ...data };
  }
}
