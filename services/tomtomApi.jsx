import apiClient, { mapAPI } from './flaskApi';

// Provider credentials and routing stay on the Flask server.
export async function searchAddress(query) {
  if (!query?.trim()) return [];
  try {
    const { data } = await apiClient.post('/map/address', { query });
    return data.results || [];
  } catch {
    return [];
  }
}

export async function getRoute(start, dest) {
  try {
    return await mapAPI.getRoute(start.latitude, start.longitude, dest.latitude, dest.longitude);
  } catch {
    return [];
  }
}
