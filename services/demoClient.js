import axios from 'axios';
import {routeOptions,routeResponse} from './reliability.js';
import { API_BASE_URL } from './apiConfig.js';

// Never use the live Axios interceptor or persisted credentials for demo requests.
export function createDemoClient() {
  const client = axios.create({ baseURL: API_BASE_URL, timeout: 6000 });
  let token = null;
  client.interceptors.request.use((config) => {
    if (token) config.headers.Authorization = 'Bearer ' + token;
    return config;
  });
  return {
    async login(account) {
      token = null;
      const { data } = await client.post('/demo/login', { account });
      if (!data.token?.startsWith('demo-') || data.user?.uid !== account) {
        throw new Error('Unexpected demo response');
      }
      token = data.token;
      return data.user;
    },
    logout() { token = null; },
    async search(query) {
      return (await client.post('/search', { query }, {timeout:5000})).data.places;
    },
    async getFavoritesForRoute() {
      return (await client.get('/chatbot/favorites-for-route')).data;
    },
    async createRoute(restaurantIds) {
      return routeResponse(await client.post('/chatbot/create-route', { restaurant_ids: restaurantIds }, routeOptions));
    },
    async suggest() {
      return (await client.post('/chat', { message: 'Gợi ý tuyến ăn uống mẫu' }, {timeout:8000})).data.bot_response;
    },
  };
}
