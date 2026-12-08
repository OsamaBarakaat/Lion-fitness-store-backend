import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
  Logger,
} from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);
  private keepAliveTimer: NodeJS.Timeout | null = null;

  async onModuleInit() {
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        await this.$connect();
        this.logger.log('Connected to PostgreSQL via Prisma');
        break;
      } catch (error) {
        this.logger.warn(
          `Database connection attempt ${attempt}/3 failed: ` +
            (error instanceof Error ? error.message : String(error)),
        );
        if (attempt < 3) {
          await new Promise((r) => setTimeout(r, 1500));
        }
      }
    }

    // Keep Supabase pooler connection warm to prevent cold P1001 drops
    this.keepAliveTimer = setInterval(() => {
      this.$queryRaw`SELECT 1`.catch(() => {});
    }, 3 * 60 * 1000);
  }

  async onModuleDestroy() {
    if (this.keepAliveTimer) clearInterval(this.keepAliveTimer);
    await this.$disconnect();
  }
}
