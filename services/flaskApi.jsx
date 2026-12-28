//flaskApi.jsx

import axios from 'axios';
import {routeOptions,routeResponse,supportId} from './reliability';
import AsyncStorage from './sessionStorage';
import { API_BASE_URL, IS_MAIN_DEMO, IS_LOCAL } from './apiConfig';
import { demoRequest, signInDemo } from './mainDemo';

// Tạo instance axios
const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: IS_MAIN_DEMO || IS_LOCAL ? 8000 : 120000, // 120s cho ngrok tunnel (map/routing cần nhiều thời gian)
  headers: {
    'Content-Type': 'application/json',
    'ngrok-skip-browser-warning': 'true',
  },
});

// In demo mode only allow authenticated sample operations.
apiClient.interceptors.request.use(async (config) => {
  if (IS_MAIN_DEMO) demoRequest(config);
  if (IS_LOCAL) {
    if (config.baseURL !== API_BASE_URL || !/^\/[a-z0-9_-]/i.test(config.url))
      throw new Error('Địa chỉ API local không hợp lệ.');
    if (['/login','/register','/forgot-password'].includes(config.url)) {
      const health = await axios.get(API_BASE_URL.slice(0,-4)+'/health/ready',{timeout:5500});
      if (health.data?.mode !== 'local' || health.data?.status !== 'ready') {
        throw new Error('Chưa kết nối đúng FoodApp 3.6 trên laptop.');
      }
    }
  }
  const token = await AsyncStorage.getItem('authToken');
  if (token && (!IS_LOCAL || token.startsWith('local-'))) config.headers.Authorization = 'Bearer ' + token;
  return config;
});

apiClient.interceptors.response.use(
  response => response,
  error => {
    if (!error.response && error.isAxiosError) {
      error.message = 'Không thể kết nối. Hãy kiểm tra máy chủ, địa chỉ API và Wi-Fi.';
    } else if (error.response?.status >= 500) {
      error.message = 'Máy chủ tạm thời không sẵn sàng.';
    } else if (error.response?.data?.error) {
      error.message = error.response.data.error;
    }
    return Promise.reject(error);
  }
);

const getUserId = async () => {
  try {
    const jsonValue = await AsyncStorage.getItem('user_data');
    const user = jsonValue != null ? JSON.parse(jsonValue) : null;
    return user?.uid || null;
  } catch (e) { return null; }
};

