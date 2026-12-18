import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import { auth, storage } from './firebase';
import type { EconomyMeState, EconomyPublicProfileState, ReceivedGiftRecord } from '../types/nova';

async function getBearerHeaders(): Promise<HeadersInit> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Пользователь не авторизован.');
  }
  const token = await currentUser.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

async function apiRequest<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = await getBearerHeaders();
  const res = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...(options.headers || {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error || `Ошибка сервера (${res.status})`);
  }
  return data;
}

export function fetchMyEconomy(): Promise<EconomyMeState> {
  return apiRequest<EconomyMeState>('/api/economy/me');
}

export function fetchUserEconomyProfile(uid: string): Promise<EconomyPublicProfileState> {
  return apiRequest<EconomyPublicProfileState>(`/api/economy/profile/${encodeURIComponent(uid)}`);
}

export function sendActivityHeartbeat(payload: {
  sessionId: string;
  isVisible: boolean;
  hasRecentInteraction: boolean;
}): Promise<{
  creditedSeconds: number;
  crystalsAwarded: number;
  crystals: number;
  totalActiveSeconds: number;
  secondsIntoMilestone: number;
}> {
  return apiRequest('/api/activity/heartbeat', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function buyProfileBackground(backgroundId: string): Promise<{
  crystals: number;
  ownedBackgrounds: string[];
  equippedBackground: string;
}> {
  return apiRequest('/api/economy/buy-background', {
    method: 'POST',
    body: JSON.stringify({ backgroundId }),
  });
}

export function equipProfileBackground(backgroundId: string): Promise<{
  equippedBackground: string;
}> {
  return apiRequest('/api/economy/equip-background', {
    method: 'POST',
    body: JSON.stringify({ backgroundId }),
  });
}

export function buyTextSkin(skinId: string): Promise<{
  crystals: number;
  ownedTextSkins: string[];
  equippedTextSkin: string;
}> {
  return apiRequest('/api/economy/buy-text-skin', {
    method: 'POST',
    body: JSON.stringify({ skinId }),
  });
}

export function equipTextSkin(skinId: string): Promise<{
  equippedTextSkin: string;
}> {
  return apiRequest('/api/economy/equip-text-skin', {
    method: 'POST',
    body: JSON.stringify({ skinId }),
  });
}

export function sendGiftApi(payload: {
  recipientUid: string;
  giftId: string;
  senderName: string;
  message: string;
}): Promise<{
  crystals: number;
  sentGiftsCount: number;
  giftRecord: ReceivedGiftRecord;
}> {
  return apiRequest('/api/economy/send-gift', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

function readFileAsBase64(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Не удалось прочитать файл.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadMediaFile(
  file: Blob,
  fileName: string,
  folder: string,
  onProgress?: (pct: number) => void
): Promise<{ url: string; fileName: string; fileSize: number; mimeType: string }> {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Требуется авторизация для загрузки файлов.');
  }
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || 'file';
  const mimeType = file.type || 'application/octet-stream';

  // Primary path: Firebase Storage
  try {
    const storagePath = `nova/${folder}/${uid}/${Date.now()}_${safeName}`;
    const storageRef = ref(storage, storagePath);
    const task = uploadBytesResumable(storageRef, file, { contentType: mimeType });

    const downloadUrl = await new Promise<string>((resolve, reject) => {
      const timeout = window.setTimeout(() => {
        task.cancel();
        reject(new Error('Storage upload timeout'));
      }, 15000);

      task.on(
        'state_changed',
        (snap) => {
          if (snap.totalBytes > 0 && onProgress) {
            onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100));
          }
        },
        (err) => {
          window.clearTimeout(timeout);
          reject(err);
        },
        async () => {
          window.clearTimeout(timeout);
          try {
            const url = await getDownloadURL(task.snapshot.ref);
            resolve(url);
          } catch (err) {
            reject(err);
          }
        }
      );
    });

    return {
      url: downloadUrl,
      fileName: fileName.slice(0, 255),
      fileSize: file.size,
      mimeType: mimeType.slice(0, 128),
    };
  } catch {
    // Fallback: authenticated server media endpoint if Firebase Storage rules aren't configured
    if (file.size > 12 * 1024 * 1024) {
      throw new Error('Размер файла превышает допустимый предел (12 МБ).');
    }
    if (onProgress) onProgress(45);
    const dataBase64 = await readFileAsBase64(file);
    const result = await apiRequest<{
      url: string;
      fileName: string;
      fileSize: number;
      mimeType: string;
    }>('/api/media/upload', {
      method: 'POST',
      body: JSON.stringify({
        dataBase64,
        mimeType,
        fileName: safeName,
      }),
    });
    if (onProgress) onProgress(100);
    return result;
  }
}
