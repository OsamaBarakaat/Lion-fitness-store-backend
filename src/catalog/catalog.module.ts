import { Module } from '@nestjs/common';
import { BrandsController } from './brands.controller';
import { CategoriesController } from './categories.controller';
import { ProductsController } from './products.controller';

@Module({
  controllers: [CategoriesController, BrandsController, ProductsController],
})
export class CatalogModule {}
