import * as native from 'expo-location';
import { IS_MAIN_DEMO } from './apiConfig';

export const Accuracy = native.Accuracy;
const MAX_AGE = 30000;
const MAX_ERROR = 80;
let latest = null;
let session = 0;
let pending = null;

export function forgetLocation() {
  session++;
  latest = null;
  pending = null;
}

export async function requestForegroundPermissionsAsync() {
  if (IS_MAIN_DEMO) return {status:'granted'};
  const permission = await native.requestForegroundPermissionsAsync();
  if (permission.status !== 'granted') forgetLocation();
  return permission;
}

function valid(fix, maxAge = MAX_AGE) {
  const {latitude, longitude, accuracy} = fix?.coords || {};
  const age = Date.now() - fix?.timestamp;
  return Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) && Math.abs(longitude) <= 180 &&
    (accuracy == null || (Number.isFinite(accuracy) && accuracy >= 0 && accuracy <= MAX_ERROR)) &&
    age >= -1000 && age <= maxAge;
}

// Share only a short-lived foreground fix. Never persist it or use the map centre.
export function rememberMapFix(coords) {
  if (!coords || IS_MAIN_DEMO) return;
  const {latitude, longitude, accuracy} = coords;
  const stamp = coords.timestamp;
  const timestamp = stamp > 0 && stamp < 1e11 ? stamp * 1000 : stamp;
  const fix = {coords:{latitude,longitude,accuracy},timestamp:timestamp ?? Date.now()};
  if (valid(fix) && (!valid(latest) || fix.timestamp >= latest.timestamp)) latest = fix;
}

async function bounded(promise, ms) {
  let timer;
  try {
    return await Promise.race([promise,new Promise((_,reject) => {
      timer=setTimeout(() => reject(new Error('Không lấy được vị trí.')),ms);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

export async function getCurrentPositionAsync(options = {}) {
  if (IS_MAIN_DEMO) return {coords:{latitude:10.774,longitude:106.700}};
  if (pending) return pending;
  const epoch = session;
  const task = bounded(native.getCurrentPositionAsync(options),9000);
  pending = task;
  try {
    const fix = await task;
    if (epoch !== session) throw new Error('Phiên lấy vị trí đã thay đổi.');
    rememberMapFix({...fix.coords,timestamp:fix.timestamp});
    return fix;
  } finally {
    if (pending === task) pending = null;
  }
}

export async function routeOrigin() {
  if (IS_MAIN_DEMO) return null;
  const epoch = session;
  try {
    const permission = await requestForegroundPermissionsAsync();
    if (permission.status !== 'granted' || epoch !== session) return null;
    if (native.hasServicesEnabledAsync && !await bounded(native.hasServicesEnabledAsync(),1500)) {
      forgetLocation();
      return null;
    }
    if (epoch !== session) return null;
    if (!valid(latest, 8000)) {
      try {
        await getCurrentPositionAsync({accuracy:Accuracy?.High});
      } catch {
        // A recent fix from Map or Home can still be usable if this read timed out.
      }
    }
    if (epoch !== session) return null;
    if (!valid(latest) && native.getLastKnownPositionAsync) {
      const fix = await bounded(native.getLastKnownPositionAsync({
        maxAge:MAX_AGE, requiredAccuracy:MAX_ERROR,
      }),1500);
      if (epoch === session && valid(fix)) rememberMapFix({...fix.coords,timestamp:fix.timestamp});
    }
    if (native.getForegroundPermissionsAsync) {
      const permissionNow = await bounded(native.getForegroundPermissionsAsync(),1500);
      if (permissionNow.status !== 'granted') {
        forgetLocation();
        return null;
      }
    }
    if (epoch !== session || !valid(latest)) return null;
    return {lat:latest.coords.latitude, lon:latest.coords.longitude};
  } catch {
    return null;
  }
}
