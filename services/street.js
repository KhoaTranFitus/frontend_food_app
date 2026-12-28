import { Alert } from 'react-native';
import api from './flaskApi';

// An external lookup needs both server approval and a choice on this device.
export function confirmShare(title, message) {
  return new Promise(resolve => Alert.alert(title, message, [
    {text: 'Chỉ dùng dữ liệu FoodApp', style: 'cancel', onPress: () => resolve(false)},
    {text: 'Đồng ý', onPress: () => resolve(true)},
  ], {cancelable: true, onDismiss: () => resolve(false)}));
}

export async function roadSource(withLocation, active) {
  const {data} = await api.get('/features', {timeout: 3500});
  if (!active()) return null;
  if (data.local_roads) return 'osrm';
  if (!data.routing) return null;
  const consent = await confirmShare('Tính đường phố với TomTom', withLocation
    ? 'Gửi vị trí hiện tại và tọa độ điểm đến cho TomTom để tính đường?'
    : 'Gửi tọa độ các quán đã chọn cho TomTom để tính đường?');
  return consent && active() ? 'tomtom' : null;
}

// Multi-stop plans also return an estimated order when no provider is available.
export async function allowRoads(withLocation, active) {
  return (await roadSource(withLocation, active)) === 'tomtom';
}

export async function findAddress(query, active) {
  const post = async external => (await api.post('/map/address', {query, external})).data;
  let data = await post(false);
  if (active() && data.can_search && !data.results.length &&
      await confirmShare('Tìm địa chỉ ngoài FoodApp', 'Gửi địa chỉ vừa nhập cho TomTom?') && active()) {
    data = await post(true);
  }
  return data.results;
}
