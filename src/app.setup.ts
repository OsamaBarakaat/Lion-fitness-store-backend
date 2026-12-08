import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/http-exception.filter';

export async function createNestApp() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api');
  app.useGlobalFilters(new AllExceptionsFilter());

  const rawOrigins =
    process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3001';
  const corsOrigins = rawOrigins
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.enableCors({
    origin: corsOrigins.includes('*') ? true : corsOrigins,
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: false,
      transform: true,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Lion Fitness Store API')
    .setDescription(
      'NestJS + Prisma + Supabase REST API powering the Lion Fitness Store Website & Control Panel',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    customSiteTitle: 'Lion Fitness Store API Docs',
    customCssUrl:
      'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css',
    customJs: [
      'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js',
      'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-standalone-preset.js',
    ],
  });

  return app;
}
