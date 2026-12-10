import {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from "crypto";

const KEY_LENGTH = 64;

function deriveKey(password: string, salt: Buffer, keylen: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, keylen, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey as Buffer);
    });
  });
}

/**
 * Hash a password with scrypt. Format: scrypt$<salt-hex>$<hash-hex>
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await deriveKey(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * Verify a password against a stored value.
 *
 * Supports legacy plaintext values (seeded demo users): if the stored value
 * does not look like a scrypt hash it is compared directly, and `needsUpgrade`
 * tells the caller to re-hash on the way out.
 */
export async function verifyPassword(
  password: string,
  stored: string
): Promise<{ valid: boolean; needsUpgrade: boolean }> {
  if (!stored.startsWith("scrypt$")) {
    const input = Buffer.from(password, "utf8");
    const expected = Buffer.from(stored, "utf8");
    const valid =
      input.length === expected.length && timingSafeEqual(input, expected);
    return { valid, needsUpgrade: valid };
  }

  const parts = stored.split("$");
  if (parts.length !== 3) return { valid: false, needsUpgrade: false };

  const salt = Buffer.from(parts[1], "hex");
  const expected = Buffer.from(parts[2], "hex");
  const derived = await deriveKey(password, salt, expected.length);
  const valid =
    derived.length === expected.length && timingSafeEqual(derived, expected);
  return { valid, needsUpgrade: false };
}

/** Hash an opaque session token before storing it in the database. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}