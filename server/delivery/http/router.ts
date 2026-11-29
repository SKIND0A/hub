import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  ICON_TYPES,
  MEDIA_CATEGORIES,
  POSTER_THEMES,
  type MediaCategory,
  type PublicUser,
} from '../../domain/entities.js';
import { AppError, type AuthUseCase } from '../../usecase/authUseCase.js';
import type { MediaUseCase } from '../../usecase/mediaUseCase.js';

const SESSION_COOKIE_NAME = 'kinohub_session';

interface AuthenticatedRequest extends Request {
  currentUser?: PublicUser;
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
): express.Router {
  const router = express.Router();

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

  router.post('/auth/login', async (req, res, next) => {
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

  // Admin account management (@serega assigns logins & passwords)
  router.post('/admin/users', requireAuth, async (req: AuthenticatedRequest, res, next) => {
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

  // Protected Hub & Media routes
  router.get('/hub', requireAuth, (_req, res) => {
    res.json(mediaUseCase.getHubOverview());
  });

  router.get('/media', requireAuth, (req, res) => {
    const category = parseCategoryParam(req.query.category);
    res.json(mediaUseCase.getCategoryView(category));
  });

  router.post('/media', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = createMediaSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Некорректные данные тайтла' });
        return;
      }
      const result = mediaUseCase.createMedia(parsed.data, req.currentUser!.id);
      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  });

  router.put('/media/:id/score', requireAuth, (req: AuthenticatedRequest, res, next) => {
    try {
      const parsed = scoreSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Оценка должна быть от 1 до 11 или пустой' });
        return;
      }
      const targetUserId = parsed.data.userId || req.currentUser!.id;
      mediaUseCase.setScore(req.params.id, targetUserId, parsed.data.score);
      res.json({ ok: true });
    } catch (err) {
      next(err);
    }
  });

  router.delete('/media/:id', requireAuth, (req, res, next) => {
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
