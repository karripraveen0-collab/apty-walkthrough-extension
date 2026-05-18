import { z } from 'zod';
import type { ApiErrorType, Walkthrough } from './types';

const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? 'http://localhost:3000';

// ── Zod schemas ───────────────────────────────────────────────────────────────
const tokenSchema = z.object({ accessToken: z.string().min(1) });

const stepSchema = z.object({
  id:             z.string(),
  title:          z.string(),
  description:    z.string(),
  selector:       z.object({ primary: z.string(), textFallback: z.string().optional(),
                              structuralFallback: z.string().optional(), label: z.string().optional() }),
  advanceTrigger: z.enum(['next-button', 'click-target', 'input-change']),
  order:          z.number(),
});

const walkthroughSchema = z.object({
  id: z.string(), userId: z.string(), title: z.string(),
  origin: z.string(), pathPattern: z.string(),
  steps: z.array(stepSchema), createdAt: z.string(), updatedAt: z.string(),
});

const walkthroughListSchema = z.array(walkthroughSchema);

// ── Token helpers ─────────────────────────────────────────────────────────────
export const getToken   = async () => ((await chrome.storage.local.get('token'))['token'] as string | undefined) ?? null;
export const setToken   = (t: string) => chrome.storage.local.set({ token: t });
export const clearToken = () => chrome.storage.local.remove('token');

// ── Error types ───────────────────────────────────────────────────────────────
export interface ApiError { statusCode: number; type: ApiErrorType; message: string | string[]; }

export class ApiException extends Error {
  constructor(public readonly error: ApiError) {
    super(Array.isArray(error.message) ? error.message.join(', ') : error.message);
  }
}

function classify(status: number): ApiErrorType {
  if (status === 401) return 'auth';
  if (status === 403) return 'forbidden';
  if (status === 400 || status === 422) return 'validation';
  if (status === 404) return 'not_found';
  return 'unknown';
}

// ── Core fetch ────────────────────────────────────────────────────────────────
async function call<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };

  if (auth) {
    const token = await getToken();
    if (!token) throw new ApiException({ statusCode: 401, type: 'auth', message: 'Not authenticated' });
    headers['Authorization'] = `Bearer ${token}`;
  }

  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, { ...init, headers });
  } catch {
    throw new ApiException({ statusCode: 0, type: 'network', message: 'Network unreachable — is the backend running?' });
  }

  if (!res.ok) {
    let body: Partial<ApiError> = {};
    try { body = await res.json() as Partial<ApiError>; } catch { /* ignore */ }
    throw new ApiException({
      statusCode: res.status,
      type: body.type ?? classify(res.status),
      message: body.message ?? res.statusText,
    });
  }

  return res.json() as Promise<T>;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export async function signup(email: string, password: string): Promise<void> {
  const d = await call<{ accessToken: string }>('/auth/signup', { method: 'POST', body: JSON.stringify({ email, password }) }, false);
  tokenSchema.parse(d); // validate response shape
  await setToken(d.accessToken);
}

export async function login(email: string, password: string): Promise<void> {
  const d = await call<{ accessToken: string }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }, false);
  tokenSchema.parse(d); // validate response shape
  await setToken(d.accessToken);
}

// ── Walkthroughs ──────────────────────────────────────────────────────────────
export async function listWalkthroughs(origin: string, path?: string): Promise<Walkthrough[]> {
  const p = new URLSearchParams({ origin });
  if (path) p.set('path', path);
  const data = await call<unknown>(`/walkthroughs?${p.toString()}`);
  return walkthroughListSchema.parse(data) as Walkthrough[];
}

export async function getWalkthrough(id: string): Promise<Walkthrough> {
  const data = await call<unknown>(`/walkthroughs/${id}`);
  return walkthroughSchema.parse(data) as Walkthrough;
}

export const createWalkthrough = async (body: Omit<Walkthrough, 'id'|'userId'|'createdAt'|'updatedAt'>): Promise<Walkthrough> => {
  const data = await call<unknown>('/walkthroughs', { method: 'POST', body: JSON.stringify(body) });
  return walkthroughSchema.parse(data) as Walkthrough;
};

export const updateWalkthrough = (id: string, body: Partial<Pick<Walkthrough,'title'|'pathPattern'|'steps'>>) =>
  call<Walkthrough>(`/walkthroughs/${id}`, { method: 'PUT', body: JSON.stringify(body) });

export const deleteWalkthrough = (id: string) =>
  call<{ deleted: boolean }>(`/walkthroughs/${id}`, { method: 'DELETE' });
