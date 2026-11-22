import axios from 'axios';
import { normalizeMenuLegacy, denormalizeToLegacy } from './menuNormalize';
import type { NormalizedMenu } from './types';
import { getStoredAdminPin } from './adminAuth';

// ⚠️ Не хардкодим URL. Ожидаем REACT_APP_API_BASE из .env (или прокинутый глобально).
const envBase =
  (process.env.REACT_APP_API_BASE as string) ||
  (typeof window !== 'undefined' ? (window as any).__REACT_APP_API_BASE__ : '');
if (!envBase) {
  // Явно предупреждаем, чтобы не было тихих сетевых ошибок
  // (запросы уйдут на текущий origin, если не настроен proxy — будут 404)
  console.warn(
    '[api] REACT_APP_API_BASE is not set. Set it in .env e.g. REACT_APP_API_BASE=https://<your-api-host>',
  );
}

const baseURL = envBase?.replace(/\/$/, ''); // без завершающего '/'
export const api = axios.create({ baseURL: baseURL || undefined });
const adminPinHeader = 'X-Admin-Pin';

const menuImageUploadEndpoint = process.env.REACT_APP_IMAGE_UPLOAD_ENDPOINT || '/api/upload/menu-image';

api.interceptors.request.use((config) => {
  config.headers = config.headers ?? {};
  const storedPin = getStoredAdminPin();
  const hasExplicitPin = Boolean((config.headers as any)[adminPinHeader]);
  if (storedPin && !hasExplicitPin) {
    (config.headers as any)[adminPinHeader] = storedPin;
  }
  return config;
});

function normalizeJsonFileName(path: string): string {
  const trimmed = String(path || '').trim().replace(/^\/+/, '');
  if (!trimmed) throw new Error('Path is required');
  return trimmed.endsWith('.json') ? trimmed : `${trimmed}.json`;
}

// Универсальный GET через защищённый admin API.
async function getJson(path: string) {
  const fileName = normalizeJsonFileName(path);
  const { data } = await api.get(`/api/data/${fileName}`);
  return data;
}

// ---- Меню ----
export async function getMenu(): Promise<NormalizedMenu> {
  const raw = await getJson('/menu');
  return normalizeMenuLegacy(raw);
}

export async function saveMenu(data: NormalizedMenu) {
  const legacy = denormalizeToLegacy(data);
  return putFile('menu.json', legacy);
}

// ---- Отзывы ----
export async function getReviews(): Promise<any[]> {
  const data = await getJson('/reviews');
  return Array.isArray(data) ? data : [];
}

export async function deleteReview(id: string | number) {
  const list = await getReviews();
  const next = Array.isArray(list) ? list.filter((r: any) => String(r.id) !== String(id)) : [];
  return putFile('reviews.json', next);
}

// ---- Универсальные файлы ----
export async function getFile(path: string): Promise<any> {
  return getJson(path);
}

export async function getSeasonalCatalog(name: 'easter' | 'new-year') {
  try {
    return await getJson(name);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return {};
    throw error;
  }
}

export async function putFile(fileName: string, body: any) {
  // Пишем через PUT на /api/data/<fileName>
  const url = `/api/data/${fileName}`;
  const { data } = await api.put(url, body);
  return data;
}

export async function appendToArrayFile(fileName: string, entry: any) {
  const url = `/api/data/${fileName}`;
  const { data } = await api.post(url, entry);
  return data;
}

export async function verifyAdminAccess(pin: string) {
  const value = String(pin || '').trim();
  if (!value) throw new Error('Введите PIN-код');

  await api.get('/api/admin/access', {
    headers: {
      [adminPinHeader]: value,
    },
  });
}

export type AdminImageScope =
  | 'cakes'
  | 'easter'
  | 'new-year'
  | 'service-packages'
  | 'info'
  | 'reviews';

function uploadedImageUrl(payload: { url?: unknown }): string {
  const origin = baseURL ? new URL(baseURL, window.location.origin).origin : window.location.origin;
  if (typeof payload?.url !== 'string' || !payload.url.trim()) {
    throw new Error('Сервер не вернул URL изображения');
  }
  const url = new URL(payload.url, origin);
  if (url.origin !== origin || !url.pathname.startsWith('/images/')) {
    throw new Error('Сервер вернул некорректный URL изображения');
  }
  return url.href;
}

function newImageFileName(stem = 'image'): string {
  const prefix = stem.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  // Новое имя сохраняет опубликованное фото до записи каталога и обходит кеш изображений.
  return `${prefix || 'image'}-${crypto.randomUUID()}.webp`;
}

export async function uploadMenuImage(params: { webpFile: File | Blob; fileStem?: string }) {
  const { webpFile, fileStem } = params;
  const fileName = newImageFileName(fileStem);
  const formData = new FormData();
  formData.append('image', webpFile, fileName);
  formData.append('targetPath', `/images/menu/gastro/${fileName}`);
  const { data } = await api.post(menuImageUploadEndpoint, formData);
  return uploadedImageUrl(data);
}

export async function uploadAdminImage(params: {
  scope: AdminImageScope;
  webpFile: File | Blob;
  fileStem?: string;
}) {
  const { scope, webpFile, fileStem } = params;
  const fileName = newImageFileName(fileStem);
  const formData = new FormData();
  formData.append('image', webpFile, fileName);
  formData.append('scope', scope);
  formData.append('fileName', fileName);
  const { data } = await api.post('/api/upload/admin-image', formData);
  return uploadedImageUrl(data);
}
