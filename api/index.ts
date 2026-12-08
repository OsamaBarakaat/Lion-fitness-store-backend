import type { IncomingMessage, ServerResponse } from 'http';
import { createNestApp } from '../src/app.setup';

let cachedHandler: ((req: IncomingMessage, res: ServerResponse) => void) | null =
  null;

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (!cachedHandler) {
    const app = await createNestApp();
    await app.init();
    cachedHandler = app.getHttpAdapter().getInstance() as (
      req: IncomingMessage,
      res: ServerResponse,
    ) => void;
  }
  return cachedHandler(req, res);
}
