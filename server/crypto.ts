import crypto from 'node:crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const BUFFER_MAGIC = Buffer.from('O360ENC1:', 'utf8');

export function isEncryptionKeyConfigured(): boolean {
  const raw = process.env.ONBOARD360_ENCRYPTION_KEY;
  return typeof raw === 'string' && raw.trim().length >= 16;
}

function deriveEncryptionKey(): Buffer | null {
  const raw = process.env.ONBOARD360_ENCRYPTION_KEY?.trim();
  if (!raw || raw.length < 16) return null;
  return crypto.scryptSync(raw, 'onboard360-at-rest-aes256gcm-v1', 32);
}

export function encryptAtRestText(plainText: string): { value: string; encrypted: boolean } {
  const key = deriveEncryptionKey();
  if (!key) {
    return { value: plainText, encrypted: false };
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  const envelope = JSON.stringify({
    __enc: 'aes-256-gcm-v1',
    iv: iv.toString('base64'),
    tag: tag.toString('base64'),
    data: ciphertext.toString('base64'),
  });
  return { value: envelope, encrypted: true };
}

export function decryptAtRestText(storedValue: string): string {
  if (!storedValue.startsWith('{')) return storedValue;
  try {
    const parsed = JSON.parse(storedValue) as {
      __enc?: string;
      iv?: string;
      tag?: string;
      data?: string;
    };
    if (parsed.__enc !== 'aes-256-gcm-v1' || !parsed.iv || !parsed.tag || !parsed.data) {
      return storedValue;
    }
    const key = deriveEncryptionKey();
    if (!key) {
      throw new Error('ONBOARD360_ENCRYPTION_KEY ausente para decifrar dados protegidos.');
    }
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'base64'));
    decipher.setAuthTag(Buffer.from(parsed.tag, 'base64'));
    const plain = Buffer.concat([
      decipher.update(Buffer.from(parsed.data, 'base64')),
      decipher.final(),
    ]);
    return plain.toString('utf8');
  } catch (err) {
    if (err instanceof Error && err.message.includes('ONBOARD360_ENCRYPTION_KEY')) {
      throw err;
    }
    return storedValue;
  }
}

export function encryptAtRestBuffer(plainBuffer: Buffer): { buffer: Buffer; encrypted: boolean } {
  const key = deriveEncryptionKey();
  if (!key) {
    return { buffer: plainBuffer, encrypted: false };
  }
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plainBuffer), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    buffer: Buffer.concat([BUFFER_MAGIC, iv, tag, encrypted]),
    encrypted: true,
  };
}

export function decryptAtRestBuffer(storedBuffer: Buffer): Buffer {
  if (
    storedBuffer.length < BUFFER_MAGIC.length + 28 ||
    !storedBuffer.subarray(0, BUFFER_MAGIC.length).equals(BUFFER_MAGIC)
  ) {
    return storedBuffer;
  }
  const key = deriveEncryptionKey();
  if (!key) {
    throw new Error('ONBOARD360_ENCRYPTION_KEY ausente para decifrar arquivo protegido.');
  }
  let offset = BUFFER_MAGIC.length;
  const iv = storedBuffer.subarray(offset, offset + 12);
  offset += 12;
  const tag = storedBuffer.subarray(offset, offset + 16);
  offset += 16;
  const ciphertext = storedBuffer.subarray(offset);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]);
}

// ==========================================
// RFC 6238 TOTP MFA IMPLEMENTATION
// ==========================================

function base32Encode(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buf.length; i++) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
  return base32Encode(crypto.randomBytes(20));
}

export function buildOtpAuthUri(params: { email: string; secret: string; issuer?: string }): string {
  const issuer = params.issuer || 'Onboard360';
  const label = encodeURIComponent(`${issuer}:${params.email}`);
  return `otpauth://totp/${label}?secret=${encodeURIComponent(params.secret)}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

export function computeTotpAtCounter(secret: string, counter: number): string {
  const key = base32Decode(secret);
  const counterBuf = Buffer.alloc(8);
  const high = Math.floor(counter / 0x100000000);
  const low = counter >>> 0;
  counterBuf.writeUInt32BE(high, 0);
  counterBuf.writeUInt32BE(low, 4);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binCode % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secret: string, code: string, windowSteps = 1): boolean {
  const cleaned = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleaned)) return false;

  const currentCounter = Math.floor(Date.now() / 1000 / 30);
  const candidateBuf = Buffer.from(cleaned, 'utf8');

  for (let delta = -windowSteps; delta <= windowSteps; delta++) {
    const expected = computeTotpAtCounter(secret, currentCounter + delta);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (candidateBuf.length === expectedBuf.length && crypto.timingSafeEqual(candidateBuf, expectedBuf)) {
      return true;
    }
  }
  return false;
}

export function generateRecoveryCodes(count = 6): string[] {
  const codes: string[] = [];
  for (let i = 0; i < count; i++) {
    const raw = crypto.randomBytes(5).toString('hex').toUpperCase();
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5, 10)}`);
  }
  return codes;
}

export function hashRecoveryCode(code: string): string {
  return crypto.createHash('sha256').update(code.trim().toUpperCase()).digest('hex');
}

export function wrapMfaSecret(secret: string): string {
  const res = encryptAtRestText(`TOTP:${secret}`);
  if (res.encrypted) return res.value;
  return `PLAIN:${secret}`;
}

export function unwrapMfaSecret(stored: string): string {
  const dec = decryptAtRestText(stored);
  if (dec.startsWith('TOTP:')) return dec.slice(5);
  if (dec.startsWith('PLAIN:')) return dec.slice(6);
  return dec;
}
