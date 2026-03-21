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

const imageReplaceEndpoint =
  (process.env.REACT_APP_IMAGE_REPLACE_ENDPOINT as string) || '/api/images/replace';
const imageUploadEndpoint =
  (process.env.REACT_APP_IMAGE_UPLOAD_ENDPOINT as string) || '/api/images/upload';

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

type ReplaceServerImageTarget = {
  oldUrl: string;
  oldPath: string;
  targetPath: string;
  targetUrl: string;
  targetDir: string;
  targetFileName: string;
};

type UploadServerImageTarget = {
  targetPath: string;
  targetUrl: string;
  targetDir: string;
  targetFileName: string;
};

type UploadPathMode = 'absolute' | 'relative';
type UploadFileField = 'image' | 'file';

function buildReplaceTarget(oldImageUrl: string): ReplaceServerImageTarget {
  if (!oldImageUrl || oldImageUrl.trim() === '') {
    throw new Error('У блюда не задан текущий URL изображения');
  }

  const apiOrigin = baseURL ? new URL(baseURL).origin : '';
  const parsed = new URL(
    oldImageUrl,
    apiOrigin || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost'),
  );

  if (apiOrigin && parsed.origin !== apiOrigin) {
    throw new Error('Заменять можно только изображения на REACT_APP_API_BASE');
  }

  const oldPath = parsed.pathname;
  const lastSlash = oldPath.lastIndexOf('/');
  const targetDir = lastSlash >= 0 ? oldPath.slice(0, lastSlash + 1) : '/';
  const oldFileName = lastSlash >= 0 ? oldPath.slice(lastSlash + 1) : oldPath;
  const baseName = oldFileName.replace(/\.[^.]+$/, '') || 'image';
  const targetFileName = `${baseName}.webp`;
  const targetPath = `${targetDir}${targetFileName}`.replace(/\/{2,}/g, '/');
  const targetUrl = `${parsed.origin}${targetPath}`;

  return {
    oldUrl: parsed.toString(),
    oldPath,
    targetPath,
    targetUrl,
    targetDir,
    targetFileName,
  };
}

function pickImageUrlFromResponse(payload: any): string | null {
  const variants: unknown[] = [
    payload?.url,
    payload?.image,
    payload?.imageUrl,
    payload?.data?.url,
    payload?.data?.image,
    payload?.data?.imageUrl,
  ];

  for (const value of variants) {
    if (typeof value === 'string' && value.trim() !== '') return value;
  }
  return null;
}

function getErrorText(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const fromBody =
      (typeof error.response?.data?.error === 'string' && error.response?.data?.error) ||
      (typeof error.response?.data?.message === 'string' && error.response?.data?.message);
    if (fromBody) return fromBody;
    if (error.response?.status) return `HTTP ${error.response.status}`;
    if (error.message) return error.message;
  }
  if (error instanceof Error) return error.message;
  return 'unknown';
}

