import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// scrypt is deliberately slow and memory-hungry, so guessing passwords from a stolen hash
// takes years instead of seconds. Built into Node: no extra dependency.
const PARAMS = { N: 2 ** 15, r: 8, p: 1 }; // ~32MB and ~50-100ms per hash
const KEY_LENGTH = 64;
const MAX_MEM = 64 * 1024 * 1024; // Node's default limit (32MB) is just below what N=2^15 needs

function scryptAsync(password: string, salt: Buffer, keylen: number, options: ScryptOptions) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, keylen, options, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(password: string): Promise<string> {
  // A random salt per password: two users with the same password get different hashes.
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, KEY_LENGTH, { ...PARAMS, maxmem: MAX_MEM });
  // The parameters are stored with the hash, so they can be raised later without breaking old hashes.
  return ["scrypt", PARAMS.N, PARAMS.r, PARAMS.p, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [algo, N, r, p, saltB64, keyB64] = stored.split("$");
  if (algo !== "scrypt" || !keyB64) return false;
  const expected = Buffer.from(keyB64, "base64");
  const actual = await scryptAsync(password, Buffer.from(saltB64, "base64"), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
    maxmem: MAX_MEM,
  });
  // Constant-time compare: a normal === stops at the first different byte, and that timing
  // difference can leak how much of a guess was right.
  return timingSafeEqual(actual, expected);
}

// Used when the email does not exist, so a failed login takes the same time either way.
// Otherwise an attacker could tell which emails have accounts by how fast the API answers.
const DUMMY_HASH = hashPassword("dummy-password-for-timing");
export async function burnPasswordCheck(password: string): Promise<void> {
  await verifyPassword(password, await DUMMY_HASH);
}
