import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import appConfig from '../app.json';

const endpoint = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT?.replace(/\/$/, '');
const projectId = process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID;
const sessionKey = `divinecanvas.account.${projectId}`;
const cookieHeader = 'X-Fallback-Cookies';
const platformId = Platform.OS === 'ios' ? appConfig.expo.ios.bundleIdentifier : appConfig.expo.android.package;
export const accountEnabled = (Platform.OS === 'ios' || Platform.OS === 'android') && !!endpoint?.startsWith('https://') && !!projectId;

export type AccountSession = { cookies: string; email: string; name?: string; contact?: string; expires: string };
type Account = { email: string; name: string; prefs?: Record<string, unknown> };
const deletionFunctionId = 'delete-account';

export class AccountRequestError extends Error {
  constructor(readonly status: number) {
    super('Appwrite account request failed');
  }
}

async function request(path: string, method: 'GET' | 'POST' | 'PATCH' | 'DELETE', body?: object, cookies?: string, timeoutMs = 12_000) {
  if (!accountEnabled || !projectId) throw new Error('Account unavailable');
  const headers: Record<string, string> = {
    'X-Appwrite-Project': projectId,
    'Content-Type': 'application/json',
    Origin: `appwrite-${Platform.OS}://${platformId}`,
  };
  if (cookies) headers[cookieHeader] = cookies;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${endpoint}${path}`, {
      method, headers, body: body && JSON.stringify(body), credentials: 'omit', signal: controller.signal,
    });
    if (!response.ok) throw new AccountRequestError(response.status);
    return response;
  } finally {
    clearTimeout(timeout);
  }
}

export async function requestEmailCode(email: string): Promise<string> {
  const response = await request('/account/tokens/email', 'POST', { email, userId: 'unique()' });
  const token: { userId?: string } = await response.json();
  if (!token.userId) throw new Error('Missing challenge');
  return token.userId;
}

export async function verifyEmailCode(userId: string, code: string, email: string): Promise<AccountSession> {
  const response = await request('/account/sessions/token', 'POST', { userId, secret: code });
  const { expire }: { expire: string } = await response.json();
  const cookies = response.headers.get(cookieHeader);
  if (!cookies || !Number.isFinite(Date.parse(expire))) throw new Error('Missing session credential');
  const session: AccountSession = { cookies, email, expires: expire };
  try {
    const account = await getAccount(session);
    session.email = account.email;
    session.name = account.name;
    session.contact = accountContact(account);
    await SecureStore.setItemAsync(sessionKey, JSON.stringify(session));
  } catch (error) {
    await request('/account/sessions/current', 'DELETE', undefined, cookies).catch(() => undefined);
    throw error;
  }
  return session;
}

export async function getAccount(session: AccountSession): Promise<Account> {
  const response = await request('/account', 'GET', undefined, session.cookies);
  return response.json();
}

function accountContact(account: Account) {
  const value = account.prefs?.profileContact;
  return typeof value === 'string' ? value : '';
}

export async function refreshAccountProfile(session: AccountSession): Promise<AccountSession> {
  const account = await getAccount(session);
  const updated = { ...session, name: account.name, email: account.email, contact: accountContact(account) };
  await SecureStore.setItemAsync(sessionKey, JSON.stringify(updated));
  return updated;
}

export async function saveAccountProfile(session: AccountSession, name: string, contact: string): Promise<AccountSession> {
  const displayName = name.trim();
  const phone = contact.trim().replace(/[ ()-]/g, '');
  if (displayName.length > 128 || (phone && !/^\+?\d{7,15}$/.test(phone))) throw new Error('Invalid profile');
  let account = await getAccount(session);
  if (displayName && displayName !== account.name) {
    const response = await request('/account/name', 'PATCH', { name: displayName }, session.cookies);
    account = await response.json();
  }
  if (phone !== accountContact(account)) {
    const prefs = { ...account.prefs };
    if (phone) prefs.profileContact = phone;
    else delete prefs.profileContact;
    await request('/account/prefs', 'PATCH', { prefs }, session.cookies);
  }
  const updated = { ...session, name: account.name, email: account.email, contact: phone };
  await SecureStore.setItemAsync(sessionKey, JSON.stringify(updated));
  return updated;
}

export async function deleteAccount(session: AccountSession) {
  const response = await request(`/functions/${deletionFunctionId}/executions`, 'POST', { async: false, method: 'POST' }, session.cookies, 24_000);
  const execution: { responseStatusCode?: number; status?: string } = await response.json();
  if (execution.status !== 'completed' || execution.responseStatusCode !== 204) {
    throw new AccountRequestError(execution.responseStatusCode ?? 503);
  }
  await SecureStore.deleteItemAsync(sessionKey);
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
    await request('/account/sessions/current', 'DELETE', undefined, session.cookies);
  } catch (error) {
    if (!(error instanceof AccountRequestError) || error.status !== 401) throw error;
  }
  await SecureStore.deleteItemAsync(sessionKey);
}
