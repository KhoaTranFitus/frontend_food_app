import device from '@react-native-async-storage/async-storage';
import localTokens from './localTokens';
import { IS_MAIN_DEMO, IS_LOCAL } from './apiConfig';

// Demo sessions must never read or overwrite the signed-in user's device data.
const session = new Map();
export default IS_MAIN_DEMO || IS_LOCAL ? {
  async getItem(key) {
    if (IS_LOCAL && key === 'authToken') return localTokens.get();
    return session.get(key) ?? null;
  },
  async setItem(key, value) {
    if (IS_LOCAL && key === 'authToken') return localTokens.save(value);
    session.set(key, value);
  },
  async removeItem(key) {
    if (IS_LOCAL && key === 'authToken') return localTokens.clear();
    session.delete(key);
  },
} : device;
