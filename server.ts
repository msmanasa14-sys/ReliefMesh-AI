import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { SEED_RESCUE_TEAMS, SEED_SOS_REQUESTS, SEED_VOICE_NOTES } from './src/data/seedData.ts';
import {
  DEFAULT_PRIORITY_CONFIG,
  assessCriticalEmergencyQueue,
  categoryDefaultEquipment,
  categoryDefaultSkills,
  evaluateCriticalFactors,
  evaluateTeamForRequest,
  hydrateTeamDefaults,
  resolveRequestCity,
} from './src/lib/criticalPriorityEngine.ts';
import {
  GEMINI_RETRY_DELAYS_MS,
  extractGeminiErrorInfo,
  sanitizePublicErrorMessage,
  withGeminiRetry,
} from './src/lib/geminiRetry.ts';
import type {
  AuditLogEntry,
  AuthUser,
  CriticalAssessment,
  IncidentLocation,
  Language,
  PriorityEngineConfig,
  RequestStatus,
  RescueTeam,
  SOSRequest,
  TeamAvailability,
  TeamCategory,
  UrgencyLevel,
  UserRole,
  VoiceNoteMessage,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DB_DIR = process.env.RELIEFMESH_DB_DIR
  ? path.resolve(process.env.RELIEFMESH_DB_DIR)
  : __dirname;
const SOS_DB_PATH = path.resolve(DB_DIR, '.reliefmesh_sos_db.json');
const USERS_DB_PATH = path.resolve(DB_DIR, '.reliefmesh_users_db.json');
const TEAMS_DB_PATH = path.resolve(DB_DIR, '.reliefmesh_teams_db.json');
const VOICE_NOTES_DB_PATH = path.resolve(DB_DIR, '.reliefmesh_voice_notes_db.json');
const SESSIONS_DB_PATH = path.resolve(DB_DIR, '.reliefmesh_sessions_db.json');
const AUDIT_DB_PATH = path.resolve(DB_DIR, '.reliefmesh_audit_db.json');
const CONFIG_DB_PATH = path.resolve(DB_DIR, '.reliefmesh_priority_config.json');

const DEFAULT_OWNER_ID = 'citizen-anonymous';
const DEMO_SOS_ID_SET = new Set(SEED_SOS_REQUESTS.map((r) => r.id));
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const NON_GUESSABLE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function sanitizeText(input: unknown, maxLen: number): string {
  return String(input ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

function getClientIp(req: express.Request): string {
  const xff = req.headers['x-forwarded-for'];
  const raw = Array.isArray(xff) ? xff[0] : xff;
  const firstHop = typeof raw === 'string' ? raw.split(',')[0].trim() : '';
  return firstHop || req.ip || req.socket.remoteAddress || 'unknown';
}

function createIpRateLimiter(options: { windowMs: number; max: number; message: string }) {
  const buckets = new Map<string, number[]>();
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const ip = getClientIp(req);
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const prev = (buckets.get(ip) || []).filter((ts) => ts > cutoff);
    if (prev.length >= options.max) {
      res.status(429).json({
        error: options.message,
        code: 'RATE_LIMITED',
      });
      return;
    }
    prev.push(now);
    buckets.set(ip, prev);
    if (buckets.size > 1000) {
      for (const [key, list] of buckets.entries()) {
        const fresh = list.filter((ts) => ts > cutoff);
        if (fresh.length === 0) buckets.delete(key);
        else buckets.set(key, fresh);
      }
    }
    next();
  };
}

const sosSubmitLimiter = createIpRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 50,
  message: 'Too many SOS submissions from this connection. Please wait a few minutes or track your existing Request ID.',
});

const trackLimiter = createIpRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 25,
  message: 'Too many tracking verification attempts. Please wait a few minutes before retrying.',
});

const publicUtilityLimiter = createIpRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 60,
  message: 'Too many requests in a short time. Please wait a moment and try again.',
});

const aiConversationLimiter = createIpRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 120,
  message: 'Too many assistant requests in a short time. Please pause briefly and try again.',
});

const operatorLoginLimiter = createIpRateLimiter({
  windowMs: 10 * 60 * 1000,
  max: 40,
  message: 'Too many login attempts. Please wait a few minutes before retrying.',
});

const failedTrackAttempts = new Map<string, { count: number; lockedUntil: number }>();

function generateNonGuessableSosId(existing: SOSRequest[]): string {
  const existingIds = new Set(existing.map((r) => r.id));
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const bytes = crypto.randomBytes(8);
    let suffix = '';
    for (let i = 0; i < 8; i += 1) {
      suffix += NON_GUESSABLE_ALPHABET[bytes[i] % NON_GUESSABLE_ALPHABET.length];
    }
    const candidate = `RM-2026-${suffix}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  return `RM-2026-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

function generateTrackingToken(): string {
  return crypto.randomBytes(24).toString('base64url');
}

function hashTrackingToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyCitizenTrackingProof(
  record: SOSRequest,
  trackingToken?: string,
  phoneVerification?: string
): 'token' | 'phone' | null {
  const cleanToken = typeof trackingToken === 'string' ? trackingToken.trim() : '';
  if (cleanToken && record.trackingSecretHash) {
    const candidateHash = hashTrackingToken(cleanToken);
    if (safeEqualText(candidateHash, record.trackingSecretHash)) {
      return 'token';
    }
  }

  const inputDigits = typeof phoneVerification === 'string' ? phoneVerification.replace(/\D/g, '') : '';
  const recordDigits = String(record.phone || '').replace(/\D/g, '');
  if (inputDigits.length >= 4 && recordDigits.length >= 4) {
    if (inputDigits.length === 4) {
      if (safeEqualText(inputDigits, recordDigits.slice(-4))) {
        return 'phone';
      }
    } else if (
      safeEqualText(inputDigits, recordDigits) ||
      (inputDigits.length >= 7 &&
        recordDigits.length >= 7 &&
        safeEqualText(inputDigits.slice(-7), recordDigits.slice(-7)))
    ) {
      return 'phone';
    }
  }

  return null;
}

function maskPhoneNumber(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 4) return '••••';
  return `••••••${digits.slice(-4)}`;
}

interface StoredUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  username?: string;
  phone?: string;
  passwordHash: string;
  createdAt: string;
}

interface SessionTokenPayload {
  jti: string;
  userId: string;
  role: UserRole;
  name: string;
  email: string;
  username?: string;
  phone?: string;
  iat: number;
  exp: number;
}

interface SessionsStore {
  revokedJtis: string[];
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthUser;
      authJti?: string;
    }
  }
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hashHex] = parts;
  if (!salt || !hashHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hashHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

function sanitizeUser(user: StoredUser): AuthUser {
  return {
    id: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    username: user.username,
    phone: user.phone,
  };
}

function readSessionsDb(): SessionsStore {
  try {
    if (fs.existsSync(SESSIONS_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SESSIONS_DB_PATH, 'utf-8')) as Partial<SessionsStore>;
      if (Array.isArray(parsed.revokedJtis)) {
        return { revokedJtis: parsed.revokedJtis.slice(-500) };
      }
    }
  } catch {
    // ignore read error
  }
  return { revokedJtis: [] };
}

const SESSION_COOKIE_NAME = 'reliefmesh_op_session';

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      result[key] = decodeURIComponent(rawVal);
    } catch {
      result[key] = rawVal;
    }
  }
  return result;
}

function isHttpsRequest(req: express.Request): boolean {
  const xfProto = req.headers['x-forwarded-proto'];
  const proto = Array.isArray(xfProto) ? xfProto[0] : xfProto;
  return (
    req.secure ||
    (typeof proto === 'string' && proto.split(',')[0].trim().toLowerCase() === 'https')
  );
}

function buildSessionCookieString(
  req: express.Request,
  value: string,
  maxAgeSeconds: number
): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSeconds}`,
  ];
  if (isHttpsRequest(req)) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  if (maxAgeSeconds === 0) {
    parts.push('Expires=Thu, 01 Jan 1970 00:00:00 GMT');
  }
  return parts.join('; ');
}

function setSessionCookie(req: express.Request, res: express.Response, token: string): void {
  res.append('Set-Cookie', buildSessionCookieString(req, token, 60 * 60 * 24 * 7));
}

function clearSessionCookie(req: express.Request, res: express.Response): void {
  res.append('Set-Cookie', buildSessionCookieString(req, '', 0));
}

function hasValidCookieMutationCheck(req: express.Request): boolean {
  if (typeof req.headers['x-requested-with'] === 'string' && req.headers['x-requested-with'].trim()) {
    return true;
  }
  const xfHost = req.headers['x-forwarded-host'];
  const expectedHost = (Array.isArray(xfHost) ? xfHost[0] : xfHost) || req.headers.host;
  const originOrReferer = req.headers.origin || req.headers.referer;
  if (typeof originOrReferer === 'string' && expectedHost) {
    try {
      const parsed = new URL(originOrReferer);
      return parsed.host.toLowerCase() === expectedHost.split(',')[0].trim().toLowerCase();
    } catch {
      return false;
    }
  }
  return false;
}

function revokeJti(jti: string): void {
  const store = readSessionsDb();
  if (!store.revokedJtis.includes(jti)) {
    store.revokedJtis.push(jti);
    if (store.revokedJtis.length > 500) {
      store.revokedJtis = store.revokedJtis.slice(-500);
    }
    atomicWriteJson(SESSIONS_DB_PATH, store);
  }
}

function isJtiRevoked(jti: string): boolean {
  const store = readSessionsDb();
  return store.revokedJtis.includes(jti);
}

function createSessionToken(user: StoredUser): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionTokenPayload = {
    jti: crypto.randomUUID(),
    userId: user.id,
    role: user.role,
    name: user.name,
    email: user.email,
    username: user.username,
    phone: user.phone,
    iat: now,
    exp: now + 60 * 60 * 24 * 7,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyTokenString(token: string): SessionTokenPayload | null {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionTokenPayload;
    if (
      !parsed ||
      typeof parsed.jti !== 'string' ||
      !parsed.jti ||
      typeof parsed.userId !== 'string' ||
      !parsed.userId ||
      parsed.role !== 'operator'
    ) {
      return null;
    }
    if (typeof parsed.exp !== 'number' || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (isJtiRevoked(parsed.jti)) return null;
    return parsed;
  } catch {
    return null;
  }
}

function verifySessionToken(
  req: express.Request
): { payload: SessionTokenPayload; source: 'bearer' | 'cookie' } | null {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    const payload = verifyTokenString(token);
    if (payload) return { payload, source: 'bearer' };
    return null;
  }

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken) {
    const payload = verifyTokenString(cookieToken);
    if (payload) return { payload, source: 'cookie' };
  }
  return null;
}

function readUsersDb(): StoredUser[] {
  try {
    if (fs.existsSync(USERS_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(USERS_DB_PATH, 'utf-8'));
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (u): u is StoredUser =>
            Boolean(u) && u.role === 'operator' && typeof u.passwordHash === 'string'
        );
      }
    }
  } catch (err) {
    console.error('Failed to read users database file:', err);
  }
  return [];
}

function writeUsersDb(users: StoredUser[]): void {
  atomicWriteJson(USERS_DB_PATH, users);
}

function seedEnvOperator(): void {
  const rawPass = process.env.OPERATOR_PASSWORD?.trim();
  if (!rawPass) return;

  const email = (process.env.OPERATOR_EMAIL || 'operator@reliefmesh.ai').trim().toLowerCase();
  const username = (process.env.OPERATOR_USERNAME || 'operator').trim().toLowerCase();
  const name = (process.env.OPERATOR_NAME || 'Lead Rescue Operator').trim();

  const users = readUsersDb();
  const existingIdx = users.findIndex(
    (u) =>
      u.role === 'operator' &&
      (u.email.toLowerCase() === email || (u.username && u.username.toLowerCase() === username))
  );

  if (existingIdx >= 0) {
    const existing = users[existingIdx];
    const unchanged =
      existing.name === name &&
      existing.email.toLowerCase() === email &&
      (existing.username || '').toLowerCase() === username &&
      verifyPassword(rawPass, existing.passwordHash);
    if (unchanged) return;

    users[existingIdx] = {
      ...existing,
      name,
      email,
      username,
      passwordHash: hashPassword(rawPass),
    };
  } else {
    users.push({
      id: `op-${crypto.randomUUID().slice(0, 8)}`,
      role: 'operator',
      name,
      email,
      username,
      passwordHash: hashPassword(rawPass),
      createdAt: new Date().toISOString(),
    });
  }
  writeUsersDb(users);
}

function authenticateRequest(
  req: express.Request
): { user: AuthUser; jti: string; source: 'bearer' | 'cookie' } | null {
  const verified = verifySessionToken(req);
  if (!verified) return null;
  const users = readUsersDb();
  const stored = users.find((u) => u.id === verified.payload.userId && u.role === 'operator');
  if (!stored) return null;
  return { user: sanitizeUser(stored), jti: verified.payload.jti, source: verified.source };
}

function enforceCookieMutationOrigin(req: express.Request, source: 'bearer' | 'cookie'): boolean {
  if (source !== 'cookie') return true;
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  return hasValidCookieMutationCheck(req);
}

function requireAuth(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const auth = authenticateRequest(req);
  if (!auth) {
    res.status(401).json({
      error: 'Rescue Operator authentication is required.',
      code: 'UNAUTHORIZED',
    });
    return;
  }
  if (!enforceCookieMutationOrigin(req, auth.source)) {
    res.status(403).json({
      error: 'Security check failed for session mutation.',
      code: 'CSRF_CHECK_FAILED',
    });
    return;
  }
  req.authUser = auth.user;
  req.authJti = auth.jti;
  next();
}

function requireRole(role: UserRole) {
  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const auth = authenticateRequest(req);
    if (!auth) {
      res.status(401).json({
        error: 'Rescue Operator authentication is required.',
        code: 'UNAUTHORIZED',
      });
      return;
    }
    if (!enforceCookieMutationOrigin(req, auth.source)) {
      res.status(403).json({
        error: 'Security check failed for session mutation.',
        code: 'CSRF_CHECK_FAILED',
      });
      return;
    }
    if (auth.user.role !== role) {
      res.status(403).json({
        error: 'Access denied. Rescue Operator privileges are required.',
        code: 'FORBIDDEN',
      });
      return;
    }
    req.authUser = auth.user;
    req.authJti = auth.jti;
    next();
  };
}

function resolveOwnerId(record: SOSRequest): string {
  return record.ownerId && record.ownerId.trim() ? record.ownerId.trim() : DEFAULT_OWNER_ID;
}

function isSoftDeleted(record: SOSRequest): boolean {
  return Boolean(record.deletedAt);
}

function normalizeRecord(record: SOSRequest): SOSRequest {
  const copy: SOSRequest = {
    ...record,
    ownerId: resolveOwnerId(record),
    hasDisabled: Boolean(record.hasDisabled),
  };
  delete copy.trackingSecretHash;
  return copy;
}

function toCitizenSafeTrackingView(record: SOSRequest, verificationType: 'token' | 'phone'): SOSRequest {
  const safe = normalizeRecord(record);
  return {
    ...safe,
    phone: verificationType === 'token' ? safe.phone : maskPhoneNumber(safe.phone),
  };
}

function atomicWriteJson(filePath: string, data: unknown): void {
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, filePath);
}

let dbTransactionChain: Promise<unknown> = Promise.resolve();
function runDbTransaction<T>(fn: () => T | Promise<T>): Promise<T> {
  const next = dbTransactionChain.then(() => fn());
  dbTransactionChain = next.catch(() => undefined);
  return next;
}

function readSosDb(): SOSRequest[] {
  try {
    if (fs.existsSync(SOS_DB_PATH)) {
      const raw = fs.readFileSync(SOS_DB_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed as SOSRequest[];
      }
    }
  } catch (err) {
    console.error('Failed to read SOS database file, initializing empty list:', err);
  }
  writeSosDb([]);
  return [];
}

function writeSosDb(records: SOSRequest[]): void {
  atomicWriteJson(SOS_DB_PATH, records);
}

function readTeamsDb(): RescueTeam[] {
  try {
    if (fs.existsSync(TEAMS_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(TEAMS_DB_PATH, 'utf-8'));
      if (Array.isArray(parsed)) {
        return (parsed as RescueTeam[]).map(hydrateTeamDefaults);
      }
    }
  } catch (err) {
    console.error('Failed to read teams database file:', err);
  }
  const initial = SEED_RESCUE_TEAMS.map(hydrateTeamDefaults);
  writeTeamsDb(initial);
  return initial;
}

function writeTeamsDb(teams: RescueTeam[]): void {
  atomicWriteJson(TEAMS_DB_PATH, teams);
}

function readVoiceNotesDb(): VoiceNoteMessage[] {
  try {
    if (fs.existsSync(VOICE_NOTES_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(VOICE_NOTES_DB_PATH, 'utf-8'));
      if (Array.isArray(parsed)) {
        return parsed as VoiceNoteMessage[];
      }
    }
  } catch (err) {
    console.error('Failed to read voice notes database file:', err);
  }
  const initial = [...SEED_VOICE_NOTES];
  writeVoiceNotesDb(initial);
  return initial;
}

function writeVoiceNotesDb(notes: VoiceNoteMessage[]): void {
  atomicWriteJson(VOICE_NOTES_DB_PATH, notes);
}

function readAuditDb(): AuditLogEntry[] {
  try {
    if (fs.existsSync(AUDIT_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(AUDIT_DB_PATH, 'utf-8'));
      if (Array.isArray(parsed)) {
        return parsed as AuditLogEntry[];
      }
    }
  } catch (err) {
    console.error('Failed to read audit log file:', err);
  }
  return [];
}

function writeAuditDb(entries: AuditLogEntry[]): void {
  atomicWriteJson(AUDIT_DB_PATH, entries.slice(0, 1000));
}

function appendAuditLog(
  entry: Omit<AuditLogEntry, 'id' | 'timestamp'>
): AuditLogEntry {
  const existing = readAuditDb();
  const created: AuditLogEntry = {
    id: `AUD-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  writeAuditDb([created, ...existing]);
  return created;
}

