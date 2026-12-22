import { createHmac } from "node:crypto";

// B15 (D4): RFC 6238 codes (SHA-1, 30 seconds, 6 digits), what an authenticator app shows for the typed set-up key.

function base32Decode(text: string): Buffer {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  let bits = "";
  for (const char of text.toUpperCase().replace(/[\s=-]/g, "")) {
    const value = alphabet.indexOf(char);
    if (value < 0) throw new Error("The set-up key is not base32.");
    bits += value.toString(2).padStart(5, "0");
  }
  const bytes = bits.match(/.{8}/g) ?? [];
  return Buffer.from(bytes.map((byte) => parseInt(byte, 2)));
}

export function totp(key: string, at = Date.now()): string {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(at / 30_000)));
  const digest = createHmac("sha1", base32Decode(key)).update(counter).digest();
  const offset = digest[digest.length - 1]! & 0x0f;
  const code = (digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000;
  return String(code).padStart(6, "0");
}

/**
 * A code that stays valid long enough to be typed and checked, and differs from `previous` (each code works once).
 * Waits for the next 30-second step when needed.
 */
export async function freshTotp(key: string, previous?: string): Promise<string> {
  for (;;) {
    const left = 30_000 - (Date.now() % 30_000);
    const code = totp(key);
    if (left > 5_000 && code !== previous) return code;
    await new Promise((resolve) => setTimeout(resolve, left + 250));
  }
}