function sanitizeFileStem(value: string): string {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9\-_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function getApiOrigin(): string {
  if (baseURL) {
    try {
      return new URL(baseURL).origin;
    } catch {}
  }
  if (typeof window !== 'undefined') return window.location.origin;
  return '';
}

function ensureApiHostedImageUrl(url: string | null, fallbackUrl: string): string {
  if (!url || url.trim() === '') return fallbackUrl;

  const apiOrigin = getApiOrigin();
  const baseForRelative = apiOrigin || fallbackUrl;
  const parsed = new URL(url, baseForRelative);

  if (apiOrigin && parsed.origin !== apiOrigin) {
    throw new Error(`Сервер вернул URL на другом хосте: ${parsed.origin}. Ожидался ${apiOrigin}`);
  }

  return parsed.toString();
}

function toRelativePath(value: string): string {
  return String(value || '').replace(/^\/+/, '');
}

function getPathByMode(value: string, mode: UploadPathMode): string {
  if (mode === 'relative') return toRelativePath(value);
  return value;
}

function buildUploadTarget(params: {
  oldImageUrl?: string;
  categoryHintUrl?: string;
  fileStem?: string;
}): UploadServerImageTarget {
  if (params.oldImageUrl && params.oldImageUrl.trim()) {
    const fromOld = buildReplaceTarget(params.oldImageUrl);
    return {
      targetPath: fromOld.targetPath,
      targetUrl: fromOld.targetUrl,
      targetDir: fromOld.targetDir,
      targetFileName: fromOld.targetFileName,
    };
  }

  const apiOrigin = getApiOrigin();
  const hintUrl = params.categoryHintUrl?.trim();
  let targetDir = '/images/menu/gastro/';
  let origin = apiOrigin;

  if (hintUrl) {
    try {
      const parsed = new URL(hintUrl, apiOrigin || 'http://localhost');
      if (!apiOrigin || parsed.origin === apiOrigin) {
        origin = parsed.origin;
        const lastSlash = parsed.pathname.lastIndexOf('/');
        targetDir = lastSlash >= 0 ? parsed.pathname.slice(0, lastSlash + 1) : '/';
      }
    } catch {}
  }

  const stem = sanitizeFileStem(params.fileStem || '') || `image-${Date.now()}`;
  const targetFileName = `${stem}.webp`;
  const targetPath = `${targetDir}${targetFileName}`.replace(/\/{2,}/g, '/');
  const targetUrl = `${origin}${targetPath}`;

  return {
    targetPath,
    targetUrl,
    targetDir,
    targetFileName,
  };
}

export async function replaceServerImage(params: { oldImageUrl: string; webpFile: File | Blob }) {
  const target = buildReplaceTarget(params.oldImageUrl);

  const endpointErrors: string[] = [];

  for (const pathMode of ['absolute', 'relative'] as UploadPathMode[]) {
    for (const fileField of ['image', 'file'] as UploadFileField[]) {
      const formData = new FormData();
      const oldPath = getPathByMode(target.oldPath, pathMode);
      const targetPath = getPathByMode(target.targetPath, pathMode);
      const targetDir = getPathByMode(target.targetDir, pathMode);

      formData.append(fileField, params.webpFile, target.targetFileName);
      formData.append('oldUrl', target.oldUrl);
      formData.append('oldPath', oldPath);
      formData.append('targetPath', targetPath);
      formData.append('targetDir', targetDir);
      formData.append('targetFileName', target.targetFileName);
      formData.append('fileName', target.targetFileName);

      try {
        const { data } = await api.post(imageReplaceEndpoint, formData);
        const uploadedUrl = pickImageUrlFromResponse(data);
        return ensureApiHostedImageUrl(uploadedUrl, target.targetUrl);
      } catch (err) {
        endpointErrors.push(`POST ${imageReplaceEndpoint} (${pathMode},${fileField}): ${getErrorText(err)}`);
      }
    }
  }

  let directPutError: unknown = null;
  try {
    await api.put(target.targetPath, params.webpFile, {
      headers: { 'Content-Type': 'image/webp' },
    });
    return target.targetUrl;
  } catch (err) {
    directPutError = err;
  }

  const putErr = getErrorText(directPutError);
  throw new Error(`Не удалось заменить изображение. ${endpointErrors.join(' | ')} | PUT ${target.targetPath}: ${putErr}`);
}

export async function uploadMenuImage(params: {
  webpFile: File | Blob;
  oldImageUrl?: string;
  categoryHintUrl?: string;
  fileStem?: string;
}) {
  const errors: string[] = [];
  const target = buildUploadTarget({
    oldImageUrl: params.oldImageUrl,
    categoryHintUrl: params.categoryHintUrl,
    fileStem: params.fileStem,
  });

  if (params.oldImageUrl && params.oldImageUrl.trim()) {
    try {
      return await replaceServerImage({ oldImageUrl: params.oldImageUrl, webpFile: params.webpFile });
    } catch (err) {
      errors.push(`replace: ${getErrorText(err)}`);
    }
  }

  const endpoints = Array.from(
    new Set(
      [imageUploadEndpoint, imageReplaceEndpoint, '/api/upload-image', '/api/upload/menu-image', '/api/upload/review-image', '/api/upload'].filter(
        (v): v is string => typeof v === 'string' && v.trim().length > 0,
      ),
    ),
  );

  for (const endpoint of endpoints) {
    for (const pathMode of ['absolute', 'relative'] as UploadPathMode[]) {
      for (const fileField of ['image', 'file'] as UploadFileField[]) {
        try {
          const formData = new FormData();
          formData.append(fileField, params.webpFile, target.targetFileName);
          formData.append('targetPath', getPathByMode(target.targetPath, pathMode));
          formData.append('targetDir', getPathByMode(target.targetDir, pathMode));
          formData.append('targetFileName', target.targetFileName);
          formData.append('fileName', target.targetFileName);
          if (params.oldImageUrl && params.oldImageUrl.trim()) {
            const replaceTarget = buildReplaceTarget(params.oldImageUrl);
            formData.append('oldUrl', replaceTarget.oldUrl);
            formData.append('oldPath', getPathByMode(replaceTarget.oldPath, pathMode));
          }

          const { data } = await api.post(endpoint, formData);
          const uploadedUrl = pickImageUrlFromResponse(data);
          return ensureApiHostedImageUrl(uploadedUrl, target.targetUrl);
        } catch (err) {
          errors.push(`post ${endpoint} (${pathMode},${fileField}): ${getErrorText(err)}`);
        }
      }
    }
  }

  try {
    await api.put(target.targetPath, params.webpFile, {
      headers: { 'Content-Type': 'image/webp' },
    });
    return target.targetUrl;
  } catch (err) {
    errors.push(`put ${target.targetPath}: ${getErrorText(err)}`);
  }

  throw new Error(`Не удалось загрузить изображение на REACT_APP_API_BASE: ${errors.join(' | ')}`);
}

export async function uploadAdminImage(params: {
  scope: AdminImageScope;
  webpFile: File | Blob;
  oldImageUrl?: string;
  fileStem?: string;
}) {
  const formData = new FormData();
  const safeStem = sanitizeFileStem(params.fileStem || '') || `image-${Date.now()}`;
  const fileName = `${safeStem}.webp`;

  formData.append('image', params.webpFile, fileName);
  formData.append('scope', params.scope);
  formData.append('fileName', fileName);

  if (params.oldImageUrl && params.oldImageUrl.trim()) {
    try {
      const parsed = new URL(
        params.oldImageUrl,
        getApiOrigin() || (typeof window !== 'undefined' ? window.location.origin : 'http://localhost'),
      );
      formData.append('oldPath', parsed.pathname);
    } catch {}
  }

  const { data } = await api.post('/api/upload/admin-image', formData);
  const uploadedUrl = pickImageUrlFromResponse(data);
  if (!uploadedUrl) throw new Error('Сервер не вернул URL изображения');

  return ensureApiHostedImageUrl(uploadedUrl, uploadedUrl);
}
