export const routeOptions = {timeout:7000, headers:{'X-FoodApp-Contract':'2'}};

export function supportId(response) {
  const id=response?.headers?.['x-request-id'] ?? response?.headers?.['X-Request-ID'];
  return typeof id==='string' && /^[a-f0-9]{32}$/.test(id) ? id : null;
}

export function routeResponse(response) {
  return {...response.data, requestId:supportId(response)};
}

export function errorText(error, fallback, chat=false) {
  const status=error?.response?.status ?? error?.status;
  const id=supportId(error?.response) ?? error?.requestId;
  const message=status===429 ? 'Dịch vụ đang bận. Vui lòng thử lại sau.' :
    status===401 ? 'Phiên đã hết hạn. Vui lòng đăng nhập lại.' :
    status===504 || error?.code==='ECONNABORTED' ? 'Đã hết thời gian chờ. Hãy thử lại.' :
    status===503 ? 'Dịch vụ tạm gián đoạn. Vui lòng thử lại.' :
    !status && (error?.isAxiosError || error?.code==='ERR_NETWORK') ?
      'Chưa kết nối được với FoodApp. Hãy kiểm tra mạng.' : fallback;
  return message+(chat ? ' Bạn vẫn có thể tìm quán.' : '')+(id ? '\nMã hỗ trợ '+id : '');
}