function readPriorityConfig(): PriorityEngineConfig {
  try {
    if (fs.existsSync(CONFIG_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_DB_PATH, 'utf-8')) as Partial<PriorityEngineConfig>;
      return {
        ...DEFAULT_PRIORITY_CONFIG,
        ...parsed,
        defaultMaxTravelKmByCategory: {
          ...DEFAULT_PRIORITY_CONFIG.defaultMaxTravelKmByCategory,
          ...(parsed.defaultMaxTravelKmByCategory || {}),
        },
      };
    }
  } catch {
    // fallback to defaults
  }
  return { ...DEFAULT_PRIORITY_CONFIG };
}

function writePriorityConfig(config: PriorityEngineConfig): void {
  atomicWriteJson(CONFIG_DB_PATH, config);
}

function reconcileTeamsWithSos(teams: RescueTeam[], sosRecords: SOSRequest[]): RescueTeam[] {
  const activeAssignedByTeam = new Map<string, SOSRequest[]>();
  for (const r of sosRecords) {
    if (
      !isSoftDeleted(r) &&
      r.status !== 'Rescued' &&
      r.status !== 'Cancelled' &&
      r.assignedTeamId
    ) {
      const list = activeAssignedByTeam.get(r.assignedTeamId) || [];
      list.push(r);
      activeAssignedByTeam.set(r.assignedTeamId, list);
    }
  }

  return teams.map((raw) => {
    const tm = hydrateTeamDefaults(raw);
    const activeAssigned = activeAssignedByTeam.get(tm.id) || [];
    if (activeAssigned.length > 0) {
      const primary = activeAssigned[0];
      return {
        ...tm,
        availability: 'Deployed' as TeamAvailability,
        currentAssignmentId: primary.id,
        activeMissionIds: activeAssigned.map((a) => a.id),
        operationalStatus: `Assigned to ${primary.id} (${primary.location.label})`,
      };
    }
    if (tm.availability === 'Deployed' || tm.currentAssignmentId || (tm.activeMissionIds?.length ?? 0) > 0) {
      return {
        ...tm,
        availability: tm.availability === 'Deployed' ? ('Available' as TeamAvailability) : tm.availability,
        currentAssignmentId: undefined,
        activeMissionIds: [],
        operationalStatus:
          tm.availability === 'Deployed'
            ? 'Staged and available for dispatch'
            : tm.operationalStatus,
      };
    }
    return tm;
  });
}

function syncCriticalQueueMetadata(
  sosRecords: SOSRequest[],
  teams: RescueTeam[],
  config: PriorityEngineConfig
): { sosRecords: SOSRequest[]; assessment: ReturnType<typeof assessCriticalEmergencyQueue> } {
  const reconciledTeams = reconcileTeamsWithSos(teams, sosRecords);
  const assessment = assessCriticalEmergencyQueue(sosRecords, reconciledTeams, config);
  const byId = new Map(assessment.items.map((item) => [item.request.id, item]));

  const nextSos = sosRecords.map((record) => {
    const assessed = byId.get(record.id);
    if (!assessed) return record;
    return {
      ...record,
      city: assessed.factors.city,
      priorityRank: assessed.priorityRank,
      priorityReason: assessed.reasonForPriority,
      equalPriorityTie: assessed.equalPriorityTie,
      tieGroupId: assessed.tiePeerIds.length > 0 ? [record.id, ...assessed.tiePeerIds].sort().join('|') : null,
      recommendedTeamId: assessed.recommendedTeam ? assessed.recommendedTeam.id : null,
      criticalAssignmentStatus: assessed.assignmentStatus,
      escalated: record.escalated || assessed.assignmentStatus === 'Critical - Escalated',
    };
  });

  return { sosRecords: nextSos, assessment };
}

function isValidLatLng(lat: unknown, lng: unknown): lat is number {
  return (
    typeof lat === 'number' &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    typeof lng === 'number' &&
    Number.isFinite(lng) &&
    lng >= -180 &&
    lng <= 180
  );
}

function extractSectorFromComponents(
  components: Array<{ longText?: string; long_name?: string; types?: string[] }> | undefined,
  fallbackText: string
): string {
  if (Array.isArray(components)) {
    const neighborhood = components.find((c) =>
      c.types?.some((tp) => tp === 'sublocality_level_1' || tp === 'sublocality' || tp === 'neighborhood')
    );
    const locality = components.find((c) => c.types?.includes('locality'));
    const part1 = neighborhood?.longText || neighborhood?.long_name;
    const part2 = locality?.longText || locality?.long_name;
    if (part1 && part2 && part1 !== part2) return `${part1}, ${part2}`;
    if (part1) return part1;
    if (part2) return part2;
  }
  const parts = fallbackText.split(',').map((s) => s.trim()).filter(Boolean);
  return parts.slice(0, 2).join(', ') || 'Reported Zone';
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getTtsClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const ai = getAiClient();
const ttsAi = getTtsClient();

const AI_PRIMARY_TEXT_MODEL = 'gemini-4-hydrogen';
const AI_FALLBACK_TEXT_MODEL = 'gemini-3.5-flash-lite';
const AI_REQUEST_TIMEOUT_MS = 25_000;
let primaryModelCooldownUntil = 0;

async function generateTextWithTimeoutAndFallback(
  buildRequest: (model: string) => {
    contents: unknown;
    config?: Record<string, unknown>;
  },
  options: { timeoutMs?: number } = {}
) {
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured.');
  }
  const timeoutMs = options.timeoutMs ?? AI_REQUEST_TIMEOUT_MS;
  const now = Date.now();
  const candidates =
    now < primaryModelCooldownUntil
      ? [AI_FALLBACK_TEXT_MODEL]
      : [AI_PRIMARY_TEXT_MODEL, AI_FALLBACK_TEXT_MODEL];

  let lastError: unknown;
  for (let i = 0; i < candidates.length; i += 1) {
    const model = candidates[i];
    const reqShape = buildRequest(model);
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    try {
      const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(Object.assign(new Error('Gemini API request timed out.'), { status: 504, code: 'TIMEOUT' }));
        }, timeoutMs);
      });

      const baseConfig = reqShape.config || {};
      const finalConfig: Record<string, unknown> = {
        ...baseConfig,
        abortSignal: controller.signal,
      };
      if (model === AI_PRIMARY_TEXT_MODEL) {
        finalConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      } else {
        delete finalConfig.thinkingConfig;
      }

      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: reqShape.contents as Parameters<GoogleGenAI['models']['generateContent']>[0]['contents'],
          config: finalConfig as Parameters<GoogleGenAI['models']['generateContent']>[0]['config'],
        }),
        timeoutPromise,
      ]);

      return { response, model };
    } catch (err: unknown) {
      lastError = err;
      const info = extractGeminiErrorInfo(err);
      const isLast = i === candidates.length - 1;
      const canFallback =
        !isLast &&
        model === AI_PRIMARY_TEXT_MODEL &&
        (info.status === 429 || info.status === 503 || info.status === 500 || info.status === 504 || info.status === 404);

      if (canFallback) {
        primaryModelCooldownUntil =
          Date.now() + (info.isQuotaExhausted ? 15 * 60 * 1000 : 2 * 60 * 1000);
        console.warn(
          `Primary model ${model} failed (${info.status} ${info.code}); falling back to ${AI_FALLBACK_TEXT_MODEL}.`
        );
        continue;
      }
      throw err;
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  throw lastError;
}

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (Devanagari script)',
  kn: 'Kannada (Kannada script)',
};

const VALID_STATUSES: RequestStatus[] = [
  'Pending',
  'Verified',
  'Assigned',
  'Rescue In Progress',
  'Rescued',
  'Cancelled',
];

const VALID_CATEGORIES: TeamCategory[] = [
  'Boat Rescue',
  'Medical',
  'Ground Support',
  'Helicopter Support',
];

const VALID_AVAILABILITIES: TeamAvailability[] = [
  'Available',
  'Deployed',
  'Standby',
  'Maintenance',
];

