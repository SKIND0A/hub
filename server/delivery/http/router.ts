import fs from 'fs';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  ICON_TYPES,
  MEDIA_CATEGORIES,
  POSTER_THEMES,
  type MediaCategory,
  type PublicUser,
} from '../../domain/entities.js';
import { ADMIN_USERNAME, AppError, type AuthUseCase } from '../../usecase/authUseCase.js';
import type { MediaUseCase } from '../../usecase/mediaUseCase.js';
import type { DatabaseBackupInfo } from '../../repository/sqlite/database.js';

export interface DatabaseBackupService {
  createSnapshot: () => string;
  listBackups: () => DatabaseBackupInfo[];
  createBackup: () => DatabaseBackupInfo;
  resolveBackupPath: (filename: string) => string | null;
  deleteBackup: (filename: string) => boolean;
}

const SESSION_COOKIE_NAME = 'kinohub_session';
const MAX_MEDIA_BODY_BYTES = 128 * 1024; // 128 KB max for adding a single title or saga

interface AuthenticatedRequest extends Request {
  currentUser?: PublicUser;
}

class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly maxRequests: number;
  private readonly windowMs: number;
  private lastCleanup = Date.now();

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  check(key: string): { allowed: boolean; retryAfterSec: number } {
    const now = Date.now();
    const cutoff = now - this.windowMs;

    if (now - this.lastCleanup > this.windowMs && this.hits.size > 200) {
      for (const [k, timestamps] of this.hits.entries()) {
        const recent = timestamps.filter((t) => t > cutoff);
        if (recent.length === 0) this.hits.delete(k);
        else this.hits.set(k, recent);
      }
      this.lastCleanup = now;
    }

    const recent = (this.hits.get(key) ?? []).filter((t) => t > cutoff);
    if (recent.length >= this.maxRequests) {
      const oldest = recent[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
      this.hits.set(key, recent);
      return { allowed: false, retryAfterSec };
    }

    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true, retryAfterSec: 0 };
  }
}

function getClientKey(req: AuthenticatedRequest): string {
  if (req.currentUser?.id) return `u:${req.currentUser.id}`;
  return `ip:${req.ip || req.socket.remoteAddress || 'unknown'}`;
}

function createRateLimitMiddleware(
  limiter: SlidingWindowRateLimiter,
  message: string,
) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const result = limiter.check(getClientKey(req));
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      res.status(429).json({ error: message });
      return;
    }
    next();
  };
}

const loginSchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
});

const adminCreateUserSchema = z.object({
  username: z.string().min(2).max(24),
  displayName: z.string().min(2).max(32),
  password: z.string().min(4).max(72),
  iconType: z.enum(ICON_TYPES),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  nameColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
});

const updateProfileSchema = z.object({
  displayName: z.string().min(2).max(32).optional(),
  iconType: z.enum(ICON_TYPES).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  nameColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).nullable().optional(),
  avatarBase64: z.string().max(3_000_000).nullable().optional(),
  removeAvatar: z.boolean().optional(),
});

const adminSetPasswordSchema = z.object({
  password: z.string().min(4).max(72),
});

const createMediaSchema = z.object({
  category: z.enum(MEDIA_CATEGORIES),
  title: z.string().min(1).max(200),
  originalTitle: z.string().max(200).nullable().optional(),
  releaseYear: z.number().int().min(1880).max(2100).nullable().optional(),
  genres: z.string().max(300).default(''),
  externalId: z.string().max(64).nullable().optional(),
  externalUrl: z.string().max(500).nullable().optional(),
  posterUrl: z.string().max(1000).nullable().optional(),
  posterTheme: z.enum(POSTER_THEMES).optional(),
  initialScore: z.number().int().min(1).max(11).nullable().optional(),
  initialComment: z.string().max(500).nullable().optional(),
  addAsSaga: z.boolean().optional(),
  sagaName: z.string().max(200).nullable().optional(),
  sagaParts: z
    .array(
      z.object({
        externalId: z.string().max(64).nullable().optional(),
        title: z.string().min(1).max(200),
        originalTitle: z.string().max(200).nullable().optional(),
        releaseYear: z.number().int().min(1880).max(2100).nullable().optional(),
        posterUrl: z.string().max(1000).nullable().optional(),
        externalUrl: z.string().max(500).nullable().optional(),
        genres: z.array(z.string().max(40)).max(8).optional(),
        partOrder: z.number().int().min(1).max(100),
      }),
    )
    .max(30)
    .optional(),
});

