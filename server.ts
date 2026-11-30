import 'dotenv/config';
import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import { createDatabaseSnapshot, initDatabase } from './server/repository/sqlite/database.js';
import {
  SqliteMediaRepository,
  SqliteUserRepository,
} from './server/repository/sqlite/repositories.js';
import { SqliteMetadataCache } from './server/repository/sqlite/metadataCache.js';
import {
  BcryptPasswordHasher,
  JoseTokenService,
} from './server/infrastructure/auth/security.js';
import { KinopoiskMetadataProvider } from './server/infrastructure/kinopoisk/client.js';
import { AuthUseCase } from './server/usecase/authUseCase.js';
import { MediaUseCase } from './server/usecase/mediaUseCase.js';
import { createApiRouter } from './server/delivery/http/router.js';

async function bootstrap() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === 'production';

  // 1. Infrastructure & Repositories
  const db = initDatabase(process.env.DATABASE_URL);
  const userRepo = new SqliteUserRepository(db);
  const mediaRepo = new SqliteMediaRepository(db);
  const metadataCache = new SqliteMetadataCache(db);
  const hasher = new BcryptPasswordHasher(10);
  const tokenService = new JoseTokenService(process.env.JWT_SECRET);
  const metadataProvider = new KinopoiskMetadataProvider(
    process.env.KINOPOISK_API_KEY,
    metadataCache,
  );

  // 2. Use Cases
  const authUseCase = new AuthUseCase(
    userRepo,
    hasher,
    tokenService,
    process.env.INVITE_CODE,
  );
  const mediaUseCase = new MediaUseCase(mediaRepo, userRepo, metadataProvider);

  // 3. HTTP Delivery
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.use('/api', createApiRouter(authUseCase, mediaUseCase, () => createDatabaseSnapshot(db)));

  app.get('/kinohub-source.zip', (_req, res) => {
    const zipPath = path.resolve(process.cwd(), 'public', 'kinohub-source.zip');
    res.download(zipPath, 'kinohub-source.zip');
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Кинохаб server running on http://0.0.0.0:${port}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
