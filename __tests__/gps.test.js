import * as gps from 'expo-location';
import {forgetLocation, getCurrentPositionAsync, rememberMapFix, routeOrigin} from '../services/location';

const coords={latitude:10.762,longitude:106.681,accuracy:12};
const origin={lat:coords.latitude,lon:coords.longitude};
beforeEach(()=>{
  forgetLocation();
  jest.clearAllMocks();
  gps.requestForegroundPermissionsAsync.mockResolvedValue({status:'granted'});
  gps.getCurrentPositionAsync.mockRejectedValue(new Error('No fix'));
});
afterEach(()=>jest.useRealTimers());

test('map and planner use the same recent fix without another reading',async()=>{
  rememberMapFix({...coords,timestamp:Date.now()});
  expect(await routeOrigin()).toEqual(origin);
  expect(gps.getCurrentPositionAsync).not.toHaveBeenCalled();
});
test('map and planner share one pending acquisition',async()=>{
  let resolve;
  gps.getCurrentPositionAsync.mockReturnValueOnce(new Promise(done=>{resolve=done;}));
  const map=getCurrentPositionAsync();
  const route=routeOrigin();
  await Promise.resolve();
  resolve({coords,timestamp:Date.now()});
  await map;
  expect(await route).toEqual(origin);
  expect(gps.getCurrentPositionAsync).toHaveBeenCalledTimes(1);
});
test('GPS timeout can use a recent accurate fix from the phone',async()=>{
  jest.useFakeTimers();
  gps.getCurrentPositionAsync.mockReturnValueOnce(new Promise(()=>{}));
  gps.getLastKnownPositionAsync.mockResolvedValueOnce({coords,timestamp:Date.now()});
  const route=routeOrigin();
  await jest.advanceTimersByTimeAsync(9100);
  expect(await route).toEqual(origin);
});
test('revoked permission and disabled GPS cannot reuse a known position',async()=>{
  rememberMapFix(coords);
  gps.getForegroundPermissionsAsync.mockResolvedValueOnce({status:'denied'});
  expect(await routeOrigin()).toBeNull();
  rememberMapFix(coords);
  gps.hasServicesEnabledAsync.mockResolvedValueOnce(false);
  expect(await routeOrigin()).toBeNull();
  expect(await routeOrigin()).toBeNull();
});
test('stale, inaccurate and invalid locations never become the origin',async()=>{
  rememberMapFix({...coords,timestamp:Date.now()-31000});
  rememberMapFix({...coords,latitude:91});
  gps.getLastKnownPositionAsync.mockResolvedValueOnce({coords:{...coords,accuracy:800},timestamp:Date.now()});
  expect(await routeOrigin()).toBeNull();
});
test('late GPS callback cannot leak into a new session',async()=>{
  let resolve;
  gps.getCurrentPositionAsync.mockReturnValueOnce(new Promise(done=>{resolve=done;}));
  const pending=getCurrentPositionAsync();
  forgetLocation();
  resolve({coords,timestamp:Date.now()});
  await expect(pending).rejects.toThrow();
  expect(await routeOrigin()).toBeNull();
});
