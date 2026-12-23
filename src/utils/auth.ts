import type { StudentAccountRecord } from '../types';

const STUDENT_ACCOUNTS_KEY = 'readingmn_student_accounts';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : '';
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPassword(password: string, existingSaltHex?: string): Promise<{ saltHex: string; hashHex: string }> {
  const enc = new TextEncoder();
  const saltBytes = existingSaltHex
    ? fromHex(existingSaltHex)
    : crypto.getRandomValues(new Uint8Array(16));
  const saltBuffer = saltBytes.buffer.slice(
    saltBytes.byteOffset,
    saltBytes.byteOffset + saltBytes.byteLength
  ) as ArrayBuffer;

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return {
    saltHex: toHex(saltBytes),
    hashHex: toHex(new Uint8Array(derivedBits)),
  };
}

export async function verifyPassword(password: string, saltHex: string, expectedHashHex: string): Promise<boolean> {
  if (!saltHex || !expectedHashHex) return false;
  const { hashHex } = await hashPassword(password, saltHex);
  return constantTimeEqual(hashHex, expectedHashHex);
}

function loadAccountsMap(): Record<string, StudentAccountRecord> {
  try {
    const raw = localStorage.getItem(STUDENT_ACCOUNTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, StudentAccountRecord>) : {};
  } catch {
    return {};
  }
}

function saveAccountsMap(map: Record<string, StudentAccountRecord>): void {
  try {
    localStorage.setItem(STUDENT_ACCOUNTS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage quota errors
  }
}

export function buildAccountKey(classCode: string, username: string): string {
  return `${classCode.trim().toUpperCase()}__${username.trim().toLowerCase()}`;
}

export interface StudentAuthResult {
  ok: boolean;
  error?: string;
  account?: StudentAccountRecord;
}

export async function registerStudentAccount(params: {
  classCode: string;
  username: string;
  displayName: string;
  password: string;
}): Promise<StudentAuthResult> {
  const cleanCode = params.classCode.trim().toUpperCase();
  const cleanUsername = params.username.trim();
  const cleanDisplayName = params.displayName.trim() || cleanUsername;
  const cleanPassword = params.password;

  if (cleanCode.length < 3) {
    return { ok: false, error: 'Багшийн өгсөн ангийн кодыг зөв оруулна уу.' };
  }
  if (cleanUsername.length < 2 || cleanUsername.length > 32) {
    return { ok: false, error: 'Нэвтрэх нэр 2–32 тэмдэгттэй байна.' };
  }
  if (!/^[a-zA-Z0-9а-яА-ЯөӨүҮёЁ._\-\s]+$/.test(cleanUsername)) {
    return { ok: false, error: 'Нэвтрэх нэрэнд тусгай тэмдэгт ашиглахгүй байна уу.' };
  }
  if (cleanPassword.length < 4) {
    return { ok: false, error: 'Нууц үг хамгийн багадаа 4 тэмдэгттэй байна.' };
  }

  const map = loadAccountsMap();
  const key = buildAccountKey(cleanCode, cleanUsername);
  if (map[key]) {
    return {
      ok: false,
      error: 'Энэ ангид уг нэвтрэх нэр бүртгэгдсэн байна. "Нэвтрэх" хэсгийг сонгоно уу.',
    };
  }

  const { saltHex, hashHex } = await hashPassword(cleanPassword);
  const record: StudentAccountRecord = {
    key,
    classCode: cleanCode,
    username: cleanUsername,
    displayName: cleanDisplayName,
    saltHex,
    hashHex,
    createdAt: new Date().toISOString(),
  };
  map[key] = record;
  saveAccountsMap(map);
  return { ok: true, account: record };
}

export async function authenticateStudentAccount(params: {
  classCode: string;
  username: string;
  password: string;
}): Promise<StudentAuthResult> {
  const cleanCode = params.classCode.trim().toUpperCase();
  const cleanUsername = params.username.trim();
  const cleanPassword = params.password;

  if (!cleanCode || !cleanUsername || !cleanPassword) {
    return { ok: false, error: 'Ангийн код, нэвтрэх нэр, нууц үгээ бүрэн оруулна уу.' };
  }

  const map = loadAccountsMap();
  const key = buildAccountKey(cleanCode, cleanUsername);
  const existing = map[key];
  if (!existing) {
    return {
      ok: false,
      error: 'Бүртгэл олдсонгүй. Ангийн код эсвэл нэвтрэх нэрээ шалгаад эсвэл шинээр бүртгүүлнэ үү.',
    };
  }

  const valid = await verifyPassword(cleanPassword, existing.saltHex, existing.hashHex);
  if (!valid) {
    return { ok: false, error: 'Нууц үг буруу байна. Дахин оролдоно уу.' };
  }
  return { ok: true, account: existing };
}
