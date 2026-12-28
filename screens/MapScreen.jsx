import { allowRoads, roadSource } from '../services/street';
import { errorText, supportId } from '../services/reliability';
import { readRoutePlan, roadLength, routeNotice } from '../utils/routePlan';
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Linking,
  TouchableOpacity,
  Text,
  Animated,
  Dimensions,
  ScrollView,
} from 'react-native';
import MapView, { Marker, Polyline, Callout } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import axios from 'axios';
import * as Location from '../services/location';
import restaurantImages from '../data/restaurants.json';

import { API_BASE_URL, IS_MAIN_DEMO, IS_LOCAL } from '../services/apiConfig';
import apiClient, {chatbotAPI} from '../services/flaskApi';

const DEFAULT_REGION = {latitude:10.772357,longitude:106.697882,latitudeDelta:0.05,longitudeDelta:0.05};
const mapClient = IS_MAIN_DEMO || IS_LOCAL ? apiClient : axios;
const BACKEND_BASE_URL = IS_MAIN_DEMO || IS_LOCAL ? '' : API_BASE_URL;

// Optional: map backend pinColor -> native pinColor (string/hex)
const PIN_COLORS = {
  red: '#FF3B30',
  blue: '#007AFF',
  green: '#34C759',
  orange: '#FF9500',
  purple: '#AF52DE',
};

