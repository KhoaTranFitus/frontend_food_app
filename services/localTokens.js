import * as SecureStore from 'expo-secure-store';

// Only the opaque local session lives across process restarts.
const key = 'foodapp.local36.session';
export default {
  get: () => SecureStore.getItemAsync(key),
  save: value => SecureStore.setItemAsync(key, value),
  clear: () => SecureStore.deleteItemAsync(key),
};
