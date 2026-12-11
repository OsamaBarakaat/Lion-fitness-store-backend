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

@ApiTags('CMS & Storefront Control (Carousel, Sliders, Offers, Settings)')
@Controller()
export class ContentController {
  constructor(private readonly prisma: PrismaService) {}

  // ==================== HERO CAROUSEL SLIDES ====================
  @Get('hero-slides')
  @ApiOperation({ summary: 'List hero carousel slides' })
  getHeroSlides(@Query('includeHidden') includeHidden?: string) {
    return this.prisma.heroCarouselSlide.findMany({
      where: includeHidden === 'true' ? undefined : { isVisible: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Post('hero-slides')
  @ApiOperation({ summary: 'Create a hero carousel slide' })
  createHeroSlide(@Body() body: Prisma.HeroCarouselSlideCreateInput) {
    return this.prisma.heroCarouselSlide.create({ data: body });
  }

  @Patch('hero-slides/:id')
  @ApiOperation({ summary: 'Update a hero carousel slide (including visibility)' })
  updateHeroSlide(
    @Param('id') id: string,
    @Body() body: Prisma.HeroCarouselSlideUpdateInput,
  ) {
    return this.prisma.heroCarouselSlide.update({ where: { id }, data: body });
  }

  @Delete('hero-slides/:id')
  @ApiOperation({ summary: 'Delete a hero carousel slide' })
  deleteHeroSlide(@Param('id') id: string) {
    return this.prisma.heroCarouselSlide.delete({ where: { id } });
  }

  // ==================== SLIDER ITEMS (MARQUEE / ANNOUNCEMENT / PROMO) ====================
  @Get('sliders')
  @ApiOperation({ summary: 'List slider items (marquee, promo banners, middle sliders)' })
  getSliders(@Query('includeHidden') includeHidden?: string) {
    return this.prisma.sliderItem.findMany({
      where: includeHidden === 'true' ? undefined : { isVisible: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Post('sliders')
  @ApiOperation({ summary: 'Create a slider item' })
  createSlider(@Body() body: Prisma.SliderItemCreateInput) {
    return this.prisma.sliderItem.create({ data: body });
  }

  @Patch('sliders/:id')
  @ApiOperation({ summary: 'Update a slider item or toggle whether it appears to users' })
  updateSlider(
    @Param('id') id: string,
    @Body() body: Prisma.SliderItemUpdateInput,
  ) {
    return this.prisma.sliderItem.update({ where: { id }, data: body });
  }

  @Delete('sliders/:id')
  @ApiOperation({ summary: 'Delete a slider item' })
  deleteSlider(@Param('id') id: string) {
    return this.prisma.sliderItem.delete({ where: { id } });
  }

  // ==================== PROMO POSTERS ====================
  @Get('promo-posters')
  @ApiOperation({ summary: 'List promo posters' })
  getPromoPosters(@Query('includeHidden') includeHidden?: string) {
    return this.prisma.promoPoster.findMany({
      where: includeHidden === 'true' ? undefined : { isVisible: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Post('promo-posters')
  @ApiOperation({ summary: 'Create a promo poster' })
  createPromoPoster(@Body() body: Prisma.PromoPosterCreateInput) {
    return this.prisma.promoPoster.create({ data: body });
  }

  @Patch('promo-posters/:id')
  @ApiOperation({ summary: 'Update a promo poster' })
  updatePromoPoster(
    @Param('id') id: string,
    @Body() body: Prisma.PromoPosterUpdateInput,
  ) {
    return this.prisma.promoPoster.update({ where: { id }, data: body });
  }

  @Delete('promo-posters/:id')
  @ApiOperation({ summary: 'Delete a promo poster' })
  deletePromoPoster(@Param('id') id: string) {
    return this.prisma.promoPoster.delete({ where: { id } });
  }

  // ==================== OFFERS & BUNDLES ====================
  @Get('offers')
  @ApiOperation({ summary: 'List bundles, flash deals & goal stacks' })
  getOffers(@Query('includeHidden') includeHidden?: string) {
    return this.prisma.offerBundle.findMany({
      where: includeHidden === 'true' ? undefined : { isVisible: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  @Post('offers')
  @ApiOperation({ summary: 'Create an offer or bundle' })
  createOffer(@Body() body: Prisma.OfferBundleCreateInput) {
    return this.prisma.offerBundle.create({ data: body });
  }

  @Patch('offers/:id')
  @ApiOperation({ summary: 'Update an offer or bundle' })
  updateOffer(
    @Param('id') id: string,
    @Body() body: Prisma.OfferBundleUpdateInput,
  ) {
    return this.prisma.offerBundle.update({ where: { id }, data: body });
  }

  @Delete('offers/:id')
  @ApiOperation({ summary: 'Delete an offer or bundle' })
  deleteOffer(@Param('id') id: string) {
    return this.prisma.offerBundle.delete({ where: { id } });
  }

  // ==================== SITE SETTINGS (CONTACTS, SOCIAL, SLIDER VISIBILITY) ====================
  @Get('settings')
  @ApiOperation({ summary: 'Get global site settings (contacts, social links, section & slider visibility)' })
  async getSettings() {
    return this.prisma.siteSettings.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default' },
    });
  }

  @Patch('settings')
  @ApiOperation({ summary: 'Update global site settings, contact info, social links & visibility toggles' })
  async updateSettings(@Body() body: Prisma.SiteSettingsUpdateInput) {
    return this.prisma.siteSettings.upsert({
      where: { id: 'default' },
      update: body,
      create: { id: 'default', ...(body as Prisma.SiteSettingsCreateInput) },
    });
  }

  // ==================== AGGREGATED STOREFRONT PAYLOAD ====================
  @Get('storefront/home')
  @ApiOperation({
    summary:
      'Aggregated public payload for the storefront homepage, respecting all visibility toggles',
  })
  async getStorefrontHome() {
    const settings = await this.prisma.siteSettings.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default' },
    });

    const [
      heroSlides,
      sliders,
      promoPosters,
      categories,
      brands,
      offers,
      branches,
      products,
    ] = await Promise.all([
      settings.showHeroCarousel
        ? this.prisma.heroCarouselSlide.findMany({
            where: { isVisible: true },
            orderBy: { sortOrder: 'asc' },
          })
        : Promise.resolve([]),
      settings.showAnnouncementSlider
        ? this.prisma.sliderItem.findMany({
            where: { isVisible: true },
            orderBy: { sortOrder: 'asc' },
          })
        : Promise.resolve([]),
      settings.showPromoPosters
        ? this.prisma.promoPoster.findMany({
            where: { isVisible: true },
            orderBy: { sortOrder: 'asc' },
          })
        : Promise.resolve([]),
      this.prisma.category.findMany({
        where: { isVisible: true },
        include: {
          subcategories: {
            where: { isVisible: true },
            orderBy: { sortOrder: 'asc' },
          },
        },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.brand.findMany({
        where: { isVisible: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.offerBundle.findMany({
        where: { isVisible: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.branch.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      this.prisma.product.findMany({
        where: { isVisible: true },
        include: { category: true, brand: true, origin: true, variants: true },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    const categoriesWithLiveCounts = categories.map((cat) => {
      let liveCount = 0;
      if (cat.slug === 'hot-deals') {
        liveCount = products.filter((p) => p.isHotDeal).length;
      } else if (cat.slug === 'bundles') {
        liveCount = products.filter((p) => p.isBundle).length;
      } else {
        liveCount = products.filter((p) => p.categoryId === cat.id).length;
      }
      return { ...cat, count: liveCount };
    });

    return {
      settings,
      heroSlides,
      sliders,
      promoPosters,
      categories: categoriesWithLiveCounts,
      brands,
      offers,
      branches,
      products,
    };
  }
}
