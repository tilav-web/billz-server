import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from 'crypto';

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';

const ALGO = 'aes-256-gcm';
const KEY_LEN = 32;
const IV_LEN = 12;
const TAG_LEN = 16;

/**
 * Universal kriptografik xizmat:
 * - hash() — SHA-256 (token hash, OTP hash uchun)
 * - bcrypt — parol va PIN
 * - AES-256-GCM — 2FA secret kabi reversible maxfiy ma'lumotlar uchun
 * - randomToken / randomDigits — generatsiya
 *
 * ENCRYPTION_KEY env-dan olinadi va scrypt orqali 32-baytli kalitga aylantiriladi.
 */
@Injectable()
export class CryptoService {
  private readonly encryptionKey: Buffer;

  constructor(config: ConfigService) {
    const raw = config.getOrThrow<string>('ENCRYPTION_KEY');
    // Foydalanuvchi base64 yoki oddiy matn berishi mumkin — scrypt bilan deterministik tarzda 32 baytga aylantiramiz.
    this.encryptionKey = scryptSync(raw, 'billz-enc-salt-v1', KEY_LEN);
  }

  hashSha256(value: string): string {
    return createHash('sha256').update(value).digest('hex');
  }

  async hashPassword(plain: string): Promise<string> {
    return bcrypt.hash(plain, 12);
  }

  async verifyPassword(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }

  async hashPin(plain: string): Promise<string> {
    return bcrypt.hash(plain, 8);
  }

  async verifyPin(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
  }

  encrypt(plain: string): string {
    const iv = randomBytes(IV_LEN);
    const cipher = createCipheriv(ALGO, this.encryptionKey, iv);
    const ciphertext = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return Buffer.concat([iv, tag, ciphertext]).toString('base64');
  }

  decrypt(payload: string): string {
    const data = Buffer.from(payload, 'base64');
    const iv = data.subarray(0, IV_LEN);
    const tag = data.subarray(IV_LEN, IV_LEN + TAG_LEN);
    const ciphertext = data.subarray(IV_LEN + TAG_LEN);
    const decipher = createDecipheriv(ALGO, this.encryptionKey, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  }

  randomToken(bytes: number = 32): string {
    return randomBytes(bytes).toString('base64url');
  }

  randomDigits(length: number = 6): string {
    const max = 10 ** length;
    const buf = randomBytes(4);
    const n = buf.readUInt32BE(0) % max;
    return n.toString().padStart(length, '0');
  }

  randomPassword(length: number = 12): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
    const chars: string[] = [];
    const buf = randomBytes(length);
    for (let i = 0; i < length; i += 1) {
      chars.push(alphabet[buf[i] % alphabet.length]);
    }
    return chars.join('');
  }
}