const scoreSchema = z.object({
  userId: z.string().min(1).max(64).optional(),
  score: z.number().int().min(1).max(11).nullable(),
  comment: z.string().max(500).nullable().optional(),
});

function setSessionCookie(res: Response, token: string): void {
  const maxAge = 60 * 60 * 24 * 30;
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${maxAge}`,
  );
}

function clearSessionCookie(res: Response): void {
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`,
  );
}

function extractToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  const cookieToken = req.cookies?.[SESSION_COOKIE_NAME];
  if (typeof cookieToken === 'string' && cookieToken.trim()) {
    return cookieToken.trim();
  }
  return null;
}

function verifyCsrfProtection(req: Request): boolean {
  // Requests carrying an explicit Bearer token or X-Requested-With header are CSRF-safe
  if (req.headers.authorization?.startsWith('Bearer ')) {
    return true;
  }
  if (req.headers['x-requested-with'] === 'XMLHttpRequest') {
    return true;
  }
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string) || req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      return originHost === host;
    } catch {
      return false;
    }
  }
  return false;
}

function parseCategoryParam(raw: unknown): MediaCategory {
  const upper = String(raw || 'MOVIE').toUpperCase();
  const aliasMap: Record<string, MediaCategory> = {
    MOVIES: 'MOVIE',
    MOVIE: 'MOVIE',
    SERIES: 'SERIES',
    ANIME: 'ANIME',
    CARTOON: 'CARTOON',
    CARTOONS: 'CARTOON',
    MULT: 'CARTOON',
    MULTS: 'CARTOON',
    GAMES: 'GAME',
    GAME: 'GAME',
    BOOKS: 'BOOK',
    BOOK: 'BOOK',
  };
  return aliasMap[upper] ?? 'MOVIE';
}

