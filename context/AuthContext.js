import React, { createContext, useState, useContext, useEffect } from "react";
import { forgetLocation } from "../services/location";
import { createDemoClient } from "../services/demoClient";
import AsyncStorage from "../services/sessionStorage";
// ⭐️ BỔ SUNG: Import Auth API và User API ⭐️
import { IS_MAIN_DEMO, IS_LOCAL } from "../services/apiConfig";
import apiClient, { authAPI, userAPI } from "../services/flaskApi";

export const AuthContext = createContext({
  isLoggedIn: false,
  user: null, // ⭐️ BỔ SUNG: Biến user ⭐️
  login: async () => {},
  logout: async () => {},
  updateUser: () => {}, // ⭐️ BỔ SUNG: Hàm cập nhật user (dùng cho favorites) ⭐️
  isLoading: true, // ⭐️ BỔ SUNG: Trạng thái loading ⭐️
});

export const AuthProvider = ({ children }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  useEffect(() => () => forgetLocation(), [isLoggedIn]);
  const [user, setUser] = useState(null); // ⭐️ Khởi tạo user là null ⭐️
  const [isLoading, setIsLoading] = useState(true);

  // Hàm TẢI PROFILE: Được gọi khi app khởi động và sau khi đăng nhập
  const loadUserProfile = async () => {
    try {
      const userProfile = await userAPI.getProfile();
      setUser(userProfile); // Cập nhật state user
      setIsLoggedIn(true);
      await AsyncStorage.setItem("isLoggedIn", "true");
    } catch (error) {
      // Xóa token cũ và đặt lại state
      await AsyncStorage.removeItem("authToken");
      setIsLoggedIn(false);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    // ⭐️ LOGIC MỚI: Chỉ cần check authToken và tải profile ⭐️
    const checkAuthAndLoadProfile = async () => {
      const token = await AsyncStorage.getItem("authToken").catch(() => null);
      if (token) {
        // Nếu có token, cố gắng tải profile
        await loadUserProfile();
      } else {
        setIsLoggedIn(false);
        setIsLoading(false);
      }
    };
    checkAuthAndLoadProfile();
    if (!IS_LOCAL) return;
    const id = apiClient.interceptors.response.use(undefined, async error => {
      if (error.response?.status === 401 && error.config?.headers?.Authorization &&
          !['/login','/user/update-email','/user/update-password'].includes(error.config.url)) {
        const token = await AsyncStorage.getItem('authToken');
        if (token && error.config.headers.Authorization === 'Bearer ' + token) {
          await AsyncStorage.removeItem('authToken');
          await AsyncStorage.removeItem('user_data');
          setIsLoggedIn(false);
          setUser(null);
        }
      }
      return Promise.reject(error);
    });
    return () => apiClient.interceptors.response.eject(id);
  }, []);

  // Hàm login (Được gọi từ LoginScreen sau khi API login thành công)
  const login = async () => {
    // ⭐️ LOGIC MỚI: Chạy loadUserProfile để lấy thông tin user ⭐️
    setIsLoading(true);
    await loadUserProfile();
    // setIsLoading(false) đã nằm trong loadUserProfile
  };

  // Hàm logout
  const logout = async () => {
    forgetLocation();
    if (IS_MAIN_DEMO || IS_LOCAL) await authAPI.logout();
    await AsyncStorage.removeItem("authToken"); // Xóa token
    await AsyncStorage.removeItem("isLoggedIn");
    setIsLoggedIn(false);
    setUser(null); // Xóa user state
  };
  
  // Hàm cập nhật user state (dùng cho favorites, v.v.)
  const updateUser = (newUserData) => {
      setUser(newUserData);
  };

  return (
    <AuthContext.Provider value={{ isLoggedIn, user, login, logout, updateUser, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

export function DemoAuthProvider({ children }) {
  const [demo] = useState(createDemoClient);
  const [user, setUser] = useState(null);
  async function login(account) {
    setUser(await demo.login(account));
  }
  function logout() {
    demo.logout();
    setUser(null);
  }
  return (
    <AuthContext.Provider value={{ demo, user, isLoggedIn: !!user, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
