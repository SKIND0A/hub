import 'dotenv/config';
import path from 'path';
import express from 'express';
import cookieParser from 'cookie-parser';
import { createServer as createViteServer } from 'vite';
import {
  checkpointDatabase,
  createDatabaseBackup,
  createDatabaseSnapshot,
  deleteDatabaseBackup,
  initDatabase,
  listDatabaseBackups,
  resolveBackupDir,
  resolveBackupFilePath,
  startAutoBackupScheduler,
} from './server/repository/sqlite/database.js';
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
  const backupDir = resolveBackupDir(process.env.DATABASE_URL);
  const stopAutoBackup = startAutoBackupScheduler(db, backupDir, 6);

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
  app.use(express.json({ limit: '4mb' }));
  app.use(cookieParser());

  app.use(
    '/api',
    createApiRouter(authUseCase, mediaUseCase, {
      createSnapshot: () => createDatabaseSnapshot(db),
      listBackups: () => listDatabaseBackups(backupDir),
      createBackup: () => createDatabaseBackup(db, backupDir, 'manual'),
      resolveBackupPath: (name) => resolveBackupFilePath(backupDir, name),
      deleteBackup: (name) => deleteDatabaseBackup(backupDir, name),
    }),
  );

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

  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Кинохаб server running on http://0.0.0.0:${port}`);
  });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}, flushing SQLite WAL and shutting down...`);
    stopAutoBackup();
    server.close(() => {
      checkpointDatabase(db, 'TRUNCATE');
      try {
        db.close();
      } catch {
        // Ignore close errors
      }
      process.exit(0);
    });
    setTimeout(() => {
      checkpointDatabase(db, 'TRUNCATE');
      try {
        db.close();
      } catch {
        // Ignore close errors
      }
      process.exit(0);
    }, 5_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
