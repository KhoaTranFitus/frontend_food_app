function point(value) {
  const latitude = value?.latitude ?? value?.lat;
  const longitude = value?.longitude ?? value?.lon;
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    throw new Error('Tọa độ lộ trình không hợp lệ.');
  }
  return { latitude, longitude };
}

export function readRoutePlan(plan) {
  if (!Array.isArray(plan?.route) || plan.route.length < 2 ||
      plan.total_stops !== plan.route.length || !Number.isFinite(plan.total_distance_km) ||
      plan.total_distance_km < 0) throw new Error('Dữ liệu lộ trình không hợp lệ.');
  const line = plan.route_coordinates;
  if (!Array.isArray(line)) throw new Error('Thiếu đường đi (route_coordinates).');
  const legacy = !['route_status','total_segments','missing_segments','has_origin','distance_estimated']
    .some(key => Object.prototype.hasOwnProperty.call(plan,key));
  const status = legacy ? 'unverified' : plan.route_status;
  if (!legacy) {
    const {total_segments:total,missing_segments:missing,has_origin:origin}=plan;
    if (typeof origin!=='boolean' || total!==plan.total_stops-(origin?0:1) ||
        !Number.isInteger(missing) || missing<0 || missing>total || plan.distance_estimated!==true ||
        status!==(missing===0?'complete':missing===total?'unavailable':'partial')) {
      throw new Error('Thông tin chặng đường không hợp lệ.');
    }
  }
  if ((status==='complete' || legacy) ? line.length<2 : line.length!==0)
    throw new Error('Đường đi không khớp với trạng thái (route_coordinates).');
  const road = plan.road_distance_m;
  if (road !== undefined && (status !== 'complete' || !Number.isSafeInteger(road) || road < 0 ||
      plan.route.some(stop => !Number.isSafeInteger(stop?.road_distance_m) || stop.road_distance_m < 0) ||
      plan.route.reduce((sum, stop) => sum + stop.road_distance_m, 0) !== road ||
      (!plan.has_origin && plan.route[0].road_distance_m !== 0))) {
    throw new Error('Độ dài các chặng đường không khớp.');
  }
  const markers = plan.route.map((stop, i) => {
    if (!stop || stop.order !== i+1 || (stop.id ?? stop.restaurant_id) == null ||
        typeof stop.name!=='string' || !stop.name.trim() ||
        !Number.isFinite(stop.distance_from_previous) || stop.distance_from_previous<0)
      throw new Error('Thứ tự điểm dừng không hợp lệ.');
    return {id:stop.id ?? stop.restaurant_id, name:stop.name, order:stop.order,
      distance:stop.distance_from_previous, roadMeters:road === undefined ? undefined : stop.road_distance_m,
      ...point(stop.coordinates ?? stop)};
  });
  const geometry = line.map(point);
  return {markers,status,line:legacy ? [] : geometry};
}

export function roadLength(meters) {
  return meters < 1000 ? meters + ' m' : (meters / 1000).toFixed(2).replace('.', ',') + ' km';
}

export function routeNotice(plan) {
  const {status}=readRoutePlan(plan);
  if (status==='complete') return '';
  return (status==='unverified' ? 'Máy chủ cũ chưa xác minh đường đi. Chỉ hiển thị thứ tự quán.' :
    'Chưa có đủ đường đi. Bạn vẫn xem được thứ tự các quán.') +
    (plan.requestId ? '\nMã hỗ trợ '+plan.requestId : '');
}

export function showRoute(navigation, plan) {
  readRoutePlan(plan);
  navigation.navigate('Map', {routePlan:plan});
}
