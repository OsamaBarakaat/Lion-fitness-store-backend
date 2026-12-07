import { Module } from '@nestjs/common';
import { ContentController } from './content.controller';
import { CouponsController } from './coupons.controller';

@Module({
  controllers: [ContentController, CouponsController],
})
export class ContentModule {}
