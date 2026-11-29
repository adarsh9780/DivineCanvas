import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import appConfig from '../app.json';

const endpoint = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT?.replace(/\/$/, '');
const projectId = process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID;
const sessionKey = `divinecanvas.account.${projectId}`;
const cookieHeader = 'X-Fallback-Cookies';
const platformId = Platform.OS === 'ios' ? appConfig.expo.ios.bundleIdentifier : appConfig.expo.android.package;
export const accountEnabled = (Platform.OS === 'ios' || Platform.OS === 'android') && !!endpoint?.startsWith('https://') && !!projectId;

export type AccountSession = { cookies: string; email: string; name?: string; expires: string };
type Account = { email: string; name: string };

export class AccountRequestError extends Error {
  constructor(readonly status: number) {
    super('Appwrite account request failed');
  }
}

async function request(path: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', body?: object, cookies?: string) {
  if (!accountEnabled || !projectId) throw new Error('Account unavailable');
  const headers: Record<string, string> = {
    'X-Appwrite-Project': projectId,
    'Content-Type': 'application/json',
    Origin: `appwrite-${Platform.OS}://${platformId}`,
  };
  if (cookies) headers[cookieHeader] = cookies;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12_000);
  try {
    const response = await fetch(`${endpoint}/account${path}`, {
      method, headers, body: body && JSON.stringify(body), credentials: 'omit', signal: controller.signal,
    });
    if (!response.ok) throw new AccountRequestError(response.status);
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

export async function requestEmailCode(email: string): Promise<string> {
  const response = await request('/tokens/email', 'POST', { email, userId: 'unique()' });
  const token: { userId?: string } = await response.json();
  if (!token.userId) throw new Error('Missing challenge');
  return token.userId;
}

export async function verifyEmailCode(userId: string, code: string, email: string): Promise<AccountSession> {
  const response = await request('/sessions/token', 'POST', { userId, secret: code });
  const { expire }: { expire: string } = await response.json();
  const cookies = response.headers.get(cookieHeader);
  if (!cookies || !Number.isFinite(Date.parse(expire))) throw new Error('Missing session credential');
  const session: AccountSession = { cookies, email, expires: expire };
  try {
    const account = await getAccount(session);
    session.email = account.email;
    session.name = account.name;
    await SecureStore.setItemAsync(sessionKey, JSON.stringify(session));
  } catch (error) {
    await request('/sessions/current', 'DELETE', undefined, cookies).catch(() => undefined);
    throw error;
  }
  return session;
}

export async function getAccount(session: AccountSession): Promise<Account> {
  const response = await request('', 'GET', undefined, session.cookies);
  return response.json();
}

export async function saveAccountName(session: AccountSession, name: string): Promise<AccountSession> {
  const displayName = name.trim();
  if (!displayName || displayName.length > 128) throw new Error('Invalid profile name');
  const response = await request('/name', 'PATCH', { name: displayName }, session.cookies);
  const account: Account = await response.json();
  const updated = { ...session, name: account.name, email: account.email };
  await SecureStore.setItemAsync(sessionKey, JSON.stringify(updated));
  return updated;
}

export async function loadAccountSession(): Promise<AccountSession | null> {
  const stored = await SecureStore.getItemAsync(sessionKey);
  if (!stored) return null;
  const session: AccountSession = JSON.parse(stored);
  if (!session.cookies || !(Date.parse(session.expires) > Date.now())) {
    await SecureStore.deleteItemAsync(sessionKey);
    return null;
  }
  return session;
}

export async function signOutAccount(session: AccountSession) {
  try {
    await request('/sessions/current', 'DELETE', undefined, session.cookies);
  } catch (error) {
    if (!(error instanceof AccountRequestError) || error.status !== 401) throw error;
  }
  await SecureStore.deleteItemAsync(sessionKey);
}
