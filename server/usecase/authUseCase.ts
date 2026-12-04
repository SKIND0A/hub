import crypto from 'crypto';
import {
  ICON_TYPES,
  toPublicUser,
  type IconType,
  type PublicUser,
} from '../domain/entities.js';
import type {
  PasswordHasher,
  TokenService,
  UserRepository,
} from '../domain/ports.js';

export const ADMIN_USERNAME = 'serega';

export class AppError extends Error {
  public readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface AuthResult {
  user: PublicUser;
  token: string;
}

export interface AdminCreateUserCommand {
  username: string;
  displayName: string;
  password: string;
  iconType: IconType;
  accentColor: string;
  nameColor?: string | null;
}

export interface UpdateProfileCommand {
  displayName?: string;
  iconType?: IconType;
  accentColor?: string;
  nameColor?: string | null;
  avatarBase64?: string | null;
  removeAvatar?: boolean;
}

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const USER_ID_RE = /^[a-zA-Z0-9_-]{2,64}$/;

function detectAllowedImageMime(buf: Buffer): 'image/png' | 'image/jpeg' | null {
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  return null;
}

export class AuthUseCase {
  private readonly users: UserRepository;
  private readonly hasher: PasswordHasher;
  private readonly tokens: TokenService;

  constructor(
    users: UserRepository,
    hasher: PasswordHasher,
    tokens: TokenService,
    _unusedInviteCode?: string,
  ) {
    this.users = users;
    this.hasher = hasher;
    this.tokens = tokens;
  }

  private assertAdmin(actor: PublicUser): void {
    if (actor.username.toLowerCase() !== ADMIN_USERNAME) {
      throw new AppError('Доступно только администратору клуба (@serega)', 403);
    }
  }

  listPublicUsers(): PublicUser[] {
    return this.users.findAll().map(toPublicUser);
  }

  async login(username: string, password: string): Promise<AuthResult> {
    const cleanUsername = username.trim().replace(/^@+/, '').toLowerCase();
    const user = this.users.findByUsername(cleanUsername);
    if (!user) {
      throw new AppError('Неверный ник или пароль', 401);
    }

    const ok = await this.hasher.compare(password, user.passwordHash);
    if (!ok) {
      throw new AppError('Неверный ник или пароль', 401);
    }

    const token = await this.tokens.sign({
      userId: user.id,
      username: user.username,
    });

    return {
      user: toPublicUser(user),
      token,
    };
  }

  async createUserByAdmin(
    actor: PublicUser,
    cmd: AdminCreateUserCommand,
  ): Promise<PublicUser> {
    this.assertAdmin(actor);

    const username = cmd.username.trim().replace(/^@+/, '').toLowerCase();
    if (!/^[a-z0-9_-]{2,24}$/.test(username)) {
      throw new AppError(
        'Ник должен содержать 2–24 символа (латиница, цифры, _ или -)',
        400,
      );
    }

    const displayName = cmd.displayName.trim();
    if (displayName.length < 2 || displayName.length > 32) {
      throw new AppError('Имя должно содержать от 2 до 32 символов', 400);
    }

    if (cmd.password.length < 4 || cmd.password.length > 72) {
      throw new AppError('Пароль должен содержать от 4 до 72 символов', 400);
    }

    if (!ICON_TYPES.includes(cmd.iconType)) {
      throw new AppError('Некорректный тип иконки', 400);
    }

    if (!HEX_COLOR_RE.test(cmd.accentColor)) {
      throw new AppError('Некорректный формат HEX-цвета', 400);
    }

    let nameColor: string | null = null;
    if (cmd.nameColor !== undefined && cmd.nameColor !== null && cmd.nameColor !== '') {
      if (!HEX_COLOR_RE.test(cmd.nameColor)) {
        throw new AppError('Некорректный формат цвета имени', 400);
      }
      nameColor = cmd.nameColor.toLowerCase();
    }

    if (this.users.findByUsername(username)) {
      throw new AppError('Участник с таким ником уже существует', 409);
    }

    const passwordHash = await this.hasher.hash(cmd.password);
    const created = this.users.create({
      id: `usr_${crypto.randomBytes(6).toString('hex')}`,
      username,
      displayName,
      passwordHash,
      iconType: cmd.iconType,
      accentColor: cmd.accentColor.toLowerCase(),
      nameColor,
    });

    return toPublicUser(created);
  }