// ============ AUTHENTICATION ENDPOINTS ============
export const authAPI = {
  register: async (email, password, name) => {
    try {
      const response = await apiClient.post('/register', {
        email,
        password,
        name,
      });

      // Lưu token - backend có thể trả token, idToken, hoặc không trả
      const token = response.data?.token || response.data?.idToken;
      if (token) {
        await AsyncStorage.setItem('authToken', token);
      }

      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  login: async (email, password) => {
    try {
      const response = IS_MAIN_DEMO ? await signInDemo(apiClient, email, password) : await apiClient.post('/login', {
        email,
        password,
      });

      // Lưu token - backend có thể trả token, idToken, hoặc không trả
      const token = response.data?.idToken || response.data?.token;
      if (token) {
        await AsyncStorage.setItem('authToken', token);
      }

      // LƯU THÔNG TIN USER (QUAN TRỌNG ĐỂ PROFILE HIỂN THỊ)
      if (response.data?.user) {
        await AsyncStorage.setItem('user_data', JSON.stringify(response.data.user));
      }

      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  logout: async () => {
    if (IS_LOCAL) await apiClient.post('/logout', {}, {timeout:2500}).catch(() => {});
    if (IS_MAIN_DEMO) {
      // Always release local state, even when the server has stopped.
      await apiClient.post('/demo/logout', {}, {timeout:2000}).catch(() => {});
    }
    // Backend không có /auth/logout endpoint - chỉ xóa local storage
    await AsyncStorage.removeItem('authToken');
    await AsyncStorage.removeItem('user_data');
  },

  verifyEmail: async (email, code, purpose='register') => {
    try {
      const response = await apiClient.post('/verify', {
        ...(IS_LOCAL ? {purpose} : {}),
        email,
        code,
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  googleLogin: async (idToken) => {
    try {
      const response = await apiClient.post('/google-login', {
        idToken,
      });

      const token = response.data?.user?.uid;
      if (token) {
        await AsyncStorage.setItem('authToken', token);
      }

      if (response.data?.user) {
        await AsyncStorage.setItem('user_data', JSON.stringify(response.data.user));
      }

      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  forgotPassword: async (email) => {
        try {
            const response = await apiClient.post('/forgot-password', { email });
            return response.data;
        } catch (error) {
            throw error.response?.data || { error: error.message };
        }
    },
    confirmResetPassword: async (email, code, newPassword) => {
        try {
            const response = await apiClient.post('/change-password', {
                email,
                code,
                new_password: newPassword
            });
            return response.data;
        } catch (error) {
            throw error.response?.data || { error: error.message };
        }
    },
};

// ============ USER PROFILE ENDPOINTS ============
export const userAPI = {
  // 1. Lấy thông tin User
  getProfile: async (userId) => {
    if (IS_LOCAL) {
      const {data} = await apiClient.get('/profile');
      await AsyncStorage.setItem('user_data', JSON.stringify(data.user));
      return data.user;
    }
    // Backend mình dùng route /favorite/view để lấy info user kèm danh sách yêu thích
    // Hoặc nếu bạn đã login, ta có thể lấy từ AsyncStorage.
    // Để chắc ăn, ta dùng dữ liệu lưu trong AsyncStorage khi Login thành công.
    const jsonValue = await AsyncStorage.getItem('user_data');
    return jsonValue != null ? JSON.parse(jsonValue) : null;
  },

  // 2. Cập nhật Tên và Avatar
  updateProfile: async (name, avatar_url) => {
    const uid = await getUserId();
    if (!uid) throw new Error("Không tìm thấy User ID");

    try {
      const response = await apiClient.post('/user/update-profile', {
        uid,
        name,
        avatar_url // Gửi chuỗi base64 hoặc link ảnh
      });

      // Cập nhật lại AsyncStorage để app hiển thị đúng ngay lập tức
      const currentUser = await userAPI.getProfile();
      const newUser = { ...currentUser, ...response.data.user };
      await AsyncStorage.setItem('user_data', JSON.stringify(newUser));

      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // 3. Đổi mật khẩu (Cần mật khẩu cũ)
  changePassword: async (oldPassword, newPassword) => {
    const uid = await getUserId();
    if (!uid) throw new Error("Không tìm thấy User ID");

    try {
      const response = await apiClient.post('/user/update-password', {
        uid,
        old_password: oldPassword,
        new_password: newPassword
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // 4. Đổi Email (Cần mật khẩu xác nhận)
  changeEmail: async (password, newEmail) => {
    const uid = await getUserId();
    if (!uid) throw new Error("Không tìm thấy User ID");

    try {
      const response = await apiClient.post('/user/update-email', {
        uid,
        password: password,
        new_email: newEmail
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },
};

// ============ RESTAURANT ENDPOINTS ============
export const restaurantAPI = {
  // GET /api/restaurants - Lấy tất cả nhà hàng
  getAll: async () => {
    try {
      const response = await apiClient.get('/restaurants');
      return response.data.restaurants || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // POST /api/search - Tìm kiếm nâng cao với filters (⭐️ SỬA: Thêm method này)
  search: async (filters) => {
    try {
      const response = await apiClient.post('/search', filters, {timeout:5000});
      return response.data.places || [];
    } catch (error) {
      throw {error:error.message,status:error.response?.status,requestId:supportId(error.response)};
    }
  },


  // GET /api/restaurants/<id> - Lấy chi tiết nhà hàng (bao gồm menu)
  getById: async (id) => {
    try {
      const response = await apiClient.get(`/restaurants/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // POST /api/search - Tìm kiếm nâng cao với filters
  searchAdvanced: async (filters) => {
    try {
      const response = await apiClient.post('/search', filters, {timeout:5000});
      return response.data.places || [];
    } catch (error) {
      throw {error:error.message,status:error.response?.status,requestId:supportId(error.response)};
    }
  },

  // POST /api/restaurants/details-by-ids - Lấy nhiều nhà hàng theo IDs
  getDetailsByIds: async (ids) => {
    try {
      const response = await apiClient.post('/restaurants/details-by-ids', { ids });
      return response.data.restaurants || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/restaurants/nearby - Tìm nhà hàng gần
  getNearby: async (latitude, longitude, radius = 5000) => {
    try {
      const response = await apiClient.get('/restaurants/nearby', {
        params: { latitude, longitude, radius },
      });
      return response.data.restaurants || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/restaurants/category/<id> - Lấy theo category
  getByCategory: async (categoryId) => {
    try {
      const response = await apiClient.get(`/restaurants/category/${categoryId}`);
      return response.data.restaurants || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // POST /api/direction - Lấy hướng dẫn
  getDirections: async (origin, destination, mode = 'driving') => {
    try {
      const response = await apiClient.post('/direction', {
        origin,
        destination,
        mode,
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // Alias cho tiện dụng - dùng cho home screen
  getAllRestaurants: async (query = '') => {
    if (query) {
      return await restaurantAPI.searchSimple(query);
    }
    return await restaurantAPI.getAll();
  },
};

// ============ FOOD/DISH ENDPOINTS ============
export const foodAPI = {
  // GET /api/foods?limit=<limit>
  getAll: async (limit = 50) => {
    try {
      const response = await apiClient.get('/foods', {
        params: { limit },
      });
      return response.data || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/foods/<id>
  getById: async (id) => {
    try {
      const response = await apiClient.get(`/foods/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/foods/search?q=<query>
  search: async (query) => {
    try {
      const response = await apiClient.get('/foods/search', {
        params: { q: query },
      });
      return response.data || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/foods/category/<id>
  getByCategory: async (categoryId) => {
    try {
      const response = await apiClient.get(`/foods/category/${categoryId}`);
      return response.data || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/foods/restaurant/<id>
  getByRestaurant: async (restaurantId) => {
    try {
      const response = await apiClient.get(`/foods/restaurant/${restaurantId}`);
      return response.data || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },
};

// ============ FAVORITES ENDPOINTS ============
export const favoriteAPI = {
  // POST /api/favorite/toggle-restaurant (Authentication required)
  toggleRestaurantFavorite: async (restaurant_id, favorite) => {
    try {
      const response = await apiClient.post('/favorite/toggle-restaurant', {
        restaurant_id: String(restaurant_id),
        ...(IS_LOCAL ? {favorite} : {}),
      });
      if (IS_MAIN_DEMO) response.data.favorites = response.data.favorites.map(String);
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/favorite/view (Authentication required)
  getAll: async () => {
    try {
      const response = await apiClient.get('/favorite/view');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },
};

// ============ REVIEWS/RATINGS ENDPOINTS ============
export const reviewAPI = {
  // POST /api/reviews (Authentication required)
  create: async (target_id, rating, comment, type = 'restaurant') => {
    try {
      const response = await apiClient.post('/reviews', {
        target_id: String(target_id),
        rating: Number(rating),
        comment,
        type,
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/reviews/restaurant/<id>
  getByRestaurant: async (restaurantId) => {
    try {
      const response = await apiClient.get(`/reviews/restaurant/${restaurantId}`);
      // DÒNG NÀY ĐÃ ĐƯỢC CHỈNH SỬA: Trả về toàn bộ data để lấy current_rating
      return response.data; 
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/rating/<id>
  getRating: async (restaurantId) => {
    try {
      const response = await apiClient.get(`/rating/${restaurantId}`);
      return response.data.rating || 0;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },
  
  // DELETE /api/reviews/<review_id>
  delete: async (reviewId) => {
    try {
      const response = await apiClient.delete(`/reviews/${reviewId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  }
};

// ============ CATEGORIES ENDPOINTS ============
export const categoryAPI = {
  // GET /api/categories
  getAll: async () => {
    try {
      const response = await apiClient.get('/categories');
      return response.data.categories || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/categories/<id>
  getById: async (id) => {
    try {
      const response = await apiClient.get(`/categories/${id}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },
};

// ============ MAP & ROUTING ENDPOINTS ============
export const mapAPI = {
  // POST /api/map/filter
  filterMarkers: async (filters) => {
    try {
      const response = await apiClient.post('/map/filter', filters);
      return response.data.places || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // POST /api/get-route
  getRoute: async (start_lat, start_lon, end_lat, end_lon) => {
    try {
      const response = await apiClient.post('/get-route', {
        start_lat,
        start_lon,
        end_lat,
        end_lon,
      });
      return response.data.coordinates || [];
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },
};

// ============ CHATBOT ENDPOINTS ============
export const chatbotAPI = {
  sendMessage: async (message, conversationId = null, signal, context = null, external = false) => {
    const response = await apiClient.post('/chat', {
      message, conversation_id: conversationId,
      ...(IS_LOCAL ? {context, external: external === true} : {}),
    }, {timeout:8000, signal});
    return response.data;
  },

  // Kiểm tra trạng thái chatbot
  checkStatus: async () => {
    try {
      const response = await apiClient.get('/chat/status');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // Lấy lịch sử chat của user
  getChatHistory: async (conversationId) => {
    try {
      const response = await apiClient.get(`/chat/history/${conversationId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  clearChatHistory: async () => {
    try {
      const response = await apiClient.delete('/chat/history');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  getSuggestions: async () => {
    try {
      const response = await apiClient.get('/chat/suggestions');
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  searchByQuery: async (query) => {
    try {
      const response = await apiClient.post('/chat/search', {
        query,
      });
      return response.data;
    } catch (error) {
      throw error.response?.data || { error: error.message };
    }
  },

  // GET /api/chatbot/favorites-for-route - Lấy danh sách yêu thích cho route planner
  getFavoritesForRoute: async () =>
    (await apiClient.get('/chatbot/favorites-for-route', {timeout:5000})).data,

  createRoute: async (restaurantIds, userLocation = null, options = {}) => {
    const plan = routeResponse(await apiClient.post('/chatbot/create-route', {
      restaurant_ids: restaurantIds, user_location: userLocation,
      ...(IS_LOCAL ? {external: options.external === true, preserve_order: options.preserveOrder === true,
        ...(options.external === true && options.matrix === true ? {matrix:true} : {})} : {}),
    }, routeOptions));
    return IS_LOCAL ? {...plan, originalOrigin: userLocation} : plan;
  },
};

export default apiClient;