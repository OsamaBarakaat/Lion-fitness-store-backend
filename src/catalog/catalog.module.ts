import { Module } from '@nestjs/common';
import { BrandsController } from './brands.controller';
import { CategoriesController } from './categories.controller';
import { ProductsController } from './products.controller';
import { ReviewsController } from './reviews.controller';

@Module({
  controllers: [
    CategoriesController,
    BrandsController,
    ProductsController,
    ReviewsController,
  ],
})
export class CatalogModule {}