export default function MapScreen({ navigation, route }) {
  const [userLocation, setUserLocation] = useState(null);
  const [destination, setDestination] = useState(null);
  const routeGeneration = useRef(0);
  const [retrying, setRetrying] = useState(false);
  const [routeCoords, setRouteCoords] = useState([]);
  const [mapRegion, setMapRegion] = useState(null);
  const [showSearchHereButton, setShowSearchHereButton] = useState(false);
  const [searchCenter, setSearchCenter] = useState(null);

  // ===== ROUTE PLANNER STATE =====
  const [routePlan, setRoutePlan] = useState(null);
  const [routePlanMarkers, setRoutePlanMarkers] = useState([]);

  // ===== BACKEND DATA STATE =====
  const [restaurants, setRestaurants] = useState([]);
  const [loadingRestaurants, setLoadingRestaurants] = useState(false);
  const [searchId, setSearchId] = useState(Date.now()); // force refresh of marker keys

  // Prevent race conditions between rapid fetches
  const fetchSeqRef = useRef(0);

  // ===== FILTER STATE =====
  const [filterRadius] = useState(2);
  const [filterMinPrice] = useState(null);
  const [filterMaxPrice] = useState(null);
  const [filterMinRating] = useState(0);
  const [filterMaxRating] = useState(5);
  const [filterTags] = useState([]);
  const [filterLimit] = useState(100);

  
  // ===== UI STATE =====
  const screenWidth = Dimensions.get('window').width;
  const panelWidth = Math.round(screenWidth / 2);
  const animX = useRef(new Animated.Value(-panelWidth)).current;
  const [menuVisible, setMenuVisible] = useState(false);

  // Checkbox states (maps to category_id)
  const [chkAll, setChkAll] = useState(true);
  const [chkDry, setChkDry] = useState(true); // 1
  const [chkSoup, setChkSoup] = useState(true); // 2
  const [chkVegetarian, setChkVegetarian] = useState(true); // 3
  const [chkSalty, setChkSalty] = useState(true); // 4
  const [chkSeafood, setChkSeafood] = useState(true); // 5

  const searchTop = 40;
  const searchHeight = 56;
  const searchLeft = Math.round(screenWidth * 0.05);
  const hamburgerTop = searchTop + searchHeight + 6;

  const mapRef = useRef(null);
  const [panelHeight, setPanelHeight] = useState(0);
  const fitPlan = useCallback(() => {
    if (!routePlan || !routePlanMarkers.length) return;
    const bounds = [...routeCoords, ...routePlanMarkers.map(({latitude, longitude}) => ({latitude, longitude}))];
    if (routePlan.has_origin && routePlan.originalOrigin) {
      const {lat, lon} = routePlan.originalOrigin;
      bounds.push({latitude:lat, longitude:lon});
    }
    mapRef.current?.fitToCoordinates(bounds, {
      edgePadding:{top:100, right:50, bottom:Math.max(100, panelHeight + 48), left:50},
      animated:true,
    });
  }, [routePlan, routePlanMarkers, routeCoords, panelHeight]);
  useEffect(fitPlan, [fitPlan]);
  const findImageFromRestaurants = (place) => {
    if (IS_LOCAL) return place?.image_url || null;
    if (!place?.name) return null;

    const placeName = place.name.toLowerCase();

    const found = restaurantImages.find(r => {
      const rName = r.name.toLowerCase();
      return (
        rName.includes(placeName) ||
        placeName.includes(rName)
      );
    });

    return found?.image_url || null;
  };

  // ===== BACKEND API: FETCH FILTERED LOCATIONS =====
  const fetchFilteredLocations = useCallback(async (customCenter = null) => {
    const seq = ++fetchSeqRef.current;
    const centerToUse = customCenter || searchCenter || userLocation || (IS_LOCAL ? DEFAULT_REGION : null);

    if (!centerToUse) {
      Alert.alert('Lỗi', 'Vui lòng bật định vị trước');
      return;
    }

    setLoadingRestaurants(true);

    try {
      const selectedCategories = [];
      if (chkDry) selectedCategories.push(1);
      if (chkSoup) selectedCategories.push(2);
      if (chkVegetarian) selectedCategories.push(3);
      if (chkSalty) selectedCategories.push(4);
      if (chkSeafood) selectedCategories.push(5);

      const requestBody = {
        lat: centerToUse.latitude,
        lon: centerToUse.longitude,
        radius: filterRadius,
        categories: selectedCategories, // ALWAYS send array
        min_price: filterMinPrice,
        max_price: filterMaxPrice,
        min_rating: filterMinRating,
        max_rating: filterMaxRating,
        tags: filterTags.length > 0 ? filterTags : undefined,
        limit: filterLimit,
      };


      const response = await mapClient.post(`${BACKEND_BASE_URL}/map/filter`, requestBody, {
        timeout: 8000,
        headers: { 'Content-Type': 'application/json' },
      });

      // Ignore stale responses
      if (seq !== fetchSeqRef.current) return;

      if (response.data.success) {

        // IMPORTANT: setRestaurants FIRST, then setSearchId
        setRestaurants(response.data.places || []);
        setSearchId(Date.now());
      } else {
        Alert.alert('Lỗi', response.data.message || 'Không thể lấy danh sách nhà hàng');
        setRestaurants([]);
        setSearchId(Date.now());
      }
    } catch (error) {
      if (seq !== fetchSeqRef.current) return;
      Alert.alert('Lỗi kết nối', `Không thể kết nối đến server: ${error.message}`);
      setRestaurants([]);
      setSearchId(Date.now());
    } finally {
      if (seq === fetchSeqRef.current) setLoadingRestaurants(false);
    }
  }, [searchCenter, userLocation, filterRadius, filterMinPrice, filterMaxPrice,
    filterMinRating, filterMaxRating, filterTags, filterLimit,
    chkDry, chkSoup, chkVegetarian, chkSalty, chkSeafood]);

  // ===== MENU =====
  const openMenu = () => {
    setMenuVisible(true);
    Animated.timing(animX, { toValue: 0, duration: 250, useNativeDriver: true }).start();
  };

  const closeMenu = () => {
    Animated.timing(animX, { toValue: -panelWidth, duration: 200, useNativeDriver: true }).start(() => {
      setMenuVisible(false);
    });
  };

  // ===== CHECKBOX HANDLERS =====
  const toggleAll = () => {
    const newVal = !chkAll;
    setChkAll(newVal);
    setChkDry(newVal);
    setChkSoup(newVal);
    setChkVegetarian(newVal);
    setChkSalty(newVal);
    setChkSeafood(newVal);
  };

  const toggleDry = () => {
    const next = !chkDry;
    setChkDry(next);
    setChkAll(next && chkSoup && chkVegetarian && chkSalty && chkSeafood);
  };

  const toggleSoup = () => {
    const next = !chkSoup;
    setChkSoup(next);
    setChkAll(chkDry && next && chkVegetarian && chkSalty && chkSeafood);
  };

  const toggleVegetarian = () => {
    const next = !chkVegetarian;
    setChkVegetarian(next);
    setChkAll(chkDry && chkSoup && next && chkSalty && chkSeafood);
  };

  const toggleSalty = () => {
    const next = !chkSalty;
    setChkSalty(next);
    setChkAll(chkDry && chkSoup && chkVegetarian && next && chkSeafood);
  };

  const toggleSeafood = () => {
    const next = !chkSeafood;
    setChkSeafood(next);
    setChkAll(chkDry && chkSoup && chkVegetarian && chkSalty && next);
  };

  // A denied or slow GPS fix must not leave the Map tab spinning.
  const [located, setLocated] = useState(false);
  useEffect(() => {
    let current = true;
    (async () => {
      try {
        const {status} = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const {coords} = await Location.getCurrentPositionAsync({});
          if (current) setUserLocation({
            latitude:coords.latitude, longitude:coords.longitude,
            latitudeDelta:0.05, longitudeDelta:0.05,
          });
        }
      } catch {
        // The user can still pan the map and choose a search centre.
      } finally {
        if (current) setLocated(true);
      }
    })();
    const invalidate = () => { current=false; routeGeneration.current++; };
    return invalidate;
  }, []);

  // The filter callback is stable until a filter or the centre changes.
  useEffect(() => {
    if (located && (IS_LOCAL || userLocation)) fetchFilteredLocations();
    const invalidate = () => { fetchSeqRef.current++; };
    return invalidate;
  }, [fetchFilteredLocations,located,userLocation]);

  // ===== DESTINATION FROM DETAIL =====
  useEffect(() => {
    if (IS_LOCAL && located && route.params?.destination) {
      const target = route.params.destination;
      const region = {...DEFAULT_REGION,...target};
      cancelNavigation();
      setDestination(target);
      setSearchCenter(region);
      mapRef.current?.animateToRegion(region, 450);
      navigation.setParams({destination:undefined});
      if (!userLocation) Alert.alert('Vị trí quán', 'Đã đánh dấu điểm đến. Cần quyền vị trí để chỉ đường.');
      return;
    }
    if (!IS_LOCAL && route.params?.destination && userLocation && !route.params?.routePlan) {
      routeGeneration.current++;
      setRoutePlan(null);
      setRoutePlanMarkers([]);
      setRouteCoords([]);
      setDestination(route.params.destination);
      navigation.setParams({ destination: undefined });
    }
  }, [route.params?.destination, route.params?.routePlan, userLocation, navigation, located]);

  // ===== ROUTE PLAN FROM CHAT =====
  useEffect(() => {
    const plan = route.params?.routePlan;
    if (!plan) return;
    setRetrying(false);
    routeGeneration.current++;
    setDestination(null);
    setRouteCoords([]);
    setRoutePlan(null);
    setRoutePlanMarkers([]);
    try {
      const { markers, line } = readRoutePlan(plan);
      setRoutePlan(plan);
      setRoutePlanMarkers(markers);
      setRouteCoords(line);
      if (IS_LOCAL) {
        setSearchCenter(null);
        if (plan.has_origin && plan.originalOrigin) {
          setUserLocation({latitude:plan.originalOrigin.lat, longitude:plan.originalOrigin.lon,
            latitudeDelta:0.05, longitudeDelta:0.05});
        }
      }
    } catch (error) {
      Alert.alert('Lỗi lộ trình', error.message);
    } finally {
      navigation.setParams({ routePlan: undefined, destination: undefined });
    }
  }, [route.params?.routePlan, navigation]);

  // ===== AUTO-FETCH ROUTE =====
  useEffect(() => {
    if (destination && userLocation && !route.params?.routePlan) fetchRouteFromBackend();
    const invalidate = () => { routeGeneration.current++; };
    return invalidate;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [destination]);

  const fetchRouteFromBackend = async () => {
    const generation=++routeGeneration.current;
    if (!userLocation || !destination) {
      Alert.alert('Lỗi', 'Vui lòng chọn điểm đến');
      return;
    }

    try {
      const origin = IS_LOCAL ? await Location.routeOrigin()
        : {lat:userLocation.latitude, lon:userLocation.longitude};
      if (generation !== routeGeneration.current) return;
      if (!origin) {
        Alert.alert('Vị trí quán', 'Đã đánh dấu điểm đến. Cần quyền vị trí để chỉ đường.');
        return;
      }
      if (
        Math.abs(origin.lat - destination.latitude) < 0.0001 &&
        Math.abs(origin.lon - destination.longitude) < 0.0001
      ) {
        Alert.alert('Lỗi', 'Vị trí hiện tại và điểm đến quá gần');
        return;
      }
      const source = IS_LOCAL ? await roadSource(true, () => generation === routeGeneration.current) : null;
      if (IS_LOCAL && !source) {
        if (generation === routeGeneration.current) Alert.alert('Vị trí quán','Đã đánh dấu điểm đến. Chưa bật chỉ đường theo đường phố.');
        return;
      }
      if (generation !== routeGeneration.current) return;
      const requestBody = {
        ...(IS_LOCAL ? {external:source === 'tomtom'} : {}),
        start_lat: origin.lat,
        start_lon: origin.lon,
        end_lat: destination.latitude,
        end_lon: destination.longitude,
      };

      const response = await mapClient.post(`${BACKEND_BASE_URL}/get-route`, requestBody, {
        timeout: 7000,
        headers: { 'Content-Type': 'application/json' },
      });

      if (generation!==routeGeneration.current) return;
      const points = response.data.coordinates;
      if (response.data.success && Array.isArray(points) && points.length >= 2 &&
          points.every(p => Number.isFinite(p?.latitude) && Math.abs(p.latitude) <= 90 &&
            Number.isFinite(p?.longitude) && Math.abs(p.longitude) <= 180)) {
        setRouteCoords(points);
        mapRef.current?.fitToCoordinates(points, {
          edgePadding:{top:100,left:50,bottom:80,right:50}, animated:true,
        });
      } else {
        const failure = new Error(response.data.message || 'Chưa có đường đi.');
        failure.requestId = supportId(response);
        throw failure;
      }
    } catch (error) {
      if (generation!==routeGeneration.current) return;
      Alert.alert('Lỗi kết nối', errorText(error, 'Không thể lấy chỉ đường.'), [
        {text:'Đóng',style:'cancel'},
        {text:'Thử lại',onPress:() => {
          if (generation === routeGeneration.current) fetchRouteFromBackend();
        }},
      ]);
      setRouteCoords([]);
    }
  };

  // ===== MAP PAN DETECTION =====
  const handleRegionChangeComplete = (region) => {
    setMapRegion(region);

    if (userLocation) {
      const distance = calculateDistance(
        userLocation.latitude,
        userLocation.longitude,
        region.latitude,
        region.longitude
      );
      setShowSearchHereButton(distance > 0.5);
    } else if (IS_LOCAL) {
      const center = searchCenter || DEFAULT_REGION;
      setShowSearchHereButton(calculateDistance(center.latitude,center.longitude,region.latitude,region.longitude)>0.25);
    }
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // ===== SEARCH HERE =====
  const handleSearchHere = () => {
    if (!mapRegion) return;
    if (IS_LOCAL) cancelNavigation();
    setSearchCenter(mapRegion);
    setShowSearchHereButton(false);
  };

  // ===== RESET TO USER LOCATION =====
  const handleResetToUserLocation = () => {
    if (userLocation && mapRef.current) {
      if (IS_LOCAL) cancelNavigation();
      setSearchCenter(null);
      setShowSearchHereButton(false);

      // IMPORTANT: clear + bump searchId immediately to avoid ghost markers
      setRestaurants([]);
      setSearchId(Date.now());

      mapRef.current.animateToRegion(userLocation, 500);
    }
  };

  const retryPlan = async () => {
    if (!routePlan || retrying) return;
    const generation = ++routeGeneration.current;
    setRetrying(true);
    try {
      const ids = routePlanMarkers.map(marker => marker.id);
      const origin = IS_LOCAL ? routePlan.originalOrigin : routePlan.has_origin && userLocation
        ? {lat:userLocation.latitude, lon:userLocation.longitude} : null;
      const external = IS_LOCAL && await allowRoads(!!origin, () => generation === routeGeneration.current);
      if (generation !== routeGeneration.current) return;
      const plan = IS_LOCAL
        ? await chatbotAPI.createRoute(ids, origin, {external, preserveOrder:true})
        : await chatbotAPI.createRoute(ids, origin);
      if (generation !== routeGeneration.current) return;
      const { markers, line } = readRoutePlan(plan);
      setRoutePlan(plan);
      setRoutePlanMarkers(markers);
      setRouteCoords(line);
    } catch (error) {
      if (generation === routeGeneration.current) {
        Alert.alert('Lỗi lộ trình', errorText(error,'Chưa thể tải lại lộ trình.'));
      }
    } finally {
      if (generation === routeGeneration.current) setRetrying(false);
    }
  };

  // ===== CLEAR NAVIGATION =====
  const cancelNavigation = () => {
    routeGeneration.current++;
    setRetrying(false);
    setRouteCoords([]);
    setDestination(null);
    setRoutePlan(null);
    setRoutePlanMarkers([]);
  };

  const handleRestaurantPress = (place) => {
    const image_url = findImageFromRestaurants(place);

    const item = {
      ...place,
      image_url, 
      };

    navigation.navigate('HomeStack', {
      screen: 'RestaurantDetail',
      params: { item },
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      {userLocation || routePlanMarkers.length || (IS_LOCAL && located) ? (
        <MapView
          ref={mapRef}
          onMapReady={fitPlan}
          onUserLocationChange={IS_LOCAL && userLocation
            ? event => Location.rememberMapFix(event.nativeEvent?.coordinate) : undefined}
          style={styles.map}
          initialRegion={userLocation ?? {...DEFAULT_REGION,...routePlanMarkers[0]}}
          showsUserLocation={!IS_MAIN_DEMO && !!userLocation}
          showsPointsOfInterest={false}
          onRegionChangeComplete={handleRegionChangeComplete}
        >
          {destination && <Marker coordinate={destination} title="Điểm đến" pinColor="red" />}

          {searchCenter && !(IS_LOCAL && destination) && (
            <Marker
              key="search-center"
              coordinate={searchCenter}
              title="Đang tìm ở đây"
              pinColor="orange"
              opacity={0.7}
            />
          )}

          {/* Route Planner markers keep as-is (numbered) */}
          {routePlanMarkers && routePlanMarkers.length > 0 ? (
            routePlanMarkers.map((marker) => (
              <Marker
                key={'route-' + marker.id + '-' + marker.order}
                accessibilityLabel={marker.order + '. ' + marker.name}
                coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
                pinColor="#FF6347"
              >
                {IS_LOCAL && <View style={styles.stopNumber}>
                  <Text style={styles.stopNumberText}>{marker.order}</Text>
                </View>}
                <Callout tooltip>
                  <View style={styles.calloutContainer}>
                    <Text style={styles.calloutTitle}>
                      {marker.order}. {marker.name}
                    </Text>
                    {marker.order === 1 && !routePlan?.has_origin ? (
                      <Text style={styles.calloutDistance}>Điểm xuất phát</Text>
                    ) : (
                      <Text style={styles.calloutDistance}>
                        {marker.roadMeters !== undefined ? 'Chặng này đi ' + roadLength(marker.roadMeters)
                          : 'Đường chim bay khoảng ' + marker.distance.toFixed(2) + ' km'}
                      </Text>
                    )}
                  </View>
                </Callout>
              </Marker>
            ))
          ) : (
            // Restaurants: NATIVE DEFAULT PINS (no custom marker view, no labels)
            restaurants.map((restaurant) => {
              const lat = Number(restaurant.position?.lat);
              const lon = Number(restaurant.position?.lon);
              if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

              const pinColor = PIN_COLORS[restaurant.pinColor] || undefined;

              return (
                <Marker
                  key={`${restaurant.id}-${searchId}`}
                  coordinate={{ latitude: lat, longitude: lon }}
                  title={restaurant.name}
                  description={restaurant.address}
                  pinColor={pinColor}
                >
                  <Callout onPress={() => handleRestaurantPress(restaurant)}>
                    <View style={styles.calloutContainer}>
                      <Text style={styles.calloutTitle}>{restaurant.name}</Text>
                      <Text style={styles.calloutAddress}>{restaurant.address}</Text>
                      {!!restaurant.distance && (
                        <Text style={styles.calloutDistance}>Khoảng cách: {restaurant.distance} km</Text>
                      )}
                      {!!restaurant.rating && (
                        <Text style={styles.calloutRating}>Rating: {restaurant.rating} ⭐</Text>
                      )}
                      <Text style={styles.calloutTapHint}>Nhấn để xem chi tiết</Text>
                    </View>
                  </Callout>
                </Marker>
              );
            })
          )}

          {routeCoords.length > 0 && (
            <Polyline
              coordinates={routeCoords}
              strokeWidth={5}
              strokeColor="#FF6347"
              lineCap="round"
              lineJoin="round"
            />
          )}
        </MapView>
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator size="large" color="#ff6347" />
        </View>
      )}

      {loadingRestaurants && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#d00f1cff" />
          <Text style={styles.loadingText}>Đang tải nhà hàng...</Text>
        </View>
      )}

      {showSearchHereButton && !routePlan && (
        <TouchableOpacity style={styles.searchHereButton} onPress={handleSearchHere}>
          <Text style={styles.searchHereText}>🔍 Tìm ở vị trí này</Text>
        </TouchableOpacity>
      )}

      {searchCenter && (userLocation || !IS_LOCAL) && (
        <TouchableOpacity style={styles.resetLocationButton} onPress={handleResetToUserLocation}>
          <Text style={styles.resetLocationText}>📍 Về vị trí của tôi</Text>
        </TouchableOpacity>
      )}

      {(routeCoords.length > 0 || (IS_LOCAL && !!destination)) && !routePlan && (
        <TouchableOpacity style={styles.cancelNavButton} onPress={cancelNavigation}>
          <Text style={styles.cancelNavButtonText}>✕ Hủy Chỉ Đường</Text>
        </TouchableOpacity>
      )}

      {routePlan && (
        <View testID="route-info" style={styles.routeInfoPanel} onLayout={e => setPanelHeight(Math.ceil(e.nativeEvent.layout.height))}>
          <Text style={styles.routeInfoTitle}>{IS_LOCAL && routePlan.ordering !== 'road_tsp' ? '📍 Lộ trình gợi ý' : '📍 Lộ trình tối ưu'}</Text>
          {IS_LOCAL ? (
            <>
              <Text style={styles.routeInfoText}>
                {routePlan.has_origin ? 'Xuất phát từ vị trí của bạn' : 'Không có GPS · Xuất phát từ quán 1'}
              </Text>
              {routePlan.ordering === 'tomtom_tsp' && (
                <Text style={styles.routeInfoText}>So sánh độ dài các tuyến nhanh do TomTom đề xuất.</Text>
              )}
              {routePlan.ordering === 'geographic_tsp' && (
                <Text style={styles.routeInfoText}>Chưa có ma trận đường bộ. Thứ tự ghé dựa trên đường chim bay.</Text>
              )}
              {routePlanMarkers.map(stop => (
                <View key={stop.id} style={styles.stopRow}>
                  <Text numberOfLines={1} style={[styles.routeInfoText, styles.stopName]}>
                    {stop.order}. {stop.name}
                  </Text>
                  {stop.roadMeters !== undefined && (stop.order > 1 || routePlan.has_origin) &&
                    <Text style={styles.routeInfoText}>{roadLength(stop.roadMeters)}</Text>}
                </View>
              ))}
            </>
          ) : <Text style={styles.routeInfoText}>Số điểm: {routePlan.route.length} quán</Text>}
          {!!routeNotice(routePlan) && <Text selectable accessibilityRole="alert" style={styles.routeInfoText}>
            {routeNotice(routePlan)}
          </Text>}
          {['partial','unavailable'].includes(routePlan.route_status) && (
            <TouchableOpacity accessibilityRole="button" disabled={retrying} onPress={retryPlan}>
              <Text style={styles.routeInfoText}>{retrying ? 'Đang thử lại…' : 'Thử lại lộ trình'}</Text>
            </TouchableOpacity>
          )}
          {routePlan.total_distance_km !== undefined && (
            <Text style={styles.routeInfoText}>
              {routePlan.road_distance_m !== undefined
                ? 'Tổng đường đi ' + roadLength(routePlan.road_distance_m)
                : 'Tổng đường chim bay khoảng ' + Number(routePlan.total_distance_km).toFixed(2) + ' km'}
            </Text>
          )}
          {(routePlan.route_source === 'osrm' || routePlan.ordering === 'road_tsp') && (
            <Text style={styles.routeInfoText} accessibilityRole="link"
              onPress={() => Linking.openURL('https://www.openstreetmap.org/copyright').catch(() => {})}>
              © OpenStreetMap contributors
            </Text>
          )}
          <TouchableOpacity
            style={[styles.cancelNavButton, { position: 'relative', marginTop: 12, alignSelf: 'center' }]}
            onPress={cancelNavigation}
          >
            <Text style={styles.cancelNavButtonText}>✕ Hủy Lộ Trình</Text>
          </TouchableOpacity>
        </View>
      )}

      <TouchableOpacity style={[styles.hamburger, { top: hamburgerTop, left: searchLeft }]} onPress={openMenu}>
        <View style={styles.hbLine} />
        <View style={styles.hbLine} />
        <View style={styles.hbLine} />
      </TouchableOpacity>

      {menuVisible && (
        <>
          <View style={styles.overlay} pointerEvents="none" />
          <Animated.View style={[styles.panel, { transform: [{ translateX: animX }] }]}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Bộ lọc</Text>
              <TouchableOpacity onPress={closeMenu} style={styles.closeBtn}>
                <Text style={styles.closeTxt}>✕</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator>
              <TouchableOpacity style={styles.row} onPress={toggleAll}>
                <View style={[styles.checkbox, chkAll && styles.checkboxChecked]}>
                  {chkAll && <Text style={styles.checkMark}>✓</Text>}
                </View>
                <Text style={styles.rowText}>Tất cả</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.row} onPress={toggleDry}>
                <View style={[styles.checkbox, chkDry && styles.checkboxChecked]}>
                  {chkDry && <Text style={styles.checkMark}>✓</Text>}
                </View>
                <Text style={styles.rowText}>Món Khô (Dry)</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.row} onPress={toggleSoup}>
                <View style={[styles.checkbox, chkSoup && styles.checkboxChecked]}>
                  {chkSoup && <Text style={styles.checkMark}>✓</Text>}
                </View>
                <Text style={styles.rowText}>Món Nước (Soup)</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.row} onPress={toggleVegetarian}>
                <View style={[styles.checkbox, chkVegetarian && styles.checkboxChecked]}>
                  {chkVegetarian && <Text style={styles.checkMark}>✓</Text>}
                </View>
                <Text style={styles.rowText}>Món Chay (Vegetarian)</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.row} onPress={toggleSalty}>
                <View style={[styles.checkbox, chkSalty && styles.checkboxChecked]}>
                  {chkSalty && <Text style={styles.checkMark}>✓</Text>}
                </View>
                <Text style={styles.rowText}>Món Mặn (Salty)</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.row} onPress={toggleSeafood}>
                <View style={[styles.checkbox, chkSeafood && styles.checkboxChecked]}>
                  {chkSeafood && <Text style={styles.checkMark}>✓</Text>}
                </View>
                <Text style={styles.rowText}>Hải Sản (Seafood)</Text>
              </TouchableOpacity>
            </ScrollView>
          </Animated.View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: { flex: 1 },

  loading: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  hamburger: {
    position: 'absolute',
    top: 46,
    left: 12,
    zIndex: 20,
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 8,
    elevation: 6,
  },
  hbLine: {
    width: 20,
    height: 2,
    backgroundColor: '#333',
    marginVertical: 2,
  },

  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.18)',
    zIndex: 25,
  },

  panel: {
    position: 'absolute',
    left: 0,
    top: 96,
    bottom: 0,
    width: '50%',
    backgroundColor: '#fff',
    paddingVertical: 10,
    paddingHorizontal: 12,
    elevation: 8,
    zIndex: 30,
    borderTopRightRadius: 12,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
  },
  panelTitle: { fontSize: 14, fontWeight: '700', marginBottom: 10 },
  closeBtn: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  closeTxt: { fontSize: 18, color: '#333' },

  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  rowText: { marginLeft: 10, fontSize: 13, flexShrink: 1 },

  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: '#666',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  checkboxChecked: { backgroundColor: '#2ecc71', borderColor: '#2ecc71' },
  checkMark: { color: '#fff', fontWeight: '700' },

  calloutContainer: {
    padding: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
    minWidth: 200,
    paddingVertical: 8,
  },
  calloutTitle: { fontSize: 14, fontWeight: '700', marginBottom: 4, color: '#333' },
  calloutAddress: { fontSize: 12, color: '#666', marginBottom: 6 },
  calloutTapHint: { fontSize: 11, color: '#2196F3', fontWeight: '600', fontStyle: 'italic' },
  calloutDistance: { fontSize: 11, color: '#2ecc71', marginBottom: 4, fontWeight: '500' },
  calloutRating: { fontSize: 11, color: '#FF9500', marginBottom: 4, fontWeight: '500' },

  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  loadingText: { marginTop: 10, fontSize: 14, color: '#fff', fontWeight: '600' },

  searchHereButton: {
    position: 'absolute',
    bottom: 160,
    alignSelf: 'center',
    backgroundColor: '#2196F3',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    elevation: 5,
    zIndex: 50,
  },
  searchHereText: { color: '#fff', fontSize: 14, fontWeight: '700' },

  resetLocationButton: {
    position: 'absolute',
    bottom: 100,
    alignSelf: 'center',
    backgroundColor: '#FF9500',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 25,
    elevation: 5,
    zIndex: 50,
  },
  resetLocationText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  cancelNavButton: {
    position: 'absolute',
    bottom: 20,
    alignSelf: 'center',
    backgroundColor: '#FF3B30',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
    elevation: 5,
    zIndex: 50,
  },
  cancelNavButtonText: { color: '#fff', fontSize: 14, fontWeight: '700', textAlign: 'center' },

  stopNumber: {
    width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: '#fff',
    backgroundColor: '#FF6347', alignItems: 'center', justifyContent: 'center',
  },
  stopNumberText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  stopRow: { flexDirection: 'row', alignItems: 'center' },
  stopName: { flex: 1, marginRight: 8 },
  routeInfoPanel: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    elevation: 5,
    zIndex: 50,
  },
  routeInfoTitle: { fontSize: 16, fontWeight: '700', color: '#333', marginBottom: 8 },
  routeInfoText: { fontSize: 13, color: '#666', marginBottom: 4 },
});
