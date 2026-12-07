import {
  PrismaClient,
  OfferType,
  ProductVertical,
  CategoryVertical,
  SliderPosition,
  UserRole,
  AuthProvider,
  ResetRequestStatus,
  DiscountType,
} from '@prisma/client';
import { randomBytes, scryptSync } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString('hex');
  const derived = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

async function main() {
  console.log('Seeding full Lion Fitness Store data into Supabase...');

  const raw = fs.readFileSync(path.join(__dirname, 'seed-data.json'), 'utf8');
  const data = JSON.parse(raw);

  const {
    CATEGORIES,
    BRANDS,
    ORIGINS,
    PRODUCTS,
    STORE_INFO,
    STORE_BRANCHES,
    SHIPPING_ZONES,
    FREE_SHIPPING_THRESHOLD,
  } = data;

  // 1. Site Settings
  await prisma.siteSettings.upsert({
    where: { id: 'default' },
    update: {
      slogan: STORE_INFO.slogan,
      phoneDisplay: STORE_INFO.phoneDisplay,
      phoneRaw: STORE_INFO.phoneRaw,
      locationNameEn: STORE_INFO.locationName,
      locationNameAr: STORE_INFO.locationName,
      mapsUrl: STORE_INFO.mapsUrl,
      whatsappUrl: STORE_INFO.whatsappUrl,
      instagramUrl: STORE_INFO.instagramUrl,
      facebookUrl: STORE_INFO.facebookUrl,
      tiktokUrl: STORE_INFO.tiktokUrl,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      shippingZones: SHIPPING_ZONES,
    },
    create: {
      id: 'default',
      storeNameEn: 'Lion Fitness Store',
      storeNameAr: 'لايون فيتنس ستور',
      slogan: STORE_INFO.slogan,
      phoneDisplay: STORE_INFO.phoneDisplay,
      phoneRaw: STORE_INFO.phoneRaw,
      email: 'support@lionfitness.eg',
      locationNameEn: STORE_INFO.locationName,
      locationNameAr: STORE_INFO.locationName,
      mapsUrl: STORE_INFO.mapsUrl,
      whatsappUrl: STORE_INFO.whatsappUrl,
      instagramUrl: STORE_INFO.instagramUrl,
      facebookUrl: STORE_INFO.facebookUrl,
      tiktokUrl: STORE_INFO.tiktokUrl,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      shippingZones: SHIPPING_ZONES,
      showHeroCarousel: true,
      showAnnouncementSlider: true,
      announcementSliderSpeed: 38,
      showPromoPosters: true,
      showCategoriesCarousel: true,
      showTopOffers: true,
      showGoalStacks: true,
      showKitchenSpotlight: true,
      showEquipmentSpotlight: true,
      showNewArrivals: true,
      showBrandsSection: true,
      showBranchSection: true,
    },
  });

  // 2. Origin Countries
  const originMap = new Set<string>();
  for (const o of ORIGINS) {
    originMap.add(o.code);
    await prisma.originCountry.upsert({
      where: { code: o.code },
      update: {
        nameEn: o.name.en,
        nameAr: o.name.ar,
        flag: o.flag,
        count: o.count,
      },
      create: {
        code: o.code,
        nameEn: o.name.en,
        nameAr: o.name.ar,
        flag: o.flag,
        count: o.count,
      },
    });
  }
  for (const p of PRODUCTS) {
    if (!originMap.has(p.originCode)) {
      originMap.add(p.originCode);
      await prisma.originCountry.upsert({
        where: { code: p.originCode },
        update: {},
        create: {
          code: p.originCode,
          nameEn: p.originName?.en || p.originCode,
          nameAr: p.originName?.ar || p.originCode,
          flag: p.originFlag || '🌍',
          count: 1,
        },
      });
    }
  }

  // 3. Branches
  const branchMap: Record<string, string> = {};
  for (let i = 0; i < STORE_BRANCHES.length; i++) {
    const b = STORE_BRANCHES[i];
    const branch = await prisma.branch.upsert({
      where: { slug: b.slug },
      update: {
        cityEn: b.city.en,
        cityAr: b.city.ar,
        nameEn: b.name.en,
        nameAr: b.name.ar,
        addressEn: b.address.en,
        addressAr: b.address.ar,
        phone: b.phone,
        hoursEn: b.hours.en,
        hoursAr: b.hours.ar,
        mapsUrl: b.mapsUrl,
        supportsPickup: b.supportsPickup,
        supportsInstallments: b.supportsInstallments,
      },
      create: {
        slug: b.slug,
        cityEn: b.city.en,
        cityAr: b.city.ar,
        nameEn: b.name.en,
        nameAr: b.name.ar,
        addressEn: b.address.en,
        addressAr: b.address.ar,
        phone: b.phone,
        hoursEn: b.hours.en,
        hoursAr: b.hours.ar,
        mapsUrl: b.mapsUrl,
        supportsPickup: b.supportsPickup,
        supportsInstallments: b.supportsInstallments,
        isActive: true,
        sortOrder: i + 1,
      },
    });
    branchMap[b.id] = branch.id;
    branchMap[b.slug] = branch.id;
  }

  // 4. Brands
  const brandMap: Record<string, string> = {};
  for (let i = 0; i < BRANDS.length; i++) {
    const b = BRANDS[i];
    const brand = await prisma.brand.upsert({
      where: { slug: b.slug },
      update: {
        name: b.name,
        countryEn: b.country.en,
        countryAr: b.country.ar,
        logoText: b.logoText,
        logoImage: b.logoImage || null,
        accentColor: b.accentColor,
        productCount: b.productCount || 0,
        sortOrder: i + 1,
      },
      create: {
        slug: b.slug,
        name: b.name,
        countryEn: b.country.en,
        countryAr: b.country.ar,
        logoText: b.logoText,
        logoImage: b.logoImage || null,
        accentColor: b.accentColor,
        productCount: b.productCount || 0,
        sortOrder: i + 1,
        isVisible: true,
      },
    });
    brandMap[b.slug] = brand.id;
  }
  for (const p of PRODUCTS) {
    if (!brandMap[p.brandSlug]) {
      const brand = await prisma.brand.upsert({
        where: { slug: p.brandSlug },
        update: { name: p.brandName },
        create: {
          slug: p.brandSlug,
          name: p.brandName,
          countryEn: p.originName?.en || 'Global',
          countryAr: p.originName?.ar || 'عالمي',
          logoText: p.brandName.slice(0, 3).toUpperCase(),
          accentColor: '#D9FF00',
          sortOrder: 99,
          isVisible: true,
        },
      });
      brandMap[p.brandSlug] = brand.id;
    }
  }

  // 5. Categories & Subcategories
  const catMap: Record<string, string> = {};
  for (let i = 0; i < CATEGORIES.length; i++) {
    const c = CATEGORIES[i];
    const cat = await prisma.category.upsert({
      where: { slug: c.slug },
      update: {
        nameEn: c.name.en,
        nameAr: c.name.ar,
        vertical: c.vertical as CategoryVertical,
        iconName: c.iconName,
        railIconImage: c.railIconImage || null,
        image: c.image,
        count: c.count || 0,
        featuredOnHome: c.featuredOnHome ?? true,
        promoTitleEn: c.promoTitle?.en || null,
        promoTitleAr: c.promoTitle?.ar || null,
        sortOrder: i + 1,
      },
      create: {
        slug: c.slug,
        nameEn: c.name.en,
        nameAr: c.name.ar,
        vertical: c.vertical as CategoryVertical,
        iconName: c.iconName,
        railIconImage: c.railIconImage || null,
        image: c.image,
        count: c.count || 0,
        featuredOnHome: c.featuredOnHome ?? true,
        promoTitleEn: c.promoTitle?.en || null,
        promoTitleAr: c.promoTitle?.ar || null,
        sortOrder: i + 1,
        isVisible: true,
      },
    });
    catMap[c.slug] = cat.id;

    if (Array.isArray(c.subcategories)) {
      for (let j = 0; j < c.subcategories.length; j++) {
        const sub = c.subcategories[j];
        const subSlug = `${sub.slug}-${j + 1}-${sub.label.en.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
        await prisma.subCategory.upsert({
          where: { categoryId_slug: { categoryId: cat.id, slug: subSlug } },
          update: {
            labelEn: sub.label.en,
            labelAr: sub.label.ar,
            sortOrder: j + 1,
          },
          create: {
            categoryId: cat.id,
            slug: subSlug,
            labelEn: sub.label.en,
            labelAr: sub.label.ar,
            sortOrder: j + 1,
            isVisible: true,
          },
        });
      }
    }
  }

  // 6. All 17 Storefront Products + Variants + Reviews + Branch Stock
  for (const p of PRODUCTS) {
    const productData = {
      slug: p.slug,
      sku: p.sku,
      vertical: p.vertical as ProductVertical,
      nameEn: p.name.en,
      nameAr: p.name.ar,
      shortDescriptionEn: p.shortDescription.en,
      shortDescriptionAr: p.shortDescription.ar,
      descriptionEn: p.description.en,
      descriptionAr: p.description.ar,
      categoryId: catMap[p.categorySlug],
      brandId: brandMap[p.brandSlug],
      originCode: p.originCode,
      price: p.price,
      salePrice: p.salePrice ?? null,
      discountPercent: p.discountPercent ?? null,
      isHotDeal: Boolean(p.isHotDeal),
      isNewArrival: Boolean(p.isNewArrival),
      isBundle: Boolean(p.isBundle),
      bundleBadgeEn: p.bundleBadge?.en || null,
      bundleBadgeAr: p.bundleBadge?.ar || null,
      tags: p.tags || [],
      images: p.images || [],
      rating: p.rating ?? 5.0,
      reviewCount: p.reviewCount ?? 0,
      stock: p.stock ?? 0,
      formationEn: p.formation?.en || null,
      formationAr: p.formation?.ar || null,
      serving: p.serving || null,
      weight: p.weight || null,
      barcode: p.barcode || null,
      defaultNutrition: p.defaultNutrition || undefined,
      defaultMacros: p.defaultMacros || undefined,
      defaultEquipmentSpecs: p.defaultEquipmentSpecs || undefined,
      isVisible: true,
    };

    const prod = await prisma.product.upsert({
      where: { slug: p.slug },
      update: productData,
      create: productData,
    });

    if (Array.isArray(p.variants)) {
      for (const v of p.variants) {
        await prisma.productVariant.upsert({
          where: { sku: v.sku },
          update: {
            productId: prod.id,
            labelEn: v.label.en,
            labelAr: v.label.ar,
            price: v.price,
            salePrice: v.salePrice ?? null,
            stock: v.stock ?? 0,
            swatchColor: v.swatchColor || null,
            nutritionFacts: v.nutritionFacts || undefined,
            mealMacros: v.mealMacros || undefined,
            equipmentSpecs: v.equipmentSpecs || undefined,
          },
          create: {
            productId: prod.id,
            labelEn: v.label.en,
            labelAr: v.label.ar,
            sku: v.sku,
            price: v.price,
            salePrice: v.salePrice ?? null,
            stock: v.stock ?? 0,
            swatchColor: v.swatchColor || null,
            nutritionFacts: v.nutritionFacts || undefined,
            mealMacros: v.mealMacros || undefined,
            equipmentSpecs: v.equipmentSpecs || undefined,
          },
        });
      }
    }

    if (Array.isArray(p.branchStock)) {
      for (const bs of p.branchStock) {
        const dbBranchId = branchMap[bs.branchId];
        if (dbBranchId) {
          await prisma.branchStock.upsert({
            where: { productId_branchId: { productId: prod.id, branchId: dbBranchId } },
            update: { inStock: bs.inStock, quantity: bs.quantity },
            create: {
              productId: prod.id,
              branchId: dbBranchId,
              inStock: bs.inStock,
              quantity: bs.quantity,
            },
          });
        }
      }
    }
  }

  // 7. Hero Carousel Slides (4 slides from HomeClient.tsx)
  const existingSlides = await prisma.heroCarouselSlide.count();
  if (existingSlides === 0) {
    await prisma.heroCarouselSlide.createMany({
      data: [
        {
          image: '/images/hero-supplements.jpg',
          altEn: 'Lion Fitness Store — Eat. Train. Roar.',
          altAr: 'متجر لايون فيتنس — كل احتياجات البطل',
          href: '/shop?category=hot-deals',
          badgeEn: 'EAT. TRAIN. ROAR. • UP TO 40% OFF',
          badgeAr: 'EAT. TRAIN. ROAR. • خصومات حتى 40%',
          titleEn: 'FUEL YOUR BEAST MODE',
          titleAr: 'أقوى المكملات الأصلية في مصر',
          subtitleEn: 'Certified global supplements, fresh high-protein meals, and pro gym equipment in Sheikh Zayed & nationwide.',
          subtitleAr: 'مكملات غذائية معتمدة، وجبات صحية طازجة، ومعدات جيم احترافية من الشيخ زايد لجميع أنحاء مصر.',
          ctaEn: 'Shop Lion Deals',
          ctaAr: 'تسوق عروض لايون',
          sortOrder: 1,
          isVisible: true,
        },
        {
          image: '/images/hero-meals.jpg',
          altEn: 'Lion Fit Kitchen High-Protein Healthy Meals',
          altAr: 'وجبات لايون الصحية عالية البروتين',
          href: '/shop?vertical=healthy_meals',
          badgeEn: 'LION FIT KITCHEN • FRESH DAILY',
          badgeAr: 'مطبخ لايون • وجبات طازجة يومياً',
          titleEn: 'HIGH-PROTEIN HEALTHY MEALS',
          titleAr: 'وجبات صحية محسوبة السعرات والماكروز',
          subtitleEn: 'Chef-crafted Chicken, Salmon & Lean Beef bowls with 44g–62g protein and zero seed oils.',
          subtitleAr: 'وجبات دجاج، سلمون ولحوم مشوية طازجة يومياً بنسبة بروتين تصل إلى 62 جم وبدون زيوت مهدرجة.',
          ctaEn: 'Explore Fit Meals',
          ctaAr: 'تصفح الوجبات الصحية',
          sortOrder: 2,
          isVisible: true,
        },
        {
          image: '/images/hero-equipment.jpg',
          altEn: 'Pro Home Gym Equipment',
          altAr: 'معدات جيم منزلي احترافية',
          href: '/shop?vertical=equipment',
          badgeEn: 'LION PRO GEAR • HOME & COMMERCIAL',
          badgeAr: 'لايون برو جير • معدات احترافية',
          titleEn: 'BUILD YOUR PRO HOME GYM',
          titleAr: 'جهّز جيمك المنزلي بأعلى جودة',
          subtitleEn: 'Quick-select adjustable dumbbells, 350kg FID benches, and cast iron kettlebells with up to 5-year warranty.',
          subtitleAr: 'دمبلز قابلة للتعديل، بنشات 350 كجم وكيتل بيل بضمان حتى 5 سنوات.',
          ctaEn: 'Shop Equipment',
          ctaAr: 'تسوق المعدات الرياضية',
          sortOrder: 3,
          isVisible: true,
        },
        {
          image: '/images/hero-supplements.jpg',
          altEn: 'Hulk Gym Sheikh Zayed Flagship & Fast Delivery',
          altAr: 'فرع هالك جيم الشيخ زايد والتوصيل السريع',
          href: '/stores',
          badgeEn: 'HULK GYM • SHEIKH ZAYED',
          badgeAr: 'هالك جيم • الشيخ زايد',
          titleEn: 'FAST DELIVERY & BRANCH PICKUP',
          titleAr: 'توصيل سريع واستلام فوري من الفرع',
          subtitleEn: 'Visit us inside Hulk Gym, Al Jawhara Center, 10th District, Sheikh Zayed — or call 010 80 535726.',
          subtitleAr: 'زورنا داخل Hulk Gym بسنتر الجوهره، الحي العاشر، الشيخ زايد — أو اتصل على 010 80 535726.',
          ctaEn: 'Visit Flagship Store',
          ctaAr: 'اعرف عنوان الفرع',
          sortOrder: 4,
          isVisible: true,
        },
      ],
    });
  }

  // 8. Announcement Slider Items
  const existingSliders = await prisma.sliderItem.count();
  if (existingSliders === 0) {
    await prisma.sliderItem.createMany({
      data: [
        {
          textEn: 'FREE SHIPPING OVER 4,000 EGP',
          textAr: 'شحن مجاني للطلبات فوق 4,000 ج.م',
          highlightEn: 'NATIONWIDE',
          highlightAr: 'لجميع المحافظات',
          position: SliderPosition.TOP_MARQUEE,
          sortOrder: 1,
          isVisible: true,
        },
        {
          textEn: '50% OFF DELIVERY WHEN PAYING BY E-WALLET',
          textAr: 'خصم 50% على التوصيل عند الدفع بالمحفظة الإلكترونية',
          highlightEn: 'PROMO',
          highlightAr: 'عرض خاص',
          position: SliderPosition.TOP_MARQUEE,
          sortOrder: 2,
          isVisible: true,
        },
        {
          textEn: '100% AUTHENTIC SUPPLEMENTS • BARCODE VERIFIED',
          textAr: 'مكملات أصلية 100% • مضمونة بالباركود',
          highlightEn: 'CERTIFIED',
          highlightAr: 'معتمد',
          position: SliderPosition.TOP_MARQUEE,
          sortOrder: 3,
          isVisible: true,
        },
      ],
    });
  }

  // 9. Goal Stacks / Offers
  const goalStacks = [
    {
      slug: 'lean-muscle-stack',
      titleEn: 'Lean Muscle',
      titleAr: 'عضل صافي',
      subtitleEn: 'Isolate + Creatine + High-Protein Chicken Bowl',
      subtitleAr: 'أيزوليت بروتين + كرياتين + وجبة دجاج وكينوا',
      badgeEn: '74g+ Protein • 5g Creatine',
      badgeAr: '74 جم بروتين + 5 جم كرياتين',
      type: OfferType.GOAL_STACK,
      discountPercent: 15,
      bundlePrice: 5985,
      originalPrice: 6900,
      image: '/images/mfs/prod-bundle-evolve.webp',
      productSlugs: [
        'optimum-nutrition-gold-standard-whey-5lb',
        'red-rex-creatine-monohydrate-300g',
        'lion-kitchen-grilled-chicken-quinoa-bowl',
      ],
      sortOrder: 1,
    },
    {
      slug: 'fat-loss-cut-stack',
      titleEn: 'Fat Loss & Cut',
      titleAr: 'تنشيف وحرق دهون',
      subtitleEn: 'Lipo-6 Thermogenic + Amino Fuel + Lean Cut Salmon',
      subtitleAr: 'حارق دهون ليبو 6 + أحماض أمينية + وجبة سلمون',
      badgeEn: 'Metabolic Support • 510 kcal',
      badgeAr: 'رفع معدل الحرق + 42 جم بروتين',
      type: OfferType.GOAL_STACK,
      discountPercent: 12,
      bundlePrice: 3495,
      originalPrice: 3970,
      image: '/images/mfs/promo-bogo.webp',
      productSlugs: [
        'nutrex-lipo-6-black-ultra-concentrate-60-caps',
        'applied-nutrition-amino-fuel-390g',
        'lion-kitchen-teriyaki-salmon-sweet-potato',
      ],
      sortOrder: 2,
    },
  ];
  for (const gs of goalStacks) {
    await prisma.offerBundle.upsert({
      where: { slug: gs.slug },
      update: gs,
      create: { ...gs, isVisible: true },
    });
  }

  // 9b. Sample Discount Coupons with Expiration Dates
  const now = Date.now();
  await prisma.coupon.upsert({
    where: { code: 'LION15' },
    update: {},
    create: {
      code: 'LION15',
      titleEn: '15% Off Entire Order',
      titleAr: 'خصم 15% على إجمالي الطلب',
      discountType: DiscountType.PERCENTAGE,
      discountValue: 15,
      minOrderAmount: 500,
      maxDiscountAmount: 1000,
      maxUses: 200,
      startsAt: new Date(now),
      expiresAt: new Date(now + 30 * 24 * 60 * 60 * 1000),
      isActive: true,
    },
  });
  await prisma.coupon.upsert({
    where: { code: 'ROAR200' },
    update: {},
    create: {
      code: 'ROAR200',
      titleEn: '200 EGP Off Orders 2,000+',
      titleAr: 'خصم 200 ج.م للطلبات فوق 2,000 ج.م',
      discountType: DiscountType.FIXED,
      discountValue: 200,
      minOrderAmount: 2000,
      maxUses: 100,
      startsAt: new Date(now),
      expiresAt: new Date(now + 14 * 24 * 60 * 60 * 1000),
      isActive: true,
    },
  });

  // 10. Default Roles & Super Admin
  const superRole = await prisma.roleDefinition.upsert({
    where: { slug: 'super-admin' },
    update: {},
    create: {
      slug: 'super-admin',
      nameEn: 'Super Admin',
      nameAr: 'مدير عام (Super Admin)',
      descriptionEn: 'Full unrestricted access to all modules, users, roles & settings.',
      descriptionAr: 'صلاحيات كاملة لإدارة جميع الأقسام والمستخدمين والأدوار والإعدادات.',
      permissions: [
        'products.read',
        'products.write',
        'categories.write',
        'offers.write',
        'brands.write',
        'branches.write',
        'carousels.write',
        'sliders.write',
        'orders.read',
        'orders.write',
        'settings.write',
        'users.manage',
        'roles.manage',
        'password_resets.manage',
      ],
      isSystem: true,
    },
  });

  await prisma.user.upsert({
    where: { email: 'superadmin@lionfitness.eg' },
    update: {
      role: UserRole.SUPER_ADMIN,
      customRoleId: superRole.id,
      isActive: true,
    },
    create: {
      email: 'superadmin@lionfitness.eg',
      passwordHash: hashPassword('LionSuperAdmin123!'),
      fullName: 'Lion Super Admin',
      phone: '010 80 535726',
      provider: AuthProvider.EMAIL,
      role: UserRole.SUPER_ADMIN,
      customRoleId: superRole.id,
      isActive: true,
    },
  });

  const existingResets = await prisma.passwordResetRequest.count();
  if (existingResets === 0) {
    await prisma.passwordResetRequest.createMany({
      data: [
        {
          email: 'omar.tarek@gmail.com',
          fullName: 'Omar Tarek',
          phone: '01012345678',
          note: 'Forgot password for my supplement order account.',
          status: ResetRequestStatus.PENDING,
        },
      ],
    });
  }

  console.log(
    `Full seed completed: ${CATEGORIES.length} categories, ${BRANDS.length} brands, ${PRODUCTS.length} products!`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
