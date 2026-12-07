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

@ApiTags('Catalog — Customer Reviews Moderation')
@Controller('reviews')
export class ReviewsController {
  constructor(private readonly prisma: PrismaService) {}

  private async recalcProductRating(productId: string) {
    const approved = await this.prisma.productReview.findMany({
      where: { productId, isApproved: true },
      select: { rating: true },
    });
    const reviewCount = approved.length;
    const rating =
      reviewCount > 0
        ? Number(
            (
              approved.reduce((sum, r) => sum + r.rating, 0) / reviewCount
            ).toFixed(1),
          )
        : 5.0;

    await this.prisma.product.update({
      where: { id: productId },
      data: { rating, reviewCount },
    });
  }

  @Get()
  @ApiOperation({ summary: 'List reviews for admin moderation (pending | approved | all)' })
  findAll(@Query('status') status?: 'pending' | 'approved' | 'all') {
    const where =
      status === 'pending'
        ? { isApproved: false }
        : status === 'approved'
          ? { isApproved: true }
          : undefined;

    return this.prisma.productReview.findMany({
      where,
      include: {
        product: { select: { id: true, slug: true, nameEn: true, nameAr: true, images: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  @ApiOperation({ summary: 'Submit a new customer review (pending admin approval)' })
  create(
    @Body()
    body: {
      productId: string;
      author: string;
      rating: number;
      commentEn: string;
      commentAr?: string;
      variantLabel?: string;
      images?: string[];
    },
  ) {
    return this.prisma.productReview.create({
      data: {
        productId: body.productId,
        author: body.author.trim(),
        rating: Math.min(5, Math.max(1, Number(body.rating) || 5)),
        date: new Date().toISOString().slice(0, 10),
        verifiedPurchase: true,
        variantLabel: body.variantLabel,
        commentEn: body.commentEn.trim(),
        commentAr: (body.commentAr || body.commentEn).trim(),
        images: body.images || [],
        isApproved: false,
      },
    });
  }

  @Patch(':id/approve')
  @ApiOperation({ summary: 'Approve a customer review so it appears on the storefront' })
  async approve(@Param('id') id: string) {
    const review = await this.prisma.productReview.update({
      where: { id },
      data: { isApproved: true },
    });
    await this.recalcProductRating(review.productId);
    return review;
  }

  @Patch(':id/reject')
  @ApiOperation({ summary: 'Hide / unapprove a customer review' })
  async reject(@Param('id') id: string) {
    const review = await this.prisma.productReview.update({
      where: { id },
      data: { isApproved: false },
    });
    await this.recalcProductRating(review.productId);
    return review;
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a customer review' })
  async remove(@Param('id') id: string) {
    const review = await this.prisma.productReview.delete({ where: { id } });
    await this.recalcProductRating(review.productId);
    return review;
  }
}
