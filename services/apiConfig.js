export function normalizeApiUrl(value) {
  const url = (value || '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\/[^/?#@\s]+(?:\/api)?$/i.test(url)) {
    throw new Error('Cần đặt EXPO_PUBLIC_API_BASE_URL theo mẫu http://<IP>:5000/api');
  }
  return url.endsWith('/api') ? url : url + '/api';
}

export const IS_MAIN_DEMO = process.env.EXPO_PUBLIC_FOODAPP_MODE === 'demo';
export const IS_LOCAL = process.env.EXPO_PUBLIC_FOODAPP_MODE === 'local';
export const API_BASE_URL = IS_LOCAL ? 'http://127.0.0.1:15536/api' : IS_MAIN_DEMO ? 'http://127.0.0.1:15535/api' : normalizeApiUrl(
  process.env.EXPO_PUBLIC_API_BASE_URL || (__DEV__ ? 'http://127.0.0.1:5000/api' : '')
);
