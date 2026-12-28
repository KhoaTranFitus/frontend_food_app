import { API_BASE_URL } from './apiConfig';

const allowed = {
  get: /^\/(profile|restaurants|chat\/status|chatbot\/favorites-for-route|(foods|reviews)\/restaurant\/[1-6])$/,
  post: /^\/(demo\/(login|logout)|restaurants\/details-by-ids|favorite\/toggle-restaurant|reviews|map\/(filter|address)|get-route|chat|chatbot\/create-route|search)$/,
  delete: /^\/reviews\/[0-9a-f]{32}$/,
};

export function demoRequest(config) {
  if (config.baseURL !== API_BASE_URL || !allowed[config.method]?.test(config.url)) {
    throw new Error('Tính năng này cần tài khoản thật.');
  }
  // Free-text chat stays in the UI. The fixture only needs a fixed prompt.
  if (config.url === '/chat') config.data = {message:'Gợi ý lộ trình mẫu'};
  if (config.url === '/chatbot/create-route') config.data.user_location = null;
  return config;
}

export async function signInDemo(client, email, password) {
  const alias = /^(an|binh)@demo\.test$/.exec(email.trim().toLowerCase())?.[1];
  const paired = API_BASE_URL.startsWith('https://');
  if (!alias || !(paired ? /^\d{8}$/.test(password) : password === 'demo')) {
    throw new Error('Dùng an@demo.test hoặc binh@demo.test và ' +
      (paired ? 'mã phiên 8 chữ số.' : 'mật khẩu demo.'));
  }
  const response = await client.post('/demo/login', {account:alias}, {
    headers: paired ? {'X-FoodApp-Code':password} : {},
  });
  const {token,user} = response.data;
  if (!token?.startsWith('demo-') || user?.uid !== alias || !Array.isArray(user.favorites)) {
    throw new Error('Phiên mẫu không hợp lệ.');
  }
  response.data.user = {...user, email:alias+'@demo.test', favorites:user.favorites.map(String)};
  return response;
}
