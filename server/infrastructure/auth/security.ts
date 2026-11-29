import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import type { AuthTokenPayload, PasswordHasher, TokenService } from '../../domain/ports.js';

export class BcryptPasswordHasher implements PasswordHasher {
  private readonly rounds: number;

  constructor(rounds = 10) {
    this.rounds = rounds;
  }

  async hash(plain: string): Promise<string> {
    return bcrypt.hash(plain, this.rounds);
  }

  async compare(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }
}

export class JoseTokenService implements TokenService {
  private readonly secretKey: Uint8Array;
  private readonly expiresIn: string;

  constructor(secretFromEnv?: string, expiresIn = '30d') {
    const rawSecret =
      secretFromEnv && secretFromEnv.trim().length >= 16
        ? secretFromEnv.trim()
        : crypto.randomBytes(32).toString('hex');
    this.secretKey = new TextEncoder().encode(rawSecret);
    this.expiresIn = expiresIn;
  }

  async sign(payload: AuthTokenPayload): Promise<string> {
    return new SignJWT({
      sub: payload.userId,
      username: payload.username,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(this.expiresIn)
      .sign(this.secretKey);
  }

  async verify(token: string): Promise<AuthTokenPayload | null> {
    try {
      const { payload } = await jwtVerify(token, this.secretKey, {
        algorithms: ['HS256'],
      });
      if (typeof payload.sub !== 'string' || typeof payload.username !== 'string') {
        return null;
      }
      return {
        userId: payload.sub,
        username: payload.username,
      };
    } catch {
      return null;
    }
  }
}