async function startServer() {
  seedEnvOperator();
  const initialSos = readSosDb();
  let initialTeams = readTeamsDb();
  // Ensure newly added regional demo teams (e.g., Davangere) are available if not yet present
  const existingTeamIds = new Set(initialTeams.map((tm) => tm.id));
  const missingRegionalSeeds = SEED_RESCUE_TEAMS.filter((st) => !existingTeamIds.has(st.id)).map(
    hydrateTeamDefaults
  );
  if (missingRegionalSeeds.length > 0) {
    initialTeams = [...initialTeams, ...missingRegionalSeeds];
  }
  initialTeams = reconcileTeamsWithSos(initialTeams, initialSos);
  writeTeamsDb(initialTeams);
  readVoiceNotesDb();

  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      aiConfigured: Boolean(process.env.GEMINI_API_KEY),
      mapsConfigured: Boolean(process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY),
    });
  });

  // =========================================================================
  // AUTHENTICATION ROUTES (Two Roles Only: Citizen & Rescue Operator)
  // =========================================================================

  app.get('/api/auth/me', requireAuth, (req, res) => {
    res.json({ user: req.authUser });
  });

  app.get('/api/auth/operator-status', (_req, res) => {
    const users = readUsersDb();
    const hasOperator = users.some((u) => u.role === 'operator');
    res.json({ hasOperator });
  });

  // Protected First-Run Initial Rescue Operator Setup (permanently locks once an operator exists)
  app.post('/api/auth/operator-setup', (req, res) => {
    const users = readUsersDb();
    if (users.some((u) => u.role === 'operator')) {
      return res.status(403).json({
        error: 'Initial Rescue Operator setup is disabled because an operator account already exists.',
        code: 'SETUP_LOCKED',
      });
    }

    const body = (req.body || {}) as {
      name?: string;
      email?: string;
      username?: string;
      password?: string;
    };

    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const username = String(body.username ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (name.length < 2) {
      return res.status(400).json({ error: 'Operator name must be at least 2 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'A valid operator email address is required.' });
    }
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      return res.status(400).json({
        error: 'Username must be 3-32 characters (letters, numbers, ., _, -).',
      });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Operator password must be at least 8 characters.' });
    }
    if (users.some((u) => u.email.toLowerCase() === email)) {
      return res.status(409).json({ error: 'This email is already in use.' });
    }

    const newOperator: StoredUser = {
      id: `op-${crypto.randomUUID().slice(0, 8)}`,
      role: 'operator',
      name,
      email,
      username,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };

    writeUsersDb([...users, newOperator]);
    const token = createSessionToken(newOperator);
    setSessionCookie(req, res, token);
    return res.status(201).json({
      token,
      user: sanitizeUser(newOperator),
    });
  });

  // Rescue Operator Login (Email or Username + Password)
  app.post('/api/auth/operator/login', operatorLoginLimiter, (req, res) => {
    try {
      const body = (req.body || {}) as {
        identifier?: string;
        email?: string;
        username?: string;
        password?: string;
      };
      const identifier = String(body.identifier ?? body.email ?? body.username ?? '')
        .trim()
        .toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';

      if (!identifier || !password) {
        return res.status(400).json({
          error: 'Email or username and password are required.',
          code: 'MISSING_CREDENTIALS',
        });
      }

      const users = readUsersDb();
      const matched = users.find(
        (u) =>
          u.role === 'operator' &&
          (u.email.toLowerCase() === identifier ||
            (u.username && u.username.toLowerCase() === identifier))
      );

      if (!matched || !verifyPassword(password, matched.passwordHash)) {
        return res.status(401).json({
          error: 'Invalid Rescue Operator credentials.',
          code: 'INVALID_CREDENTIALS',
        });
      }

      const token = createSessionToken(matched);
      setSessionCookie(req, res, token);
      return res.json({
        token,
        user: sanitizeUser(matched),
      });
    } catch (err) {
      console.error('Operator login error:', err);
      return res.status(500).json({
        error: 'Authentication service error. Please try again.',
        code: 'AUTH_SERVER_ERROR',
      });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = authenticateRequest(req);
    if (auth && !enforceCookieMutationOrigin(req, auth.source)) {
      return res.status(403).json({
        error: 'Security check failed for logout request.',
        code: 'CSRF_CHECK_FAILED',
      });
    }
    if (auth?.jti) {
      revokeJti(auth.jti);
    }
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  // =========================================================================
  // RESCUE OPERATOR PROTECTED APIs
  // =========================================================================

  app.get('/api/operator/sos', requireRole('operator'), (_req, res) => {
    const active = readSosDb().map(normalizeRecord).filter((item) => !isSoftDeleted(item));
    return res.json({ requests: active });
  });

  // Keep legacy GET /api/sos strictly locked to Rescue Operator
  app.get('/api/sos', requireRole('operator'), (req, res) => {
    const ownerFilter = typeof req.query.ownerId === 'string' ? req.query.ownerId.trim() : '';
    const all = readSosDb().map(normalizeRecord);
    const active = all.filter((item) => {
      if (isSoftDeleted(item)) return false;
      if (ownerFilter && resolveOwnerId(item) !== ownerFilter) return false;
      return true;
    });
    return res.json({ requests: active });
  });

  const handleOperatorUpdateSos = async (req: express.Request, res: express.Response) => {
    const { id } = req.params;
    const body = (req.body || {}) as {
      status?: RequestStatus;
      assignedTeamId?: string | null;
      aiSummary?: string;
      note?: string;
      urgency?: UrgencyLevel;
      expectedVersion?: number;
    };

    if (body.status !== undefined && !VALID_STATUSES.includes(body.status)) {
      return res.status(400).json({ error: 'Invalid SOS request status.' });
    }

    const txResult = await runDbTransaction(() => {
      const existing = readSosDb();
      const index = existing.findIndex((item) => item.id === id && !isSoftDeleted(item));
      if (index === -1) {
        return { status: 404, body: { error: 'SOS request not found.' } };
      }

      const current = existing[index];

      // Safety rule: Never automatically or casually downgrade a Critical request
      if (
        body.urgency !== undefined &&
        current.urgency === 'Critical' &&
        body.urgency !== 'Critical'
      ) {
        return {
          status: 400,
          body: {
            error: 'Safety policy forbids downgrading a Critical SOS request.',
            code: 'CRITICAL_DOWNGRADE_FORBIDDEN',
          },
        };
      }

      if (
        typeof body.expectedVersion === 'number' &&
        (current.version ?? 1) !== body.expectedVersion
      ) {
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: 'CONCURRENCY_CONFLICT',
          requestId: id,
          details: `Version conflict updating ${id} (expected v${body.expectedVersion}, actual v${current.version ?? 1}).`,
        });
        return {
          status: 409,
          body: {
            error: 'This SOS request was modified concurrently by another operator. Please refresh.',
            code: 'VERSION_CONFLICT',
          },
        };
      }

      let teams = reconcileTeamsWithSos(readTeamsDb(), existing);
      if (typeof body.assignedTeamId === 'string' && body.assignedTeamId.trim()) {
        const targetTeam = teams.find((tm) => tm.id === body.assignedTeamId);
        if (!targetTeam) {
          return { status: 404, body: { error: 'Selected rescue team was not found.' } };
        }
        if (body.assignedTeamId !== current.assignedTeamId) {
          const activeMissions = targetTeam.activeMissionIds || [];
          const maxCap = targetTeam.maxConcurrentMissions ?? 1;
          if (
            targetTeam.availability !== 'Available' ||
            Boolean(targetTeam.currentAssignmentId) ||
            activeMissions.length >= maxCap
          ) {
            appendAuditLog({
              actorId: req.authUser?.id || 'operator',
              actorName: req.authUser?.name || 'Operator',
              actorRole: 'operator',
              action: 'CONCURRENCY_CONFLICT',
              requestId: id,
              teamId: targetTeam.id,
              details: `Blocked conflicting assignment of ${targetTeam.id} (${targetTeam.availability}, active: ${targetTeam.currentAssignmentId || 'none'}) to ${id}.`,
            });
            return {
              status: 409,
              body: {
                error: `Team ${targetTeam.id} (${targetTeam.name}) is currently ${targetTeam.availability} and cannot accept another mission.`,
                code: 'TEAM_UNAVAILABLE_CONFLICT',
              },
            };
          }
        }
      }

      const now = new Date().toISOString();
      const nextStatus = body.status ?? current.status;
      const nextTimeline = [...current.timeline];
      if (body.status || body.note || body.assignedTeamId !== undefined) {
        nextTimeline.push({
          status: nextStatus,
          timestamp: now,
          note:
            body.note?.trim() ||
            (body.assignedTeamId
              ? `Assigned rescue team ${body.assignedTeamId} (${req.authUser?.name || 'Operator'}).`
              : `Status updated to ${nextStatus} by ${req.authUser?.name || 'Rescue Operator'}.`),
        });
      }

      const nextAssignedTeamId =
        body.assignedTeamId === null
          ? undefined
          : body.assignedTeamId !== undefined
            ? body.assignedTeamId
            : current.assignedTeamId;

      const updatedRecord: SOSRequest = {
        ...current,
        ownerId: resolveOwnerId(current),
        status: nextStatus,
        assignedTeamId: nextAssignedTeamId,
        aiSummary: body.aiSummary !== undefined ? body.aiSummary : current.aiSummary,
        timeline: nextTimeline,
        version: (current.version ?? 1) + 1,
        ...(nextStatus === 'Rescued' || nextStatus === 'Cancelled'
          ? {
              recommendedTeamId: null,
              awaitingAdminApproval: false,
            }
          : {}),
        ...(nextAssignedTeamId && nextAssignedTeamId !== current.assignedTeamId
          ? {
              approvedBy: req.authUser?.name || 'Operator',
              approvedAt: now,
              equalPriorityTie: false,
              escalated: false,
              awaitingAdminApproval: false,
            }
          : {}),
      };

      let nextDb = [...existing];
      nextDb[index] = updatedRecord;

      // Sync rescue team deployment state in persistent teams store
      if (body.assignedTeamId !== undefined || nextStatus === 'Rescued' || nextStatus === 'Cancelled') {
        teams = teams.map((tm) => {
          if (nextStatus === 'Rescued' || nextStatus === 'Cancelled') {
            if (tm.currentAssignmentId === id || tm.activeMissionIds?.includes(id)) {
              appendAuditLog({
                actorId: req.authUser?.id || 'operator',
                actorName: req.authUser?.name || 'Operator',
                actorRole: 'operator',
                action: 'TEAM_RELEASED',
                requestId: id,
                teamId: tm.id,
                previousStatus: tm.availability,
                nextStatus: 'Available',
                details: `Team ${tm.id} released after ${id} marked ${nextStatus}.`,
              });
              return {
                ...tm,
                availability: 'Available',
                currentAssignmentId: undefined,
                activeMissionIds: [],
                operationalStatus: 'Cleared from previous assignment and available',
                version: (tm.version ?? 1) + 1,
              };
            }
            return tm;
          }
          if (nextAssignedTeamId && tm.id === nextAssignedTeamId && tm.currentAssignmentId !== id) {
            return {
              ...tm,
              availability: 'Deployed',
              currentAssignmentId: id,
              activeMissionIds: [id],
              operationalStatus: `Assigned to ${id} (${updatedRecord.location.label})`,
              version: (tm.version ?? 1) + 1,
            };
          }
          if ((tm.currentAssignmentId === id || tm.activeMissionIds?.includes(id)) && tm.id !== nextAssignedTeamId) {
            return {
              ...tm,
              availability: 'Available',
              currentAssignmentId: undefined,
              activeMissionIds: [],
              operationalStatus: 'Reassigned; available for tasking',
              version: (tm.version ?? 1) + 1,
            };
          }
          return tm;
        });
      }

      const config = readPriorityConfig();
      const synced = syncCriticalQueueMetadata(nextDb, teams, config);
      nextDb = synced.sosRecords;
      const finalTeams = reconcileTeamsWithSos(teams, nextDb);
      writeSosDb(nextDb);
      writeTeamsDb(finalTeams);

      if (body.assignedTeamId && body.assignedTeamId !== current.assignedTeamId) {
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: current.assignedTeamId ? 'TEAM_REASSIGNED' : 'DISPATCH_APPROVED',
          requestId: id,
          teamId: nextAssignedTeamId,
          previousStatus: current.status,
          nextStatus: updatedRecord.status,
          details: `Operator ${req.authUser?.name || 'Operator'} assigned team ${nextAssignedTeamId} to ${id}.`,
        });
      } else if (body.status && body.status !== current.status) {
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: 'MISSION_STATUS_UPDATED',
          requestId: id,
          teamId: updatedRecord.assignedTeamId,
          previousStatus: current.status,
          nextStatus: updatedRecord.status,
          details: `Status for ${id} updated from ${current.status} to ${updatedRecord.status}.`,
        });
      }

      const finalRecord = nextDb.find((r) => r.id === id) || updatedRecord;
      return {
        status: 200,
        body: {
          request: normalizeRecord(finalRecord),
          teams: finalTeams,
          assessment: synced.assessment,
        },
      };
    });

    return res.status(txResult.status).json(txResult.body);
  };

  app.patch('/api/operator/sos/:id', requireRole('operator'), handleOperatorUpdateSos);
  app.patch('/api/sos/:id', requireRole('operator'), handleOperatorUpdateSos);

  // =========================================================================
  // CRITICAL EMERGENCY PRIORITIZATION, TEAM SCHEDULING & AUDIT APIS
  // =========================================================================

  app.get('/api/operator/critical-queue', requireRole('operator'), (_req, res) => {
    const sos = readSosDb();
    const teams = reconcileTeamsWithSos(readTeamsDb(), sos);
    const config = readPriorityConfig();
    const assessment = assessCriticalEmergencyQueue(sos, teams, config);
    const auditLogs = readAuditDb().slice(0, 100);
    return res.json({ assessment, teams, auditLogs });
  });

  app.post('/api/operator/critical-queue/reassess', requireRole('operator'), async (req, res) => {
    const txResult = await runDbTransaction(() => {
      const sos = readSosDb();
      const teams = reconcileTeamsWithSos(readTeamsDb(), sos);
      const config = readPriorityConfig();
      const synced = syncCriticalQueueMetadata(sos, teams, config);
      writeSosDb(synced.sosRecords);
      writeTeamsDb(teams);

      appendAuditLog({
        actorId: req.authUser?.id || 'operator',
        actorName: req.authUser?.name || 'Operator',
        actorRole: 'operator',
        action: 'QUEUE_ASSESSED',
        details: `Critical queue reassessed: ${synced.assessment.items.length} active Critical requests (${synced.assessment.unassignedCriticalCount} unassigned, ${synced.assessment.recommendedDispatchCount} recommended).`,
      });

      return {
        assessment: synced.assessment,
        requests: synced.sosRecords.map(normalizeRecord).filter((r) => !isSoftDeleted(r)),
        teams,
        auditLogs: readAuditDb().slice(0, 100),
      };
    });

    return res.json(txResult);
  });

  app.post('/api/operator/critical-queue/assign', requireRole('operator'), async (req, res) => {
    const body = (req.body || {}) as {
      requestId?: string;
      teamId?: string;
      action?: 'approve' | 'hold_approval' | 'reassign' | 'resolve_tie';
      expectedTeamVersion?: number;
      expectedRequestVersion?: number;
      overrideSuitability?: boolean;
      note?: string;
    };

    const requestId = sanitizeText(body.requestId, 40);
    const teamId = sanitizeText(body.teamId, 40);
    const action = body.action || 'approve';

    if (!requestId || !teamId) {
      return res.status(400).json({ error: 'Both requestId and teamId are required.' });
    }

    const txResult = await runDbTransaction(() => {
      const existingSos = readSosDb();
      const sosIdx = existingSos.findIndex((r) => r.id === requestId && !isSoftDeleted(r));
      if (sosIdx === -1) {
        return { status: 404, body: { error: 'SOS request not found.' } };
      }

      const targetReq = existingSos[sosIdx];
      if (targetReq.status === 'Rescued' || targetReq.status === 'Cancelled') {
        return {
          status: 409,
          body: {
            error: `Cannot assign a team to closed SOS ${requestId} (${targetReq.status}).`,
            code: 'INVALID_REQUEST_STATE',
          },
        };
      }

      if (
        typeof body.expectedRequestVersion === 'number' &&
        (targetReq.version ?? 1) !== body.expectedRequestVersion
      ) {
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: 'CONCURRENCY_CONFLICT',
          requestId,
          teamId,
          details: `Concurrent request version mismatch on ${requestId} (expected v${body.expectedRequestVersion}, current v${targetReq.version ?? 1}).`,
        });
        return {
          status: 409,
          body: {
            error: 'This Critical SOS was already updated by another administrator. Refreshing queue.',
            code: 'REQUEST_VERSION_CONFLICT',
          },
        };
      }

      // Duplicate assignment protection unless explicit reassign
      if (targetReq.assignedTeamId && action !== 'reassign') {
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: 'CONCURRENCY_CONFLICT',
          requestId,
          teamId,
          details: `Blocked duplicate assignment on ${requestId}; team ${targetReq.assignedTeamId} is already assigned.`,
        });
        return {
          status: 409,
          body: {
            error: `SOS ${requestId} already has rescue team ${targetReq.assignedTeamId} dispatched. Use Reassign to change teams.`,
            code: 'DUPLICATE_ASSIGNMENT',
          },
        };
      }

      let teams = reconcileTeamsWithSos(readTeamsDb(), existingSos);
      const teamIdx = teams.findIndex((tm) => tm.id === teamId);
      if (teamIdx === -1) {
        return { status: 404, body: { error: 'Selected rescue team was not found.' } };
      }

      const targetTeam = teams[teamIdx];
      if (
        typeof body.expectedTeamVersion === 'number' &&
        (targetTeam.version ?? 1) !== body.expectedTeamVersion
      ) {
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: 'CONCURRENCY_CONFLICT',
          requestId,
          teamId,
          details: `Concurrent team version mismatch on ${teamId} (expected v${body.expectedTeamVersion}, current v${targetTeam.version ?? 1}).`,
        });
        return {
          status: 409,
          body: {
            error: `Rescue team ${teamId} was just modified by another administrator.`,
            code: 'TEAM_VERSION_CONFLICT',
          },
        };
      }

      // Strict availability & capacity check (NEVER bypassable)
      const activeMissions = targetTeam.activeMissionIds || [];
      const maxConcurrent = targetTeam.maxConcurrentMissions ?? 1;
      if (
        targetTeam.availability !== 'Available' ||
        Boolean(targetTeam.currentAssignmentId) ||
        activeMissions.length >= maxConcurrent
      ) {
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: 'CONCURRENCY_CONFLICT',
          requestId,
          teamId,
          details: `Rejected simultaneous/conflicting dispatch: team ${teamId} is ${targetTeam.availability} (assigned to ${targetTeam.currentAssignmentId || 'none'}).`,
        });
        return {
          status: 409,
          body: {
            error: `Team ${teamId} (${targetTeam.name}) is unavailable (${targetTeam.availability}) or already at mission capacity.`,
            code: 'TEAM_UNAVAILABLE_CONFLICT',
          },
        };
      }

      const config = readPriorityConfig();
      const factors = evaluateCriticalFactors(targetReq);
      const suitability = evaluateTeamForRequest(targetTeam, targetReq, factors, config);

      if (!suitability.eligible && !body.overrideSuitability) {
        return {
          status: 409,
          body: {
            error: `Team ${teamId} failed suitability checks: ${suitability.rejection?.reasons.join('; ')}`,
            code: 'TEAM_UNSUITABLE',
            reasons: suitability.rejection?.reasons || [],
          },
        };
      }

      const now = new Date().toISOString();

      // Action: hold_approval -> stage team for Incident Commander sign-off without dispatching yet
      if (action === 'hold_approval') {
        const heldReq: SOSRequest = {
          ...targetReq,
          recommendedTeamId: teamId,
          recommendedAt: now,
          awaitingAdminApproval: true,
          criticalAssignmentStatus: 'Critical - Awaiting Admin Approval',
          version: (targetReq.version ?? 1) + 1,
        };
        const nextSos = [...existingSos];
        nextSos[sosIdx] = heldReq;
        const synced = syncCriticalQueueMetadata(nextSos, teams, config);
        writeSosDb(synced.sosRecords);
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: 'DISPATCH_HELD_FOR_APPROVAL',
          requestId,
          teamId,
          previousStatus: targetReq.criticalAssignmentStatus || targetReq.status,
          nextStatus: 'Critical - Awaiting Admin Approval',
          details: `Staged team ${teamId} for ${requestId}; awaiting Incident Commander approval.${body.note ? ` Note: ${sanitizeText(body.note, 300)}` : ''}`,
        });
        return {
          status: 200,
          body: {
            assessment: synced.assessment,
            request: normalizeRecord(synced.sosRecords.find((r) => r.id === requestId) || heldReq),
            requests: synced.sosRecords.map(normalizeRecord).filter((r) => !isSoftDeleted(r)),
            teams,
            auditLogs: readAuditDb().slice(0, 100),
          },
        };
      }

      const previousTeamId = targetReq.assignedTeamId;
      const customNote = sanitizeText(body.note, 300);
      const timelineNote =
        customNote ||
        (action === 'resolve_tie'
          ? `Equal-priority tie resolved by Incident Commander ${req.authUser?.name || 'Operator'}; dispatched ${targetTeam.name} (${teamId}).`
          : action === 'reassign'
            ? `Reassigned to ${targetTeam.name} (${teamId}) by ${req.authUser?.name || 'Operator'}.`
            : `Critical dispatch approved by ${req.authUser?.name || 'Operator'}: ${targetTeam.name} (${teamId}).`);

      const updatedReq: SOSRequest = {
        ...targetReq,
        status:
          targetReq.status === 'Rescue In Progress' ? 'Rescue In Progress' : 'Assigned',
        assignedTeamId: teamId,
        recommendedTeamId: teamId,
        criticalAssignmentStatus:
          targetReq.status === 'Rescue In Progress'
            ? 'Critical - Rescue In Progress'
            : 'Critical - Team Dispatched',
        equalPriorityTie: false,
        escalated: false,
        awaitingAdminApproval: false,
        approvedBy: req.authUser?.name || 'Operator',
        approvedAt: now,
        version: (targetReq.version ?? 1) + 1,
        timeline: [
          ...targetReq.timeline,
          {
            status:
              targetReq.status === 'Rescue In Progress' ? 'Rescue In Progress' : 'Assigned',
            timestamp: now,
            note: timelineNote,
          },
        ],
      };

      const nextSosList = [...existingSos];
      nextSosList[sosIdx] = updatedReq;

      // Atomically lock new team & release previous team if reassigned
      teams = teams.map((tm) => {
        if (tm.id === teamId) {
          return {
            ...tm,
            availability: 'Deployed',
            currentAssignmentId: requestId,
            activeMissionIds: [requestId],
            operationalStatus: `Assigned to ${requestId} (${updatedReq.location.label})`,
            version: (tm.version ?? 1) + 1,
          };
        }
        if (previousTeamId && tm.id === previousTeamId) {
          return {
            ...tm,
            availability: 'Available',
            currentAssignmentId: undefined,
            activeMissionIds: [],
            operationalStatus: 'Released from previous assignment; available for tasking',
            version: (tm.version ?? 1) + 1,
          };
        }
        return tm;
      });

      const synced = syncCriticalQueueMetadata(nextSosList, teams, config);
      const finalTeams = reconcileTeamsWithSos(teams, synced.sosRecords);
      writeSosDb(synced.sosRecords);
      writeTeamsDb(finalTeams);

      if (previousTeamId && previousTeamId !== teamId) {
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: 'TEAM_RELEASED',
          requestId,
          teamId: previousTeamId,
          details: `Released ${previousTeamId} from ${requestId} during reassignment to ${teamId}.`,
        });
      }

      appendAuditLog({
        actorId: req.authUser?.id || 'operator',
        actorName: req.authUser?.name || 'Operator',
        actorRole: 'operator',
        action:
          action === 'resolve_tie'
            ? 'TIE_RESOLVED'
            : action === 'reassign'
              ? 'TEAM_REASSIGNED'
              : 'DISPATCH_APPROVED',
        requestId,
        teamId,
        previousStatus: targetReq.criticalAssignmentStatus || targetReq.status,
        nextStatus: updatedReq.criticalAssignmentStatus,
        details: timelineNote,
        metadata: {
          overrideSuitability: Boolean(body.overrideSuitability),
          priorityRank: targetReq.priorityRank,
        },
      });

      const finalReq = synced.sosRecords.find((r) => r.id === requestId) || updatedReq;
      return {
        status: 200,
        body: {
          assessment: synced.assessment,
          request: normalizeRecord(finalReq),
          requests: synced.sosRecords.map(normalizeRecord).filter((r) => !isSoftDeleted(r)),
          teams: finalTeams,
          auditLogs: readAuditDb().slice(0, 100),
        },
      };
    });

    return res.status(txResult.status).json(txResult.body);
  });

  app.post('/api/operator/critical-queue/escalate', requireRole('operator'), async (req, res) => {
    const body = (req.body || {}) as { requestId?: string; reason?: string };
    const requestId = sanitizeText(body.requestId, 40);
    const reason =
      sanitizeText(body.reason, 400) ||
      'Escalated to Incident Commander for urgent command decision.';

    if (!requestId) {
      return res.status(400).json({ error: 'requestId is required.' });
    }

    const txResult = await runDbTransaction(() => {
      const existingSos = readSosDb();
      const idx = existingSos.findIndex((r) => r.id === requestId && !isSoftDeleted(r));
      if (idx === -1) {
        return { status: 404, body: { error: 'SOS request not found.' } };
      }

      const current = existingSos[idx];
      const now = new Date().toISOString();
      const updated: SOSRequest = {
        ...current,
        escalated: true,
        escalationReason: reason,
        criticalAssignmentStatus: 'Critical - Escalated',
        version: (current.version ?? 1) + 1,
        timeline: [
          ...current.timeline,
          {
            status: current.status,
            timestamp: now,
            note: `Critical Escalation (${req.authUser?.name || 'Commander'}): ${reason}`,
          },
        ],
      };

      const nextSos = [...existingSos];
      nextSos[idx] = updated;
      const teams = reconcileTeamsWithSos(readTeamsDb(), nextSos);
      const config = readPriorityConfig();
      const synced = syncCriticalQueueMetadata(nextSos, teams, config);
      writeSosDb(synced.sosRecords);
      writeTeamsDb(teams);

      appendAuditLog({
        actorId: req.authUser?.id || 'operator',
        actorName: req.authUser?.name || 'Operator',
        actorRole: 'operator',
        action: 'CRITICAL_ESCALATED',
        requestId,
        previousStatus: current.criticalAssignmentStatus || current.status,
        nextStatus: 'Critical - Escalated',
        details: reason,
      });

      return {
        status: 200,
        body: {
          assessment: synced.assessment,
          request: normalizeRecord(synced.sosRecords.find((r) => r.id === requestId) || updated),
          requests: synced.sosRecords.map(normalizeRecord).filter((r) => !isSoftDeleted(r)),
          teams,
          auditLogs: readAuditDb().slice(0, 100),
        },
      };
    });

    return res.status(txResult.status).json(txResult.body);
  });

  app.get('/api/operator/critical-queue/config', requireRole('operator'), (_req, res) => {
    return res.json({ config: readPriorityConfig() });
  });

  app.patch('/api/operator/critical-queue/config', requireRole('operator'), async (req, res) => {
    const body = (req.body || {}) as Partial<PriorityEngineConfig>;
    const txResult = await runDbTransaction(() => {
      const current = readPriorityConfig();
      const next: PriorityEngineConfig = {
        simultaneousTieWindowSeconds:
          typeof body.simultaneousTieWindowSeconds === 'number' &&
          Number.isFinite(body.simultaneousTieWindowSeconds) &&
          body.simultaneousTieWindowSeconds >= 0 &&
          body.simultaneousTieWindowSeconds <= 3600
            ? Math.round(body.simultaneousTieWindowSeconds)
            : current.simultaneousTieWindowSeconds,
        escalationWaitThresholdMinutes:
          typeof body.escalationWaitThresholdMinutes === 'number' &&
          Number.isFinite(body.escalationWaitThresholdMinutes) &&
          body.escalationWaitThresholdMinutes >= 1 &&
          body.escalationWaitThresholdMinutes <= 240
            ? Math.round(body.escalationWaitThresholdMinutes)
            : current.escalationWaitThresholdMinutes,
        requireCityMatch:
          typeof body.requireCityMatch === 'boolean'
            ? body.requireCityMatch
            : current.requireCityMatch,
        enforceEquipmentMatch:
          typeof body.enforceEquipmentMatch === 'boolean'
            ? body.enforceEquipmentMatch
            : current.enforceEquipmentMatch,
        enforceSkillMatch:
          typeof body.enforceSkillMatch === 'boolean'
            ? body.enforceSkillMatch
            : current.enforceSkillMatch,
        defaultMaxTravelKmByCategory: {
          ...current.defaultMaxTravelKmByCategory,
          ...(body.defaultMaxTravelKmByCategory || {}),
        },
      };
      writePriorityConfig(next);

      const sos = readSosDb();
      const teams = reconcileTeamsWithSos(readTeamsDb(), sos);
      const synced = syncCriticalQueueMetadata(sos, teams, next);
      writeSosDb(synced.sosRecords);

      appendAuditLog({
        actorId: req.authUser?.id || 'operator',
        actorName: req.authUser?.name || 'Operator',
        actorRole: 'operator',
        action: 'CONFIG_UPDATED',
        details: `Updated priority engine configuration (tieWindow=${next.simultaneousTieWindowSeconds}s, escalateWait=${next.escalationWaitThresholdMinutes}m, cityMatch=${next.requireCityMatch}, equipmentMatch=${next.enforceEquipmentMatch}).`,
      });

      return { config: next, assessment: synced.assessment, auditLogs: readAuditDb().slice(0, 100) };
    });

    return res.json(txResult);
  });

  app.get('/api/operator/audit-logs', requireRole('operator'), (req, res) => {
    const requestId = typeof req.query.requestId === 'string' ? req.query.requestId.trim() : '';
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 100));
    let logs = readAuditDb();
    if (requestId) {
      logs = logs.filter((l) => l.requestId === requestId);
    }
    return res.json({ auditLogs: logs.slice(0, limit) });
  });

  // Operator-only deletion of selected TEST/DEMO SOS records ONLY
  app.post('/api/operator/sos/delete-demo', requireRole('operator'), async (req, res) => {
    const body = (req.body || {}) as { ids?: unknown };
    const rawIds = Array.isArray(body.ids) ? body.ids : [];
    const targetIds = Array.from(
      new Set(rawIds.map((item) => (typeof item === 'string' ? item.trim() : '')).filter(Boolean))
    );

    if (targetIds.length === 0 || targetIds.length > 100) {
      return res.status(400).json({ error: 'Select at least one test/demo SOS ID to delete.' });
    }

    const txResult = await runDbTransaction(() => {
      const existing = readSosDb();
      const targetSet = new Set(targetIds);
      const matching = existing.filter((item) => targetSet.has(item.id) && !isSoftDeleted(item));

      if (matching.length === 0) {
        return { status: 404, body: { error: 'No matching active SOS requests were found.' } };
      }

      const nonDemo = matching.find(
        (item) => item.isDemoRecord !== true && !DEMO_SOS_ID_SET.has(item.id)
      );
      if (nonDemo) {
        return {
          status: 403,
          body: {
            error: `Cannot delete genuine citizen SOS request ${nonDemo.id}. Only test/demo SOS records can be deleted here.`,
            code: 'GENUINE_RECORD_PROTECTED',
          },
        };
      }

      const deletedSet = new Set(matching.map((m) => m.id));
      const remaining = existing.filter((item) => !deletedSet.has(item.id));
      const teams = reconcileTeamsWithSos(readTeamsDb(), remaining);
      const config = readPriorityConfig();
      const synced = syncCriticalQueueMetadata(remaining, teams, config);
      writeSosDb(synced.sosRecords);
      writeTeamsDb(teams);

      return {
        status: 200,
        body: {
          deletedIds: Array.from(deletedSet),
          requests: synced.sosRecords.map(normalizeRecord).filter((r) => !isSoftDeleted(r)),
          teams,
          assessment: synced.assessment,
        },
      };
    });

    return res.status(txResult.status).json(txResult.body);
  });

  app.delete('/api/sos/demo', requireRole('operator'), async (_req, res) => {
    const result = await runDbTransaction(() => {
      const existing = readSosDb();
      const removed = existing.filter(
        (item) => item.isDemoRecord === true || DEMO_SOS_ID_SET.has(item.id)
      );
      const remaining = existing.filter(
        (item) => item.isDemoRecord !== true && !DEMO_SOS_ID_SET.has(item.id)
      );
      const teams = reconcileTeamsWithSos(readTeamsDb(), remaining);
      const config = readPriorityConfig();
      const synced = syncCriticalQueueMetadata(remaining, teams, config);
      writeSosDb(synced.sosRecords);
      writeTeamsDb(teams);
      return {
        removedCount: removed.length,
        removedIds: removed.map((r) => r.id),
        requests: synced.sosRecords.map(normalizeRecord).filter((r) => !isSoftDeleted(r)),
        teams,
        assessment: synced.assessment,
      };
    });
    return res.json(result);
  });

  app.post('/api/sos/reset', requireRole('operator'), async (_req, res) => {
    const result = await runDbTransaction(() => {
      const existing = readSosDb();
      const remaining = existing.filter(
        (item) => item.isDemoRecord !== true && !DEMO_SOS_ID_SET.has(item.id)
      );
      const teams = reconcileTeamsWithSos(readTeamsDb(), remaining);
      const config = readPriorityConfig();
      const synced = syncCriticalQueueMetadata(remaining, teams, config);
      writeSosDb(synced.sosRecords);
      writeTeamsDb(teams);
      return {
        requests: synced.sosRecords.map(normalizeRecord).filter((r) => !isSoftDeleted(r)),
        teams,
        assessment: synced.assessment,
      };
    });
    return res.json(result);
  });

  // Operator Rescue Team Management
  app.get('/api/operator/teams', requireRole('operator'), (_req, res) => {
    const sos = readSosDb();
    const teams = reconcileTeamsWithSos(readTeamsDb(), sos);
    return res.json({ teams });
  });

  app.post('/api/operator/teams', requireRole('operator'), async (req, res) => {
    const body = (req.body || {}) as {
      name?: string;
      category?: TeamCategory;
      baseZone?: string;
      personnelCount?: number;
      city?: string;
      serviceAreas?: string[];
      lat?: number;
      lng?: number;
      equipment?: string[];
      skills?: string[];
      maxConcurrentMissions?: number;
      maxTravelDistanceKm?: number;
      canCrossFloodedAccess?: boolean;
    };
    const name = sanitizeText(body.name, 100);
    const category = body.category;
    const baseZone = sanitizeText(body.baseZone, 120) || 'Sector 1 · Central Hub';
    const personnelCount = Math.max(2, Number(body.personnelCount) || 4);

    if (name.length < 2) {
      return res.status(400).json({ error: 'Rescue team name is required.' });
    }
    if (!category || !VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: 'Valid rescue team category is required.' });
    }

    const txResult = await runDbTransaction(() => {
      const prefix =
        category === 'Boat Rescue'
          ? 'BT'
          : category === 'Medical'
            ? 'MD'
            : category === 'Ground Support'
              ? 'GS'
              : 'HS';

      const teams = readTeamsDb();
      let id = `${prefix}-${Math.floor(10 + Math.random() * 89)}`;
      while (teams.some((tm) => tm.id === id)) {
        id = `${prefix}-${Math.floor(10 + Math.random() * 89)}`;
      }

      const city = sanitizeText(body.city, 60) || undefined;
      const newTeam: RescueTeam = hydrateTeamDefaults({
        id,
        name,
        category,
        availability: 'Available',
        operationalStatus: 'Registered and staged for dispatch',
        baseZone,
        personnelCount: Math.round(personnelCount),
        isDemoRecord: false,
        city,
        serviceAreas: Array.isArray(body.serviceAreas)
          ? body.serviceAreas.map((s) => sanitizeText(s, 60)).filter(Boolean)
          : undefined,
        lat: typeof body.lat === 'number' && Number.isFinite(body.lat) ? body.lat : undefined,
        lng: typeof body.lng === 'number' && Number.isFinite(body.lng) ? body.lng : undefined,
        equipment: Array.isArray(body.equipment) && body.equipment.length > 0
          ? body.equipment.map((s) => sanitizeText(s, 60)).filter(Boolean)
          : categoryDefaultEquipment(category),
        skills: Array.isArray(body.skills) && body.skills.length > 0
          ? body.skills.map((s) => sanitizeText(s, 60)).filter(Boolean)
          : categoryDefaultSkills(category),
        activeMissionIds: [],
        maxConcurrentMissions: Math.max(1, Number(body.maxConcurrentMissions) || 1),
        maxTravelDistanceKm:
          typeof body.maxTravelDistanceKm === 'number' && Number.isFinite(body.maxTravelDistanceKm)
            ? body.maxTravelDistanceKm
            : undefined,
        canCrossFloodedAccess:
          typeof body.canCrossFloodedAccess === 'boolean' ? body.canCrossFloodedAccess : undefined,
        version: 1,
      });

      const nextTeams = [newTeam, ...teams];
      const sos = readSosDb();
      const config = readPriorityConfig();
      const synced = syncCriticalQueueMetadata(sos, nextTeams, config);
      writeTeamsDb(nextTeams);
      writeSosDb(synced.sosRecords);

      return { team: newTeam, teams: nextTeams, assessment: synced.assessment };
    });

    return res.status(201).json(txResult);
  });

  app.patch('/api/operator/teams/:id', requireRole('operator'), async (req, res) => {
    const { id } = req.params;
    const body = (req.body || {}) as {
      availability?: TeamAvailability;
      operationalStatus?: string;
    };

    if (body.availability && !VALID_AVAILABILITIES.includes(body.availability)) {
      return res.status(400).json({ error: 'Invalid team availability value.' });
    }

    const txResult = await runDbTransaction(() => {
      const teams = readTeamsDb();
      const idx = teams.findIndex((tm) => tm.id === id);
      if (idx === -1) {
        return { status: 404, body: { error: 'Rescue team not found.' } };
      }

      const current = teams[idx];
      const nextAvailability = body.availability ?? current.availability;
      const clearedAssignmentId =
        nextAvailability === 'Available' ? current.currentAssignmentId : undefined;

      const updatedTeam: RescueTeam = {
        ...current,
        availability: nextAvailability,
        currentAssignmentId:
          nextAvailability === 'Available' ? undefined : current.currentAssignmentId,
        activeMissionIds:
          nextAvailability === 'Available' ? [] : current.activeMissionIds || [],
        operationalStatus:
          sanitizeText(body.operationalStatus, 200) ||
          (nextAvailability === 'Available'
            ? 'Staged and available for dispatch'
            : current.operationalStatus),
        version: (current.version ?? 1) + 1,
      };

      const nextTeams = [...teams];
      nextTeams[idx] = updatedTeam;

      // If team was released to Available, also clear any dangling assignment or keep SOS consistent & reassess Critical queue
      let sos = readSosDb();
      if (clearedAssignmentId) {
        sos = sos.map((r) =>
          r.id === clearedAssignmentId && r.assignedTeamId === id
            ? {
                ...r,
                assignedTeamId: undefined,
                status: r.status === 'Assigned' || r.status === 'Rescue In Progress' ? 'Verified' : r.status,
              }
            : r
        );
        appendAuditLog({
          actorId: req.authUser?.id || 'operator',
          actorName: req.authUser?.name || 'Operator',
          actorRole: 'operator',
          action: 'TEAM_RELEASED',
          requestId: clearedAssignmentId,
          teamId: id,
          previousStatus: current.availability,
          nextStatus: 'Available',
          details: `Team ${id} manually set to Available; Critical emergency queue reassessed.`,
        });
      }

      const config = readPriorityConfig();
      const synced = syncCriticalQueueMetadata(sos, nextTeams, config);
      writeTeamsDb(nextTeams);
      writeSosDb(synced.sosRecords);

      return {
        status: 200,
        body: { team: updatedTeam, teams: nextTeams, assessment: synced.assessment },
      };
    });

    return res.status(txResult.status).json(txResult.body);
  });

  // Operator-only Provisioning of Additional Rescue Operator Accounts
  app.post('/api/operator/accounts', requireRole('operator'), (req, res) => {
    const body = (req.body || {}) as {
      name?: string;
      email?: string;
      username?: string;
      password?: string;
    };

    const name = String(body.name ?? '').trim();
    const email = String(body.email ?? '').trim().toLowerCase();
    const username = String(body.username ?? '').trim().toLowerCase();
    const password = String(body.password ?? '');

    if (name.length < 2) {
      return res.status(400).json({ error: 'Operator name must be at least 2 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Valid operator email is required.' });
    }
    if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
      return res.status(400).json({
        error: 'Username must be 3-32 characters (letters, numbers, ., _, -).',
      });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const users = readUsersDb();
    if (
      users.some(
        (u) =>
          u.email.toLowerCase() === email ||
          (u.username && u.username.toLowerCase() === username)
      )
    ) {
      return res.status(409).json({ error: 'An account with this email or username already exists.' });
    }

    const created: StoredUser = {
      id: `op-${crypto.randomUUID().slice(0, 8)}`,
      role: 'operator',
      name,
      email,
      username,
      passwordHash: hashPassword(password),
      createdAt: new Date().toISOString(),
    };
    writeUsersDb([...users, created]);
    return res.status(201).json({ operator: sanitizeUser(created) });
  });

  // =========================================================================
  // EMERGENCY-FIRST PUBLIC CITIZEN SOS & VERIFIED TRACKING APIs (No Login Required)
  // =========================================================================

  // Public anonymous SOS creation with rate limiting, spam protection & non-guessable ID
  app.post('/api/sos', sosSubmitLimiter, async (req, res) => {
    const body = (req.body || {}) as {
      citizenName?: string;
      phone?: string;
      peopleCount?: number;
      description?: string;
      medicalInfo?: string;
      hasChildren?: boolean;
      hasElderly?: boolean;
      hasDisabled?: boolean;
      preferredLanguage?: Language;
      urgency?: UrgencyLevel;
      location?: Partial<IncidentLocation>;
      city?: string;
      criticalAssessment?: CriticalAssessment;
      aiSummary?: string;
      website?: string; // Spam honeypot
    };

    if (typeof body.website === 'string' && body.website.trim().length > 0) {
      return res.status(400).json({ error: 'Invalid SOS submission payload.', code: 'SPAM_REJECTED' });
    }

    const citizenName = sanitizeText(body.citizenName, 80) || 'Citizen in Distress';
    const phone = sanitizeText(body.phone, 25);
    const phoneDigits = phone.replace(/\D/g, '');
    if (phoneDigits.length < 7) {
      return res.status(400).json({
        error: 'A valid contact phone number (at least 7 digits) is required for rescue follow-up.',
        code: 'VALIDATION_ERROR',
      });
    }

    const rawPeople = Number(body.peopleCount);
    const peopleCount =
      Number.isFinite(rawPeople) && rawPeople >= 1 ? Math.min(100, Math.round(rawPeople)) : 1;

    const description =
      sanitizeText(body.description, 1200) ||
      'Flood emergency SOS submitted — immediate rescue assistance requested.';
    const medicalInfo = sanitizeText(body.medicalInfo, 600) || 'None reported';
    const loc = body.location;

    if (!loc || typeof loc !== 'object') {
      return res.status(400).json({ error: 'Location information is required.', code: 'INVALID_LOCATION' });
    }

    const latValid = typeof loc.lat === 'number' && Number.isFinite(loc.lat) && loc.lat >= -90 && loc.lat <= 90;
    const lngValid = typeof loc.lng === 'number' && Number.isFinite(loc.lng) && loc.lng >= -180 && loc.lng <= 180;
    const validCoords = latValid && lngValid;
    const addressText = sanitizeText(loc.address || loc.label, 300);

    if (!validCoords && addressText.length < 3) {
      return res.status(400).json({
        error: 'A valid location (GPS coordinates, map pin, or street address) is required.',
        code: 'INVALID_LOCATION',
      });
    }
    if ((loc.lat !== undefined || loc.lng !== undefined) && !validCoords) {
      return res.status(400).json({
        error: 'Provided latitude or longitude is outside valid geographic bounds.',
        code: 'INVALID_LOCATION',
      });
    }

    const validUrgency: UrgencyLevel =
      body.urgency === 'Critical' ||
      body.urgency === 'High' ||
      body.urgency === 'Medium' ||
      body.urgency === 'Low'
        ? body.urgency
        : 'High';
    const validLang: Language =
      body.preferredLanguage === 'hi' || body.preferredLanguage === 'kn'
        ? body.preferredLanguage
        : 'en';

    const savedAddress =
      addressText ||
      (validCoords ? `${Number(loc.lat).toFixed(5)}, ${Number(loc.lng).toFixed(5)}` : 'Reported Location');

    const rawAssessment = body.criticalAssessment && typeof body.criticalAssessment === 'object'
      ? body.criticalAssessment
      : undefined;

    const sanitizedAssessment: CriticalAssessment | undefined = rawAssessment
      ? {
          ...(typeof rawAssessment.immediateLifeThreat === 'boolean'
            ? { immediateLifeThreat: rawAssessment.immediateLifeThreat }
            : {}),
          ...(rawAssessment.worseningSpeed === 'rapid' ||
          rawAssessment.worseningSpeed === 'moderate' ||
          rawAssessment.worseningSpeed === 'stable'
            ? { worseningSpeed: rawAssessment.worseningSpeed }
            : {}),
          ...(typeof rawAssessment.canEvacuateIndependently === 'boolean'
            ? { canEvacuateIndependently: rawAssessment.canEvacuateIndependently }
            : {}),
          ...(typeof rawAssessment.hasPregnantOrInfant === 'boolean'
            ? { hasPregnantOrInfant: rawAssessment.hasPregnantOrInfant }
            : {}),
          ...(typeof rawAssessment.hasSevereInjury === 'boolean'
            ? { hasSevereInjury: rawAssessment.hasSevereInjury }
            : {}),
          ...(rawAssessment.waterDepthLevel === 'chest_or_above' ||
          rawAssessment.waterDepthLevel === 'waist' ||
          rawAssessment.waterDepthLevel === 'ankle_or_road' ||
          rawAssessment.waterDepthLevel === 'unknown'
            ? { waterDepthLevel: rawAssessment.waterDepthLevel }
            : {}),
          ...(typeof rawAssessment.accessBlocked === 'boolean'
            ? { accessBlocked: rawAssessment.accessBlocked }
            : {}),
          ...(Array.isArray(rawAssessment.requiredEquipment)
            ? {
                requiredEquipment: rawAssessment.requiredEquipment
                  .map((e) => sanitizeText(e, 60))
                  .filter(Boolean)
                  .slice(0, 10),
              }
            : {}),
          ...(Array.isArray(rawAssessment.requiredSkills)
            ? {
                requiredSkills: rawAssessment.requiredSkills
                  .map((s) => sanitizeText(s, 60))
                  .filter(Boolean)
                  .slice(0, 10),
              }
            : {}),
          ...(typeof rawAssessment.city === 'string' && rawAssessment.city.trim()
            ? { city: sanitizeText(rawAssessment.city, 60) }
            : {}),
        }
      : undefined;

    const normalizedLocation: IncidentLocation = {
      label: sanitizeText(loc.label || savedAddress, 300) || savedAddress,
      address: savedAddress,
      sector: sanitizeText(loc.sector || extractSectorFromComponents(undefined, savedAddress), 120) || 'Reported Zone',
      ...(typeof loc.city === 'string' && loc.city.trim()
        ? { city: sanitizeText(loc.city, 60) }
        : {}),
      x: typeof loc.x === 'number' && Number.isFinite(loc.x) ? loc.x : 50,
      y: typeof loc.y === 'number' && Number.isFinite(loc.y) ? loc.y : 50,
      lat: validCoords ? Number(loc.lat) : undefined,
      lng: validCoords ? Number(loc.lng) : undefined,
      source:
        loc.source === 'gps' ||
        loc.source === 'map_click' ||
        loc.source === 'map_drag' ||
        loc.source === 'search' ||
        loc.source === 'manual_address'
          ? loc.source
          : validCoords
            ? 'gps'
            : 'manual_address',
      permissionGranted: Boolean(loc.permissionGranted),
      isDeviceLocation: Boolean(loc.isDeviceLocation),
    };

    const txResult = await runDbTransaction(() => {
      const existing = readSosDb();
      const recentDupCutoff = Date.now() - 45 * 1000;
      const isDuplicate = existing.some((item) => {
        if (isSoftDeleted(item) || item.isDemoRecord) return false;
        const submittedMs = new Date(item.submittedAt).getTime();
        if (!Number.isFinite(submittedMs) || submittedMs < recentDupCutoff) return false;
        return (
          item.phone.replace(/\D/g, '') === phoneDigits &&
          item.description.toLowerCase() === description.toLowerCase()
        );
      });
      if (isDuplicate) {
        return {
          status: 429,
          body: {
            error: 'This emergency SOS was already received moments ago. Please track your existing Request ID.',
            code: 'DUPLICATE_SOS',
          },
        };
      }

      const id = generateNonGuessableSosId(existing);
      const trackingToken = generateTrackingToken();
      const trackingSecretHash = hashTrackingToken(trackingToken);
      const now = new Date().toISOString();

      const resolvedCity = resolveRequestCity({
        city: typeof body.city === 'string' ? sanitizeText(body.city, 60) : undefined,
        criticalAssessment: sanitizedAssessment,
        location: normalizedLocation,
      });

      const newReq: SOSRequest = {
        id,
        ownerId: DEFAULT_OWNER_ID,
        ownerName: citizenName,
        citizenName,
        phone,
        peopleCount,
        description,
        medicalInfo,
        hasChildren: Boolean(body.hasChildren),
        hasElderly: Boolean(body.hasElderly),
        hasDisabled: Boolean(body.hasDisabled),
        preferredLanguage: validLang,
        urgency: validUrgency,
        status: 'Pending',
        location: { ...normalizedLocation, city: normalizedLocation.city || resolvedCity },
        city: resolvedCity,
        criticalAssessment: sanitizedAssessment,
        submittedAt: now,
        aiSummary: body.aiSummary ? sanitizeText(body.aiSummary, 600) : undefined,
        isDemoRecord: false,
        trackingSecretHash,
        version: 1,
        timeline: [
          {
            status: 'Pending',
            timestamp: now,
            note: validCoords
              ? `Citizen SOS logged with coordinates (${normalizedLocation.lat!.toFixed(5)}, ${normalizedLocation.lng!.toFixed(5)}).`
              : `Citizen SOS logged with manual address: ${normalizedLocation.address}.`,
          },
        ],
      };

      const nextList = [newReq, ...existing];
      const teams = reconcileTeamsWithSos(readTeamsDb(), nextList);
      const config = readPriorityConfig();
      const synced = syncCriticalQueueMetadata(nextList, teams, config);
      writeSosDb(synced.sosRecords);

      appendAuditLog({
        actorId: DEFAULT_OWNER_ID,
        actorName: citizenName,
        actorRole: 'citizen',
        action: 'SOS_SUBMITTED',
        requestId: id,
        nextStatus: validUrgency === 'Critical' ? 'Critical - Awaiting Assignment' : 'Pending',
        details: `${validUrgency} SOS submitted for ${peopleCount} people in ${resolvedCity}.`,
      });

      if (validUrgency === 'Critical') {
        const assessedItem = synced.assessment.items.find((it) => it.request.id === id);
        if (assessedItem?.recommendedTeam) {
          appendAuditLog({
            actorId: 'system-priority-engine',
            actorName: 'Deterministic Priority Engine',
            actorRole: 'system',
            action: 'TEAM_RECOMMENDED',
            requestId: id,
            teamId: assessedItem.recommendedTeam.id,
            nextStatus: assessedItem.assignmentStatus,
            details: `Recommended ${assessedItem.recommendedTeam.id} (${assessedItem.recommendedTeam.name}) for Rank #${assessedItem.priorityRank} ${id}.`,
          });
        } else if (assessedItem?.equalPriorityTie) {
          appendAuditLog({
            actorId: 'system-priority-engine',
            actorName: 'Deterministic Priority Engine',
            actorRole: 'system',
            action: 'CRITICAL_ESCALATED',
            requestId: id,
            nextStatus: 'Critical - Escalated',
            details: `Equal-priority tie detected with ${assessedItem.tiePeerIds.join(', ')}; escalated to Incident Commander.`,
          });
        }
      }

      const savedRecord = synced.sosRecords.find((r) => r.id === id) || newReq;
      return {
        status: 201,
        body: {
          request: normalizeRecord(savedRecord),
          trackingToken,
        },
      };
    });

    return res.status(txResult.status).json(txResult.body);
  });

  // Public verified Citizen SOS tracking (requires SOS ID + device trackingToken OR matching phone digits)
  app.post('/api/sos/track', trackLimiter, (req, res) => {
    const body = (req.body || {}) as {
      requestId?: string;
      trackingToken?: string;
      phoneVerification?: string;
    };

    const requestId = sanitizeText(body.requestId, 40).toUpperCase();
    if (!requestId) {
      return res.status(400).json({ error: 'SOS Request ID is required.', code: 'VALIDATION_ERROR' });
    }

    const ip = getClientIp(req);
    const lockKey = `${ip}:${requestId}`;
    const lockState = failedTrackAttempts.get(lockKey);
    if (lockState && lockState.lockedUntil > Date.now()) {
      return res.status(429).json({
        error: 'Too many failed verification attempts for this Request ID. Please try again in a few minutes.',
        code: 'TRACK_LOCKED',
      });
    }

    const hasToken = typeof body.trackingToken === 'string' && body.trackingToken.trim().length > 0;
    const phoneDigits = typeof body.phoneVerification === 'string' ? body.phoneVerification.replace(/\D/g, '') : '';
    if (!hasToken && phoneDigits.length < 4) {
      return res.status(400).json({
        error: 'Enter at least the last 4 digits of your contact phone number to verify your request.',
        code: 'VERIFICATION_REQUIRED',
      });
    }

    const all = readSosDb();
    const matched = all.find(
      (item) => !isSoftDeleted(item) && !item.isDemoRecord && item.id.toUpperCase() === requestId
    );
    if (!matched) {
      return res.status(404).json({ error: 'No SOS request matches this ID and verification details.' });
    }

    const verifiedBy = verifyCitizenTrackingProof(matched, body.trackingToken, body.phoneVerification);
    if (!verifiedBy) {
      const nextCount = (lockState?.count || 0) + 1;
      failedTrackAttempts.set(lockKey, {
        count: nextCount,
        lockedUntil: nextCount >= 5 ? Date.now() + 5 * 60 * 1000 : 0,
      });
      return res.status(403).json({
        error: 'Phone verification did not match this SOS Request ID.',
        code: 'VERIFICATION_FAILED',
      });
    }

    failedTrackAttempts.delete(lockKey);
    const teams = readTeamsDb();
    const assignedTeam = matched.assignedTeamId
      ? teams.find((tm) => tm.id === matched.assignedTeamId)
      : undefined;

    return res.json({
      request: toCitizenSafeTrackingView(matched, verifiedBy),
      assignedTeam: assignedTeam
        ? {
            id: assignedTeam.id,
            name: assignedTeam.name,
            category: assignedTeam.category,
            operationalStatus: assignedTeam.operationalStatus,
          }
        : null,
    });
  });

  // Public batch status refresh for SOS receipts saved in the citizen's browser (each verified by trackingToken)
  app.post('/api/sos/track-saved', trackLimiter, (req, res) => {
    const body = (req.body || {}) as {
      receipts?: Array<{ id?: string; trackingToken?: string }>;
    };
    const rawReceipts = Array.isArray(body.receipts) ? body.receipts.slice(0, 20) : [];
    if (rawReceipts.length === 0) {
      return res.json({ requests: [], deletedRequests: [] });
    }

    const all = readSosDb();
    const byId = new Map(all.map((r) => [r.id.toUpperCase(), r]));
    const active: SOSRequest[] = [];
    const deleted: SOSRequest[] = [];

    for (const item of rawReceipts) {
      const id = sanitizeText(item?.id, 40).toUpperCase();
      const token = typeof item?.trackingToken === 'string' ? item.trackingToken.trim() : '';
      if (!id || !token) continue;
      const record = byId.get(id);
      if (!record || record.isDemoRecord) continue;
      if (verifyCitizenTrackingProof(record, token) !== 'token') continue;
      const safe = toCitizenSafeTrackingView(record, 'token');
      if (isSoftDeleted(record)) {
        deleted.push(safe);
      } else {
        active.push(safe);
      }
    }

    return res.json({ requests: active, deletedRequests: deleted });
  });

  // Token-verified citizen soft-delete of their own browser-saved requests
  app.post('/api/sos/delete-selected', trackLimiter, (req, res) => {
    const body = (req.body || {}) as {
      items?: Array<{ id?: string; trackingToken?: string }>;
    };
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Select at least one valid SOS request to remove.' });
    }

    const existing = readSosDb();
    const tokenById = new Map<string, string>();
    for (const entry of rawItems) {
      const id = sanitizeText(entry?.id, 40);
      const token = typeof entry?.trackingToken === 'string' ? entry.trackingToken.trim() : '';
      if (id && token) tokenById.set(id, token);
    }

    const matchingActive = existing.filter(
      (item) => tokenById.has(item.id) && !isSoftDeleted(item) && !item.isDemoRecord
    );
    if (matchingActive.length === 0) {
      return res.status(404).json({ error: 'No matching active SOS requests were found.' });
    }

    const unauthorized = matchingActive.find(
      (item) => verifyCitizenTrackingProof(item, tokenById.get(item.id)) !== 'token'
    );
    if (unauthorized) {
      return res.status(403).json({
        error: `Verification failed for SOS request ${unauthorized.id}.`,
        code: 'FORBIDDEN',
      });
    }

    const now = new Date().toISOString();
    const deletedSet = new Set(matchingActive.map((m) => m.id));
    const nextDb = existing.map((item) =>
      deletedSet.has(item.id) ? { ...item, deletedAt: now } : item
    );
    writeSosDb(nextDb);

    return res.json({ deletedIds: Array.from(deletedSet) });
  });

  app.post('/api/sos/restore', trackLimiter, (req, res) => {
    const body = (req.body || {}) as {
      items?: Array<{ id?: string; trackingToken?: string }>;
    };
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 50) : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ error: 'Specify at least one SOS Request ID to restore.' });
    }

    const existing = readSosDb();
    const tokenById = new Map<string, string>();
    for (const entry of rawItems) {
      const id = sanitizeText(entry?.id, 40);
      const token = typeof entry?.trackingToken === 'string' ? entry.trackingToken.trim() : '';
      if (id && token) tokenById.set(id, token);
    }

    const matchingDeleted = existing.filter(
      (item) => tokenById.has(item.id) && isSoftDeleted(item) && !item.isDemoRecord
    );
    if (matchingDeleted.length === 0) {
      return res.status(404).json({ error: 'No matching deleted SOS requests found.' });
    }

    const unauthorized = matchingDeleted.find(
      (item) => verifyCitizenTrackingProof(item, tokenById.get(item.id)) !== 'token'
    );
    if (unauthorized) {
      return res.status(403).json({
        error: `Verification failed for SOS request ${unauthorized.id}.`,
        code: 'FORBIDDEN',
      });
    }

    const restoredSet = new Set(matchingDeleted.map((m) => m.id));
    const nextDb = existing.map((item) => {
      if (!restoredSet.has(item.id)) return item;
      const copy: SOSRequest = { ...item };
      delete copy.deletedAt;
      return copy;
    });
    writeSosDb(nextDb);

    return res.json({ restoredIds: Array.from(restoredSet) });
  });

  // Operator-only single SOS lookup by ID
  app.get('/api/sos/:id', requireRole('operator'), (req, res) => {
    const targetId = String(req.params.id || '').trim().toLowerCase();
    if (!targetId) {
      return res.status(400).json({ error: 'SOS Request ID is required.' });
    }
    const requests = readSosDb().map(normalizeRecord);
    const matched = requests.find((item) => !isSoftDeleted(item) && item.id.toLowerCase() === targetId);
    if (!matched) {
      return res.status(404).json({ error: 'SOS request not found.' });
    }
    const teams = readTeamsDb();
    const assignedTeam = matched.assignedTeamId
      ? teams.find((tm) => tm.id === matched.assignedTeamId)
      : undefined;
    return res.json({
      request: matched,
      assignedTeam: assignedTeam
        ? {
            id: assignedTeam.id,
            name: assignedTeam.name,
            category: assignedTeam.category,
            operationalStatus: assignedTeam.operationalStatus,
          }
        : null,
    });
  });

  // =========================================================================
  // VOICE NOTES & TRANSLATION PERSISTENCE (Operator Managed; Verified Citizen Append)
  // =========================================================================

  app.get('/api/voice-notes', requireRole('operator'), (_req, res) => {
    return res.json({ voiceNotes: readVoiceNotesDb() });
  });

  app.post('/api/voice-notes', publicUtilityLimiter, (req, res) => {
    const auth = authenticateRequest(req);
    const body = (req.body || {}) as {
      requestId?: string;
      trackingToken?: string;
      originalLanguage?: Language;
      originalTranscript?: string;
      translations?: Partial<Record<Language, string>>;
      audioDataUrl?: string;
    };

    const requestId = sanitizeText(body.requestId, 40);
    const originalTranscript = sanitizeText(body.originalTranscript, 2000);
    const originalLanguage: Language =
      body.originalLanguage === 'hi' || body.originalLanguage === 'kn' ? body.originalLanguage : 'en';

    if (!requestId || !originalTranscript) {
      return res.status(400).json({ error: 'Linked SOS requestId and transcript are required.' });
    }

    const sos = readSosDb().find((r) => r.id === requestId && !isSoftDeleted(r));
    if (!sos) {
      return res.status(404).json({ error: 'Linked SOS request not found.' });
    }

    if (!auth) {
      if (sos.isDemoRecord || verifyCitizenTrackingProof(sos, body.trackingToken) !== 'token') {
        return res.status(401).json({
          error: 'Authentication or valid SOS tracking token is required.',
          code: 'UNAUTHORIZED',
        });
      }
    }

    const senderRole: UserRole = auth ? 'operator' : 'citizen';
    const senderName = auth ? auth.user.name : sos.citizenName;

    const notes = readVoiceNotesDb();
    const newNote: VoiceNoteMessage = {
      id: `VN-${Math.floor(200 + Math.random() * 799)}-${Date.now().toString().slice(-3)}`,
      requestId,
      senderRole,
      senderName,
      originalLanguage,
      originalTranscript,
      translations: body.translations && typeof body.translations === 'object' ? body.translations : {},
      audioDataUrl: typeof body.audioDataUrl === 'string' ? body.audioDataUrl : undefined,
      createdAt: new Date().toISOString(),
      isDemoRecord: false,
    };

    const nextNotes = [newNote, ...notes];
    writeVoiceNotesDb(nextNotes);
    return res.status(201).json({ voiceNote: newNote });
  });

  app.patch('/api/voice-notes/:id/translate', requireRole('operator'), (req, res) => {
    const { id } = req.params;
    const body = (req.body || {}) as { lang?: Language; translatedText?: string };
    const lang = body.lang;
    const translatedText = sanitizeText(body.translatedText, 2000);

    if ((lang !== 'en' && lang !== 'hi' && lang !== 'kn') || !translatedText) {
      return res.status(400).json({ error: 'Valid target language and translatedText are required.' });
    }

    const notes = readVoiceNotesDb();
    const idx = notes.findIndex((n) => n.id === id);
    if (idx === -1) {
      return res.status(404).json({ error: 'Voice note not found.' });
    }

    const target = notes[idx];
    const updated: VoiceNoteMessage = {
      ...target,
      translations: { ...target.translations, [lang]: translatedText },
    };
    const nextNotes = [...notes];
    nextNotes[idx] = updated;
    writeVoiceNotesDb(nextNotes);
    return res.json({ voiceNote: updated });
  });

  // =========================================================================
  // GOOGLE GEOCODING PROXY (Public Citizen SOS & Operator Map, Rate-Limited)
  // =========================================================================

  app.get('/api/geocode/reverse', publicUtilityLimiter, async (req, res) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const lang = String(req.query.lang || 'en');

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Valid lat and lng coordinates are required.', code: 'INVALID_COORDS' });
    }

    const mapsApiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
    if (!mapsApiKey) {
      return res.status(503).json({ error: 'Google Maps API key is missing.', code: 'MISSING_API_KEY' });
    }

    const referer = String(req.headers.referer || req.headers.origin || process.env.APP_URL || '');
    const commonHeaders: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': mapsApiKey,
      'X-Goog-FieldMask': 'results.placeId,results.formattedAddress,results.addressComponents',
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    };
    if (referer) {
      commonHeaders['Referer'] = referer;
    }

    try {
      const v4Url = new URL('https://geocode.googleapis.com/v4/geocode/location');
      v4Url.searchParams.set('location.latitude', String(lat));
      v4Url.searchParams.set('location.longitude', String(lng));
      v4Url.searchParams.set('languageCode', lang);

      const v4Resp = await fetch(v4Url.toString(), { method: 'GET', headers: commonHeaders });
      if (v4Resp.status === 429) {
        return res.status(429).json({ error: 'Google Maps quota exceeded.', code: 'QUOTA_EXCEEDED' });
      }
      if (v4Resp.ok) {
        const v4Data = (await v4Resp.json()) as {
          results?: Array<{
            placeId?: string;
            formattedAddress?: string;
            addressComponents?: Array<{ longText?: string; types?: string[] }>;
          }>;
        };
        const first = v4Data.results?.[0];
        if (first?.formattedAddress) {
          return res.json({
            address: first.formattedAddress,
            sector: extractSectorFromComponents(first.addressComponents, first.formattedAddress),
            placeId: first.placeId,
          });
        }
        return res.status(404).json({ error: 'No street address found for these coordinates.', code: 'ZERO_RESULTS' });
      }

      const legacyUrl = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      legacyUrl.searchParams.set('latlng', `${lat},${lng}`);
      legacyUrl.searchParams.set('language', lang);
      legacyUrl.searchParams.set('key', mapsApiKey);

      const legacyHeaders: Record<string, string> = {
        'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
      };
      if (referer) legacyHeaders['Referer'] = referer;

      const legacyResp = await fetch(legacyUrl.toString(), { headers: legacyHeaders });
      const legacyData = (await legacyResp.json()) as {
        status?: string;
        error_message?: string;
        results?: Array<{
          place_id?: string;
          formatted_address?: string;
          address_components?: Array<{ long_name?: string; types?: string[] }>;
        }>;
      };

      if (legacyResp.status === 429 || legacyData.status === 'OVER_QUERY_LIMIT') {
        return res.status(429).json({ error: 'Google Maps quota exceeded.', code: 'QUOTA_EXCEEDED' });
      }
      if (legacyData.status === 'REQUEST_DENIED' || legacyResp.status === 403 || legacyResp.status === 401) {
        return res.status(403).json({
          error: legacyData.error_message || 'Google Maps API key invalid or restricted.',
          code: 'INVALID_API_KEY',
        });
      }
      if (legacyData.status === 'ZERO_RESULTS' || !legacyData.results?.length) {
        return res.status(404).json({ error: 'No street address found for these coordinates.', code: 'ZERO_RESULTS' });
      }
      const match = legacyData.results[0];
      if (!match?.formatted_address) {
        return res.status(404).json({ error: 'No street address found for these coordinates.', code: 'ZERO_RESULTS' });
      }
      return res.json({
        address: match.formatted_address,
        sector: extractSectorFromComponents(match.address_components, match.formatted_address),
        placeId: match.place_id,
      });
    } catch (err: unknown) {
      console.error('Reverse geocoding error:', err);
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Reverse geocoding service unavailable.',
        code: 'GEOCODE_FAILED',
      });
    }
  });

  app.get('/api/geocode/search', publicUtilityLimiter, async (req, res) => {
    const address = String(req.query.address || '').trim();
    const lang = String(req.query.lang || 'en');

    if (address.length < 2) {
      return res.status(400).json({ error: 'Search query must be at least 2 characters.', code: 'INVALID_QUERY' });
    }

    const mapsApiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY;
    if (!mapsApiKey) {
      return res.status(503).json({ error: 'Google Maps API key is missing.', code: 'MISSING_API_KEY' });
    }

    const referer = String(req.headers.referer || req.headers.origin || process.env.APP_URL || '');
    const headers: Record<string, string> = {
      'X-Goog-Maps-Solution-ID': 'gmp_mcp_codeassist_v1_aistudio',
    };
    if (referer) headers['Referer'] = referer;

    try {
      const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
      url.searchParams.set('address', address);
      url.searchParams.set('language', lang);
      url.searchParams.set('key', mapsApiKey);

      const resp = await fetch(url.toString(), { headers });
      const data = (await resp.json()) as {
        status?: string;
        error_message?: string;
        results?: Array<{
          place_id?: string;
          formatted_address?: string;
          geometry?: { location?: { lat?: number; lng?: number } };
          address_components?: Array<{ long_name?: string; types?: string[] }>;
        }>;
      };

      if (resp.status === 429 || data.status === 'OVER_QUERY_LIMIT') {
        return res.status(429).json({ error: 'Google Maps quota exceeded.', code: 'QUOTA_EXCEEDED' });
      }
      if (data.status === 'REQUEST_DENIED' || resp.status === 403 || resp.status === 401) {
        return res.status(403).json({
          error: data.error_message || 'Google Maps API key invalid or restricted.',
          code: 'INVALID_API_KEY',
        });
      }
      if (data.status === 'ZERO_RESULTS' || !data.results?.length) {
        return res.status(404).json({ error: 'No matching location found.', code: 'ZERO_RESULTS' });
      }
      const first = data.results[0];
      const lat = first?.geometry?.location?.lat;
      const lng = first?.geometry?.location?.lng;
      if (typeof lat !== 'number' || typeof lng !== 'number') {
        return res.status(404).json({ error: 'No coordinates returned for address.', code: 'ZERO_RESULTS' });
      }
      return res.json({
        lat,
        lng,
        address: first.formatted_address || address,
        sector: extractSectorFromComponents(first.address_components, first.formatted_address || address),
        placeId: first.place_id,
      });
    } catch (err: unknown) {
      console.error('Forward geocoding error:', err);
      return res.status(502).json({
        error: err instanceof Error ? err.message : 'Address search failed.',
        code: 'GEOCODE_FAILED',
      });
    }
  });

  // =========================================================================
  // AI ENDPOINTS (Citizen Voice Intake Rate-Limited; Operator Tools Protected)
  // =========================================================================

  // 1. Conversational Flood Triage Assistant (Login-free Citizen or Operator, rate-limited)
  app.post('/api/ai/assistant', aiConversationLimiter, async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        code: 'MISSING_API_KEY',
        retryable: false,
      });
    }

    try {
      const { messages, language = 'en', currentData = {}, locationShared = false } = (req.body ||
        {}) as {
        messages?: Array<{ role: 'user' | 'assistant'; text: string }>;
        language?: 'en' | 'hi' | 'kn';
        currentData?: Record<string, unknown>;
        locationShared?: boolean;
      };

      if (!Array.isArray(messages) || messages.length === 0) {
        return res.status(400).json({
          error: 'Conversation messages are required.',
          code: 'INVALID_ARGUMENT',
          retryable: false,
        });
      }

      const validMessages = messages
        .slice(-30)
        .map((m) => ({
          role: m?.role === 'assistant' ? 'assistant' : 'user',
          text: sanitizeText(m?.text, 1000),
        }))
        .filter((m) => m.text.length > 0);

      if (validMessages.length === 0) {
        return res.status(400).json({
          error: 'At least one non-empty message is required.',
          code: 'INVALID_ARGUMENT',
          retryable: false,
        });
      }

      // Build valid alternating multi-turn Gemini contents starting and ending with 'user'
      const multiTurnContents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
      for (const msg of validMessages) {
        const geminiRole: 'user' | 'model' = msg.role === 'assistant' ? 'model' : 'user';
        if (multiTurnContents.length === 0 && geminiRole === 'model') {
          continue;
        }
        const prev = multiTurnContents[multiTurnContents.length - 1];
        if (prev && prev.role === geminiRole) {
          prev.parts[0].text = `${prev.parts[0].text}\n${msg.text}`;
        } else {
          multiTurnContents.push({ role: geminiRole, parts: [{ text: msg.text }] });
        }
      }

      if (
        multiTurnContents.length === 0 ||
        multiTurnContents[multiTurnContents.length - 1].role !== 'user'
      ) {
        return res.status(400).json({
          error: 'A citizen message is required to continue the conversation.',
          code: 'INVALID_ARGUMENT',
          retryable: false,
        });
      }

      const targetLang = LANGUAGE_NAMES[language] ?? 'English';
      const systemInstruction = `
You are ReliefMesh AI, a calm, compassionate, clear flood emergency assistant helping citizens, elderly people, injured people, or persons with disabilities.
Respond ONLY in ${targetLang}. Keep sentences short, plain, clear, and reassuring.

Known SOS data collected so far (remember all non-null fields and never repeatedly ask for information already provided):
${JSON.stringify({ ...currentData, locationShared })}

Instructions:
1. Maintain full continuity across the conversation:
   - Never reset or forget details given in earlier turns.
   - Check what is already known in "Known SOS data collected so far" and in prior turns.
   - Do NOT ask again for any detail the citizen already answered (for example, if peopleCount, injuries, elderly/children/disabled, location, citizenName, or phone is already known).
2. Understand whether the citizen is reporting an active flood emergency OR asking a flood-related question (preparedness, safe evacuation, tracking an SOS request, or relief shelters):
   - For immediate flood danger: give concise life-safety guidance (move to a higher dry floor/rooftop away from electrical hazards) alongside collecting rescue details.
   - For tracking queries: tell them they can use Track Request with their Request ID and phone number.
3. Progressively collect and update emergency details in "extracted" on the VERY SAME turn they are mentioned in ANY language (English, Hindi, or Kannada — e.g. convert number words like "four", "तीन", "ಐದು" to integer peopleCount immediately, and detect "ವೃದ್ಧರು"/"दादाजी" as hasElderly=true, "ಮಗು"/"बच्चा" as hasChildren=true). Always preserve known non-null values from earlier turns unless the citizen updates them:
   - citizenName (string or null if not yet mentioned)
   - phone (contact phone number string or null if not yet mentioned)
   - peopleCount (integer or null if unclear)
   - description (concise factual description of the flood emergency or null)
   - injuries (medical/injury details or "None reported" if explicitly stated none, else null)
   - hasChildren (boolean or null)
   - hasElderly (boolean or null)
   - hasDisabled (boolean or null — true if anyone with a disability/mobility need is mentioned)
   - locationMentioned (village, town, area, street, or landmark string or null)
   - urgency ("Critical" | "High" | "Medium" | "Low")
   - summary (1-2 concise sentences summarizing the situation in ${targetLang})
4. Ask only for missing essential information (1-2 short, clear follow-up questions per turn in ${targetLang}):
   - Essential items to gather progressively: emergency situation, number of people, injuries/medical needs, vulnerable persons (children/elderly/disabilities), location (unless locationShared is true or locationMentioned is set), contact phone number, and citizen name if available.
   - Once essential emergency details are collected (or citizen confirms details), clearly summarize the details in ${targetLang}, note whether location is captured, ask them to confirm their emergency details and press "Confirm & Submit SOS", and set readyToConfirm = true.
`.trim();

      const runAssistantCall = () =>
        generateTextWithTimeoutAndFallback(() => ({
          contents: multiTurnContents,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                reply: {
                  type: Type.STRING,
                  description: `Assistant response written strictly in ${targetLang}.`,
                },
                extracted: {
                  type: Type.OBJECT,
                  properties: {
                    citizenName: { type: Type.STRING, nullable: true },
                    phone: { type: Type.STRING, nullable: true },
                    peopleCount: { type: Type.INTEGER, nullable: true },
                    description: { type: Type.STRING, nullable: true },
                    injuries: { type: Type.STRING, nullable: true },
                    hasChildren: { type: Type.BOOLEAN, nullable: true },
                    hasElderly: { type: Type.BOOLEAN, nullable: true },
                    hasDisabled: { type: Type.BOOLEAN, nullable: true },
                    locationMentioned: { type: Type.STRING, nullable: true },
                    urgency: { type: Type.STRING, nullable: true },
                    summary: { type: Type.STRING, nullable: true },
                    readyToConfirm: { type: Type.BOOLEAN },
                    missingFields: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                },
              },
              required: ['reply', 'extracted'],
            },
          },
        }));

      const clientManagesRetry = req.headers['x-client-retry'] === '1';
      const { response } = clientManagesRetry
        ? await runAssistantCall()
        : await withGeminiRetry(() => runAssistantCall(), {
            delaysMs: GEMINI_RETRY_DELAYS_MS,
          });

      const raw = (response.text ?? '')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      if (!raw) {
        return res.status(502).json({
          error: 'AI assistant returned an empty response.',
          code: 'INVALID_AI_RESPONSE',
          retryable: true,
        });
      }

      let parsed: { reply?: unknown; extracted?: Record<string, unknown> };
      try {
        parsed = JSON.parse(raw) as { reply?: unknown; extracted?: Record<string, unknown> };
      } catch {
        // If Gemini returned plain text instead of JSON despite schema, preserve reply cleanly if non-empty
        if (!raw.startsWith('{') && !raw.startsWith('[') && raw.length >= 2) {
          parsed = { reply: raw, extracted: {} };
        } else {
          return res.status(502).json({
            error: 'AI assistant returned an invalid response format.',
            code: 'INVALID_AI_RESPONSE',
            retryable: true,
          });
        }
      }

      const replyText = typeof parsed?.reply === 'string' ? parsed.reply.trim() : '';
      if (!replyText) {
        return res.status(502).json({
          error: 'AI assistant did not generate a valid reply.',
          code: 'INVALID_AI_RESPONSE',
          retryable: true,
        });
      }

      const rawExt =
        parsed.extracted && typeof parsed.extracted === 'object' ? parsed.extracted : {};
      const pickStr = (key: string): string | null => {
        const nextVal = typeof rawExt[key] === 'string' ? rawExt[key].trim() : '';
        if (nextVal) return nextVal;
        const prevVal = typeof currentData[key] === 'string' ? currentData[key].trim() : '';
        return prevVal || null;
      };
      const pickBool = (key: string): boolean | null => {
        if (typeof rawExt[key] === 'boolean') return rawExt[key];
        if (typeof currentData[key] === 'boolean') return currentData[key];
        return null;
      };
      const rawPeople =
        typeof rawExt.peopleCount === 'number' && Number.isFinite(rawExt.peopleCount) && rawExt.peopleCount >= 1
          ? Math.round(rawExt.peopleCount)
          : typeof currentData.peopleCount === 'number' &&
              Number.isFinite(currentData.peopleCount) &&
              currentData.peopleCount >= 1
            ? Math.round(currentData.peopleCount)
            : null;

      const hasAllEssentials = Boolean(
        rawPeople &&
          (pickStr('locationMentioned') || locationShared) &&
          pickStr('phone') &&
          (pickStr('summary') || pickStr('description'))
      );

      const mergedExtracted = {
        citizenName: pickStr('citizenName'),
        phone: pickStr('phone'),
        peopleCount: rawPeople,
        description: pickStr('description') || pickStr('summary'),
        injuries: pickStr('injuries'),
        hasChildren: pickBool('hasChildren'),
        hasElderly: pickBool('hasElderly'),
        hasDisabled: pickBool('hasDisabled'),
        locationMentioned: pickStr('locationMentioned'),
        urgency: pickStr('urgency') || 'High',
        summary: pickStr('summary') || pickStr('description'),
        readyToConfirm: Boolean(rawExt.readyToConfirm) || hasAllEssentials,
        missingFields: Array.isArray(rawExt.missingFields)
          ? rawExt.missingFields.filter((f): f is string => typeof f === 'string')
          : [],
      };

      return res.json({
        reply: replyText,
        extracted: mergedExtracted,
      });
    } catch (err: unknown) {
      const info = extractGeminiErrorInfo(err);
      console.error('Assistant API error:', info.status, info.code, sanitizePublicErrorMessage(info.message));
      return res.status(info.status).json({
        error: sanitizePublicErrorMessage(info.message),
        code: info.code,
        retryable: info.retryable,
        isQuotaExhausted: Boolean(info.isQuotaExhausted),
        retryAfterMs: info.retryAfterMs,
      });
    }
  });

  // 2. Operator Incident AI Brief (Rescue Operator Only)
  app.post('/api/ai/summarize', requireRole('operator'), async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        code: 'MISSING_API_KEY',
        retryable: false,
      });
    }

    try {
      const { incident, language = 'en' } = (req.body || {}) as {
        incident?: Record<string, unknown>;
        language?: string;
      };
      if (!incident) {
        return res.status(400).json({ error: 'Incident payload is required.', code: 'INVALID_ARGUMENT' });
      }
      const targetLang = LANGUAGE_NAMES[language] ?? 'English';

      const { response } = await withGeminiRetry(
        () =>
          generateTextWithTimeoutAndFallback(() => ({
            contents: `Create a crisp 2-sentence Rescue Operator triage brief in ${targetLang} for this flood SOS incident, including recommended rescue unit type (Boat Rescue, Medical, Ground Support, or Helicopter Support) and life-safety priority:\n${JSON.stringify(incident)}`,
          })),
        { delaysMs: GEMINI_RETRY_DELAYS_MS }
      );

      return res.json({ summary: (response.text ?? '').trim() });
    } catch (err: unknown) {
      const info = extractGeminiErrorInfo(err);
      console.error('Summarize API error:', info.status, info.code, sanitizePublicErrorMessage(info.message));
      return res.status(info.status).json({
        error: sanitizePublicErrorMessage(info.message),
        code: info.code,
        retryable: info.retryable,
        isQuotaExhausted: Boolean(info.isQuotaExhausted),
      });
    }
  });

  // 3. Multilingual Translation for Voice Notes (Rescue Operator Only)
  app.post('/api/ai/translate', requireRole('operator'), async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        code: 'MISSING_API_KEY',
        retryable: false,
      });
    }

    try {
      const { text, sourceLanguage, targetLanguage } = (req.body || {}) as {
        text?: string;
        sourceLanguage?: string;
        targetLanguage?: string;
      };

      if (!text || !targetLanguage) {
        return res.status(400).json({ error: 'Text and targetLanguage are required.', code: 'INVALID_ARGUMENT' });
      }

      if (sourceLanguage === targetLanguage) {
        return res.json({ translatedText: text });
      }

      const srcName = (sourceLanguage && LANGUAGE_NAMES[sourceLanguage]) ?? sourceLanguage ?? 'detected language';
      const tgtName = LANGUAGE_NAMES[targetLanguage] ?? targetLanguage;

      const { response } = await withGeminiRetry(
        () =>
          generateTextWithTimeoutAndFallback(() => ({
            contents: `Translate this flood emergency communication accurately from ${srcName} to ${tgtName}. Preserve all names, numbers, team IDs, and medical urgency accurately. Return ONLY the translated text without quotes or commentary:\n\n${text}`,
          })),
        { delaysMs: GEMINI_RETRY_DELAYS_MS }
      );

      return res.json({ translatedText: (response.text ?? '').trim() });
    } catch (err: unknown) {
      const info = extractGeminiErrorInfo(err);
      console.error('Translate API error:', info.status, info.code, sanitizePublicErrorMessage(info.message));
      return res.status(info.status).json({
        error: sanitizePublicErrorMessage(info.message),
        code: info.code,
        retryable: info.retryable,
        isQuotaExhausted: Boolean(info.isQuotaExhausted),
      });
    }
  });

  // 4. Audio Transcription (Citizen Voice Reporting or Operator, Rate-Limited)
  app.post('/api/ai/transcribe', publicUtilityLimiter, async (req, res) => {
    if (!ai) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        code: 'MISSING_API_KEY',
        retryable: false,
      });
    }

    try {
      const { audioBase64, mimeType = 'audio/webm', language = 'en' } = (req.body || {}) as {
        audioBase64?: string;
        mimeType?: string;
        language?: string;
      };

      if (!audioBase64) {
        return res.status(400).json({ error: 'Audio data is required.', code: 'INVALID_ARGUMENT' });
      }

      const langLabel = LANGUAGE_NAMES[language] ?? 'the spoken language';
      const response = await withGeminiRetry(
        () =>
          ai.models.generateContent({
            model: 'gemini-3.5-transcribe',
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType,
                    data: audioBase64,
                  },
                },
                {
                  text: `Transcribe this flood emergency voice note accurately in ${langLabel}. Output only the exact spoken transcript without extra commentary.`,
                },
              ],
            },
          }),
        { delaysMs: GEMINI_RETRY_DELAYS_MS }
      );

      return res.json({ transcript: (response.text ?? '').trim() });
    } catch (err: unknown) {
      const info = extractGeminiErrorInfo(err);
      console.error('Transcribe API error:', info.status, info.code, sanitizePublicErrorMessage(info.message));
      return res.status(info.status).json({
        error: sanitizePublicErrorMessage(info.message),
        code: info.code,
        retryable: info.retryable,
      });
    }
  });

  // 5. Text-to-Speech (Citizen Voice Readback or Operator, Rate-Limited)
  app.post('/api/ai/tts', aiConversationLimiter, async (req, res) => {
    if (!ttsAi) {
      return res.status(503).json({
        error: 'GEMINI_API_KEY is not configured on the server.',
        code: 'MISSING_API_KEY',
        retryable: false,
      });
    }

    try {
      const { text, language = 'en' } = (req.body || {}) as { text?: string; language?: string };
      if (!text) {
        return res.status(400).json({ error: 'Text is required for speech generation.', code: 'INVALID_ARGUMENT' });
      }

      const langLabel = LANGUAGE_NAMES[language] ?? 'English';
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: `Calm, clear, reassuring emergency coordinator speaking ${langLabel}`,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return res.status(502).json({
          error: 'No audio returned by TTS model.',
          code: 'INVALID_AI_RESPONSE',
          retryable: false,
        });
      }

      return res.json({ audioBase64: base64Audio, mimeType: 'audio/wav' });
    } catch (err: unknown) {
      const info = extractGeminiErrorInfo(err);
      console.error('TTS API error:', info.status, info.code, sanitizePublicErrorMessage(info.message));
      return res.status(info.status).json({
        error: sanitizePublicErrorMessage(info.message),
        code: info.code,
        retryable: info.retryable,
      });
    }
  });

  // Vite middleware in dev, static serving in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ReliefMesh AI server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