  updateMyProfile(actor: PublicUser, cmd: UpdateProfileCommand): PublicUser {
    const patch: {
      displayName?: string;
      iconType?: IconType;
      accentColor?: string;
      nameColor?: string | null;
      avatarUrl?: string | null;
      avatarData?: Buffer | null;
      avatarMime?: string | null;
    } = {};

    if (cmd.displayName !== undefined) {
      const displayName = cmd.displayName.trim();
      if (displayName.length < 2 || displayName.length > 32) {
        throw new AppError('Имя должно содержать от 2 до 32 символов', 400);
      }
      patch.displayName = displayName;
    }

    if (cmd.iconType !== undefined) {
      if (!ICON_TYPES.includes(cmd.iconType)) {
        throw new AppError('Некорректный тип иконки', 400);
      }
      patch.iconType = cmd.iconType;
    }

    if (cmd.accentColor !== undefined) {
      if (!HEX_COLOR_RE.test(cmd.accentColor)) {
        throw new AppError('Некорректный формат HEX-цвета значка', 400);
      }
      patch.accentColor = cmd.accentColor.toLowerCase();
    }

    if (cmd.nameColor !== undefined) {
      if (cmd.nameColor === null || cmd.nameColor === '') {
        patch.nameColor = null;
      } else {
        if (!HEX_COLOR_RE.test(cmd.nameColor)) {
          throw new AppError('Некорректный формат HEX-цвета имени', 400);
        }
        patch.nameColor = cmd.nameColor.toLowerCase();
      }
    }

    if (cmd.removeAvatar) {
      patch.avatarUrl = null;
      patch.avatarData = null;
      patch.avatarMime = null;
    } else if (typeof cmd.avatarBase64 === 'string' && cmd.avatarBase64.trim().length > 0) {
      const raw = cmd.avatarBase64.trim();
      const base64Body = raw.includes(',') ? raw.slice(raw.indexOf(',') + 1) : raw;
      if (base64Body.length > 3_000_000) {
        throw new AppError('Файл аватарки слишком большой (максимум 2 МБ)', 400);
      }
      const decoded = Buffer.from(base64Body, 'base64');
      if (decoded.length === 0 || decoded.length > MAX_AVATAR_BYTES) {
        throw new AppError('Файл аватарки должен быть не больше 2 МБ', 400);
      }
      const detectedMime = detectAllowedImageMime(decoded);
      if (!detectedMime) {
        throw new AppError('Поддерживаются только изображения в формате PNG или JPG', 400);
      }
      patch.avatarData = decoded;
      patch.avatarMime = detectedMime;
      patch.avatarUrl = `/api/users/${encodeURIComponent(actor.id)}/avatar?v=${Date.now()}`;
    }

    const updated = this.users.updateProfile(actor.id, patch);
    if (!updated) {
      throw new AppError('Пользователь не найден', 404);
    }
    return toPublicUser(updated);
  }

  getUserAvatar(userId: string): { data: Buffer; mime: 'image/png' | 'image/jpeg' } | null {
    if (!USER_ID_RE.test(userId)) {
      return null;
    }
    const avatar = this.users.findAvatarById(userId);
    if (!avatar) {
      return null;
    }
    const verifiedMime = detectAllowedImageMime(avatar.data);
    if (!verifiedMime) {
      return null;
    }
    return {
      data: avatar.data,
      mime: verifiedMime,
    };
  }

  async setPasswordByAdmin(
    actor: PublicUser,
    targetUserId: string,
    newPassword: string,
  ): Promise<void> {
    this.assertAdmin(actor);

    if (newPassword.length < 4 || newPassword.length > 72) {
      throw new AppError('Пароль должен содержать от 4 до 72 символов', 400);
    }

    const target = this.users.findById(targetUserId);
    if (!target) {
      throw new AppError('Участник не найден', 404);
    }

    const passwordHash = await this.hasher.hash(newPassword);
    this.users.updatePassword(targetUserId, passwordHash);
  }

  deleteUserByAdmin(actor: PublicUser, targetUserId: string): void {
    this.assertAdmin(actor);

    const target = this.users.findById(targetUserId);
    if (!target) {
      throw new AppError('Участник не найден', 404);
    }
    if (target.username.toLowerCase() === ADMIN_USERNAME) {
      throw new AppError('Нельзя удалить аккаунт администратора', 400);
    }

    this.users.deleteById(targetUserId);
  }

  async getSessionUser(token: string): Promise<PublicUser | null> {
    const payload = await this.tokens.verify(token);
    if (!payload) return null;
    const user = this.users.findById(payload.userId);
    return user ? toPublicUser(user) : null;
  }
}
