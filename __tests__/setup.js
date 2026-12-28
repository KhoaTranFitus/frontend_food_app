delete process.env.EXPO_PUBLIC_FOODAPP_MODE;
process.env.EXPO_PUBLIC_API_BASE_URL = 'http://127.0.0.1:5000/api';
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@expo/vector-icons', () => ({Ionicons: () => null}));
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync:jest.fn(), getCurrentPositionAsync:jest.fn(),
  hasServicesEnabledAsync:jest.fn(async()=>true), getLastKnownPositionAsync:jest.fn(async()=>null),
  getForegroundPermissionsAsync:jest.fn(async()=>({status:'granted'})), Accuracy:{High:4},
}));
