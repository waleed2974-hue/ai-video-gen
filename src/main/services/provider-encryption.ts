import { createCipheriv, createDecipheriv, randomBytes, scrypt } from 'node:crypto';
import path from 'node:path';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { app } from 'electron';

const ALGORITHM = 'aes-256-gcm';
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const TAG_LENGTH = 16;
const SALT_LENGTH = 16;
const SCRYPT_N = 2 ** 15;
const SCRYPT_R = 8;
const SCRYPT_P = 1;

/**
 * Derives an encryption key from a machine-bound secret using scrypt.
 * The secret is derived from the app's userData path so each installation
 * has a unique key. The derived key is cached in memory after first use.
 */
let derivedKey: Buffer | null = null;

async function getDerivedKey(): Promise<Buffer> {
  if (derivedKey) return derivedKey;

  const userData = app.getPath('userData');
  const saltSource = path.join(userData, 'provider-encryption-salt.txt');

  // Generate or load a persistent salt bound to this installation.
  let salt: Buffer;
  try {
    salt = await readFile(saltSource);
    if (salt.length !== SALT_LENGTH) {
      throw new Error('Invalid salt length');
    }
  } catch {
    salt = randomBytes(SALT_LENGTH);
    await mkdir(path.dirname(saltSource), { recursive: true });
    await writeFile(saltSource, salt);
  }

  // Use the app name + executable path as the password input so the key is
  // bound to this specific installation.
  const password = `reelforge-ai-${app.getPath('exe')}-${app.getName()}`;

  const key = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, KEY_LENGTH, {
      N: SCRYPT_N,
      r: SCRYPT_R,
      p: SCRYPT_P,
      maxmem: 128 * 1024 * 1024,
    }, (err, keyBuffer) => {
      if (err) reject(err);
      else resolve(keyBuffer);
    });
  });

  derivedKey = key;
  return key;
}

function encodeEncrypted(iv: Buffer, tag: Buffer, ciphertext: Buffer): string {
  return Buffer.concat([iv, tag, ciphertext]).toString('base64');
}

function decodeEncrypted(input: string): { iv: Buffer; tag: Buffer; ciphertext: Buffer } {
  const buf = Buffer.from(input, 'base64');
  if (buf.length < IV_LENGTH + TAG_LENGTH) {
    throw new Error('Encrypted payload too short');
  }

  const iv = buf.subarray(0, IV_LENGTH);
  const tag = buf.subarray(IV_LENGTH, IV_LENGTH + TAG_LENGTH);
  const ciphertext = buf.subarray(IV_LENGTH + TAG_LENGTH);

  return { iv, tag, ciphertext };
}

/**
 * Encrypts a plaintext string. Returns a base64-encoded string safe for JSON storage.
 */
export async function encrypt(plaintext: string): Promise<string> {
  const key = await getDerivedKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const ciphertext = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ]);

  const tag = cipher.getAuthTag();

  return encodeEncrypted(iv, tag, ciphertext);
}

/**
 * Decrypts a base64-encoded encrypted string back to plaintext.
 * Throws if the payload is tampered with or the key has changed.
 */
export async function decrypt(encrypted: string): Promise<string> {
  const key = await getDerivedKey();
  const { iv, tag, ciphertext } = decodeEncrypted(encrypted);

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return plaintext.toString('utf8');
}
