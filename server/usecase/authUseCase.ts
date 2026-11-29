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

    if (!/^#[0-9a-fA-F]{6}$/.test(cmd.accentColor)) {
      throw new AppError('Некорректный формат HEX-цвета', 400);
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
      accentColor: cmd.accentColor,
    });

    return toPublicUser(created);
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
