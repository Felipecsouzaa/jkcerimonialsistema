import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";

/**
 * Tokens dos links públicos (anfitrião, convite, fornecedor).
 * - 32 bytes aleatórios em base64url (43 caracteres): impossível de adivinhar.
 * - No banco: token_hash (SHA-256, para achar o registro) + token_enc (AES-256-GCM),
 *   para a Jaciara copiar o mesmo link de novo. A chave fica fora do banco.
 */

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): Buffer {
  return createHash("sha256").update(token, "utf8").digest();
}

/** Formato aceito de token: evita consultar o banco com lixo. */
export function isTokenShape(value: string): boolean {
  return /^[A-Za-z0-9_-]{43}$/.test(value);
}

function key(): Buffer {
  const k = Buffer.from(serverEnv.tokenEncryptionKey, "base64");
  if (k.length !== 32) throw new Error("TOKEN_ENCRYPTION_KEY precisa ter 32 bytes em base64");
  return k;
}

/** iv (12) || tag (16) || texto cifrado */
export function encryptToken(token: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]);
}

export function decryptToken(payload: Buffer): string {
  const iv = payload.subarray(0, 12);
  const tag = payload.subarray(12, 28);
  const decipher = createDecipheriv("aes-256-gcm", key(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]).toString("utf8");
}

/** Novo token pronto para gravar. */
export function newStoredToken() {
  const token = generateToken();
  return { token, hash: hashToken(token), enc: encryptToken(token) };
}

export function safeEqual(a: Buffer, b: Buffer): boolean {
  return a.length === b.length && timingSafeEqual(a, b);
}

/** bytea para o PostgREST: string hex no formato "\x..." */
export function toBytea(buf: Buffer): string {
  return `\\x${buf.toString("hex")}`;
}

export function fromBytea(value: string): Buffer {
  return Buffer.from(value.replace(/^\\x/, ""), "hex");
}