export function createApiRouter(
  authUseCase: AuthUseCase,
  mediaUseCase: MediaUseCase,
  backupService?: DatabaseBackupService,
): express.Router {
  const router = express.Router();

  const loginRateLimit = createRateLimitMiddleware(
    new SlidingWindowRateLimiter(10, 60_000),
    'Слишком много попыток входа. Подождите минуту и попробуйте снова.',
  );
  const createMediaRateLimit = createRateLimitMiddleware(
    new SlidingWindowRateLimiter(15, 60_000),
    'Слишком много добавлений за минуту. Подождите немного и попробуйте снова.',
  );
  const mutationRateLimit = createRateLimitMiddleware(
    new SlidingWindowRateLimiter(60, 60_000),
    'Слишком много запросов. Подождите немного и попробуйте снова.',
  );

  const requireAuth = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction,
  ) => {
    try {
      if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
        if (!verifyCsrfProtection(req)) {
          res.status(403).json({ error: 'Запрос отклонён проверкой безопасности' });
          return;
        }
      }

      const token = extractToken(req);
      if (!token) {
        res.status(401).json({ error: 'Требуется авторизация' });
        return;
      }

      const user = await authUseCase.getSessionUser(token);
      if (!user) {
        res.status(401).json({ error: 'Сессия истекла, войдите снова' });
        return;
      }

      req.currentUser = user;
      next();
    } catch (err) {
      next(err);
    }
  };

  // Health
  router.get('/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Club members list (requires auth so member list is not exposed publicly)
  router.get('/users', requireAuth, (_req, res) => {
    res.json({ users: authUseCase.listPublicUsers() });
  });

  // Auth routes
  router.get('/auth/me', async (req, res, next) => {
    try {
      const token = extractToken(req);
      if (!token) {
        res.json({ user: null });
        return;
      }
      const user = await authUseCase.getSessionUser(token);
      res.json({ user });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/login', loginRateLimit, async (req, res, next) => {
    try {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Введите ник и пароль' });
        return;
      }
      const result = await authUseCase.login(parsed.data.username, parsed.data.password);
      setSessionCookie(res, result.token);
      res.json({ user: result.user, token: result.token });
    } catch (err) {
      next(err);
    }
  });

  router.post('/auth/logout', (_req, res) => {
    clearSessionCookie(res);
    res.json({ ok: true });
  });

  // Self profile customization (avatar PNG/JPG, name color, default icon & accent color)
  router.put('/profile', requireAuth, mutationRateLimit, (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = updateProfileSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Проверьте корректность настроек профиля' });
        return;
      }
      const updated = authUseCase.updateMyProfile(req.currentUser!, parsed.data);
      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  });

  // Serve user avatar image stored in SQLite (strict PNG/JPEG magic-byte verified)
  router.get('/users/:id/avatar', (req, res) => {
    const avatar = authUseCase.getUserAvatar(req.params.id);
    if (!avatar) {
      res.status(404).end();
      return;
    }
    res.setHeader('Content-Type', avatar.mime);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(avatar.data);
  });

  // Admin account management (@serega assigns logins & passwords)
  router.post('/admin/users', requireAuth, mutationRateLimit, async (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = adminCreateUserSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Проверьте корректность всех полей участника' });
        return;
      }
      const created = await authUseCase.createUserByAdmin(req.currentUser!, parsed.data);
      res.status(201).json({ user: created });
    } catch (err) {
      next(err);
    }
  });

  router.put(
    '/admin/users/:id/password',
    requireAuth,
    async (req: AuthenticatedRequest, res, next) => {
      try {
        const parsed = adminSetPasswordSchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json({ error: 'Пароль должен содержать от 4 до 72 символов' });
          return;
        }
        await authUseCase.setPasswordByAdmin(
          req.currentUser!,
          req.params.id,
          parsed.data.password,
        );
        res.json({ ok: true });
      } catch (err) {
        next(err);
      }
    },
  );

  router.delete('/admin/users/:id', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      authUseCase.deleteUserByAdmin(req.currentUser!, req.params.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Admin single-file SQLite database backup download & backup management
  router.get('/admin/database/download', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (req.currentUser!.username.toLowerCase() !== ADMIN_USERNAME) {
        throw new AppError('Доступно только администратору клуба (@serega)', 403);
      }
      if (!backupService) {
        throw new AppError('Экспорт базы данных не настроен', 501);
      }
      const snapshotPath = backupService.createSnapshot();
      res.setHeader('Content-Type', 'application/x-sqlite3');
      res.download(snapshotPath, 'sqlite.db', (err) => {
        fs.unlink(snapshotPath, () => {
          // Best-effort cleanup of temp snapshot
        });
        if (err && !res.headersSent) {
          next(err);
        }
      });
    } catch (err) {
      next(err);
    }
  });

  router.get('/admin/database/backups', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (req.currentUser!.username.toLowerCase() !== ADMIN_USERNAME) {
        throw new AppError('Доступно только администратору клуба (@serega)', 403);
      }
      if (!backupService) {
        res.json({ backups: [] });
        return;
      }
      res.json({ backups: backupService.listBackups() });
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/admin/database/backups',
    requireAuth,
    mutationRateLimit,
    (req: AuthenticatedRequest, res, next) => {
      try {
        if (req.currentUser!.username.toLowerCase() !== ADMIN_USERNAME) {
          throw new AppError('Доступно только администратору клуба (@serega)', 403);
        }
        if (!backupService) {
          throw new AppError('Резервное копирование не настроено', 501);
        }
        const created = backupService.createBackup();
        res.status(201).json({ backup: created, backups: backupService.listBackups() });
      } catch (err) {
        next(err);
      }
    },
  );

  router.get('/admin/database/backups/:name', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      if (req.currentUser!.username.toLowerCase() !== ADMIN_USERNAME) {
        throw new AppError('Доступно только администратору клуба (@serega)', 403);
      }
      if (!backupService) {
        throw new AppError('Резервное копирование не настроено', 501);
      }
      const filePath = backupService.resolveBackupPath(req.params.name);
      if (!filePath || !fs.existsSync(filePath)) {
        throw new AppError('Бэкап не найден', 404);
      }
      res.setHeader('Content-Type', 'application/x-sqlite3');
      res.download(filePath, req.params.name);
    } catch (err) {
      next(err);
    }
  });

  router.delete(
    '/admin/database/backups/:name',
    requireAuth,
    mutationRateLimit,
    (req: AuthenticatedRequest, res, next) => {
      try {
        if (req.currentUser!.username.toLowerCase() !== ADMIN_USERNAME) {
          throw new AppError('Доступно только администратору клуба (@serega)', 403);
        }
        if (!backupService) {
          throw new AppError('Резервное копирование не настроено', 501);
        }
        const deleted = backupService.deleteBackup(req.params.name);
        if (!deleted) {
          throw new AppError('Бэкап не найден', 404);
        }
        res.json({ ok: true, backups: backupService.listBackups() });
      } catch (err) {
        next(err);
      }
    },
  );

  // Protected Hub & Media routes
  router.get('/hub', requireAuth, (_req, res) => {
    res.json(mediaUseCase.getHubOverview());
  });

  router.get('/media', requireAuth, (req, res) => {
    const category = parseCategoryParam(req.query.category);
    res.json(mediaUseCase.getCategoryView(category));
  });

  router.post('/media', requireAuth, createMediaRateLimit, (req: AuthenticatedRequest, res, next) => {
    try {
      const contentLength = Number(req.headers['content-length'] ?? 0);
      if (Number.isFinite(contentLength) && contentLength > MAX_MEDIA_BODY_BYTES) {
        res.status(413).json({ error: 'Слишком большой запрос на добавление тайтла' });
        return;
      }
      if (Array.isArray(req.body) || typeof req.body !== 'object' || req.body === null) {
        res.status(400).json({
          error: 'За один запрос можно добавить только один тайтл или одну сагу',
        });
        return;
      }
      if (Buffer.byteLength(JSON.stringify(req.body), 'utf8') > MAX_MEDIA_BODY_BYTES) {
        res.status(413).json({ error: 'Слишком большой запрос на добавление тайтла' });
        return;
      }
      const parsed = createMediaSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: 'Некорректные данные тайтла или превышен лимит частей саги (макс. 30)',
        });
        return;
      }
      const result = mediaUseCase.createMedia(parsed.data, req.currentUser!.id);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.put('/media/:id/score', requireAuth, mutationRateLimit, (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = scoreSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Оценка должна быть от 1 до 11 или пустой' });
        return;
      }
      const targetUserId = parsed.data.userId || req.currentUser!.id;
      mediaUseCase.setScore(
        req.params.id,
        targetUserId,
        parsed.data.score,
        parsed.data.comment,
      );
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/media/:id', requireAuth, mutationRateLimit, (req, res, next) => {
    try {
      mediaUseCase.deleteMedia(req.params.id);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  // Smart metadata lookup (/api/metadata/lookup & /api/kinopoisk alias)
  const handleLookup = async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : '';
      const category = parseCategoryParam(req.query.category);
      const payload = await mediaUseCase.lookupMetadata(q, category);
      res.json(payload);
    } catch (err) {
      next(err);
    }
  };

  router.get('/metadata/lookup', requireAuth, handleLookup);
  router.get('/kinopoisk', requireAuth, handleLookup);

  router.get('/metadata/sequels', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
      const externalId = typeof req.query.externalId === 'string' ? req.query.externalId.trim() : '';
      if (!/^\d{1,12}$/.test(externalId)) {
        res.json({ sagaName: null, sagaParts: [] });
        return;
      }
      const title =
        typeof req.query.title === 'string' ? req.query.title.trim().slice(0, 200) : '';
      const originalTitle =
        typeof req.query.originalTitle === 'string' && req.query.originalTitle.trim()
          ? req.query.originalTitle.trim().slice(0, 200)
          : null;
      const yearRaw =
        typeof req.query.releaseYear === 'string' ? parseInt(req.query.releaseYear, 10) : NaN;
      const releaseYear = Number.isFinite(yearRaw) && yearRaw >= 1880 && yearRaw <= 2100 ? yearRaw : null;
      const posterUrl =
        typeof req.query.posterUrl === 'string' && req.query.posterUrl.trim()
          ? req.query.posterUrl.trim().slice(0, 1000)
          : null;
      const genresRaw = typeof req.query.genres === 'string' ? req.query.genres : '';
      const genres = genresRaw
        .split(',')
        .map((g) => g.trim())
        .filter(Boolean)
        .slice(0, 6);
      const isSeries = req.query.isSeries === '1' || req.query.isSeries === 'true';

      const payload = await mediaUseCase.lookupSequels({
        externalId,
        title: title || `Кинопоиск #${externalId}`,
        originalTitle,
        releaseYear,
        posterUrl,
        genres,
        isSeries,
      });
      res.json(payload);
    } catch (err) {
      next(err);
    }
  });

  // Error handler
  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('[API Error]', err);
    res.status(500).json({ error: 'Внутренняя ошибка сервера' });
  });

  return router;
}
