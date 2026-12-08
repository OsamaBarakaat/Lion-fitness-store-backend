import { createNestApp } from './app.setup';

async function bootstrap() {
  const app = await createNestApp();
  const port = Number(process.env.PORT) || 4000;
  await app.listen(port);
  console.log(`Lion Fitness Backend running at http://localhost:${port}/api`);
  console.log(`Swagger Docs available at http://localhost:${port}/api/docs`);
}
bootstrap();
