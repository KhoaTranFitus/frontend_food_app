// screens/HomeScreen.jsx
import React, { useEffect, useState, useRef } from "react";
import Animated from "react-native-reanimated";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import { errorText } from '../services/reliability';
import BannerCarousel from "../components/BannerCarousel";
import { IS_LOCAL } from "../services/apiConfig";
import restaurants from "../data/restaurants.json";

// ⭐️ SỬA IMPORT ⭐️
import { restaurantAPI } from "../services/flaskApi"; // ⬅️ THÊM IMPORT NÀY
// XÓA: import { searchNearbyPlaces } from "../services/tomtomApi"; 
// XÓA: import { normalizeResults, PROVINCES, searchByProvince, searchByQuery } from "../services/homeService"; 
import { SafeAreaView } from "react-native-safe-area-context";
import HomeHeader from "../components/HomeHeader";
import FilterDropdown from "../components/FilterDropdown";
import CategorySection from "../components/CategorySection";
import MapSection from "../components/MapSection";
import NearbyList from "../components/NearbyList";
// Giữ import này để sử dụng nếu cần
// ⭐️ UPDATED IMPORTS ⭐️
import {
  searchRestaurants,
  getSearchLocation,
  getUserLocation,
} from "../services/homeService";
import { useHeaderAnimation } from "../hooks/useHeaderAnimation";

// NEW: Define province constants for state management (from FilterDropdown)
const ALL_PROVINCES = [
  { id: 'near_me', label: 'Gần tôi' },
  // ===== THÀNH PHỐ LỚN =====
  { id: 'Ho Chi Minh', label: 'TP Hồ Chí Minh' },
  { id: 'Ha Noi', label: 'Hà Nội' },
  { id: 'Da Nang', label: 'Đà Nẵng' },
  { id: 'Hai Phong', label: 'Hải Phòng' },
  { id: 'Can Tho', label: 'Cần Thơ' },

  // ===== ĐIỂM DU LỊCH NỔI BẬT =====
  { id: 'Lam Dong', label: 'Lâm Đồng' },
  { id: 'Khanh Hoa', label: 'Khánh Hòa' },
  { id: 'Binh Dinh', label: 'Bình Định' },
  { id: 'Quang Ninh', label: 'Quảng Ninh' },
  { id: 'Thua Thien Hue', label: 'Thừa Thiên Huế' },
  { id: 'Quang Binh', label: 'Quảng Bình' },
  { id: 'Ninh Binh', label: 'Ninh Bình' },
  { id: 'Phu Yen', label: 'Phú Yên' },
  { id: 'Ba Ria Vung Tau', label: 'Bà Rịa - Vũng Tàu' },
  { id: 'Kien Giang', label: 'Kiên Giang' },
  { id: 'Quang Nam', label: 'Quảng Nam' },

  // ===== DANH SÁCH CÒN LẠI (A → Z) =====
  { id: 'An Giang', label: 'An Giang' },
  { id: 'Bac Giang', label: 'Bắc Giang' },
  { id: 'Bac Kan', label: 'Bắc Kạn' },
  { id: 'Bac Lieu', label: 'Bạc Liêu' },
  { id: 'Bac Ninh', label: 'Bắc Ninh' },
  { id: 'Ben Tre', label: 'Bến Tre' },
  { id: 'Binh Duong', label: 'Bình Dương' },
  { id: 'Binh Phuoc', label: 'Bình Phước' },
  { id: 'Binh Thuan', label: 'Bình Thuận' },
  { id: 'Ca Mau', label: 'Cà Mau' },
  { id: 'Cao Bang', label: 'Cao Bằng' },
  { id: 'Dak Lak', label: 'Đắk Lắk' },
  { id: 'Dak Nong', label: 'Đắk Nông' },
  { id: 'Dien Bien', label: 'Điện Biên' },
  { id: 'Dong Nai', label: 'Đồng Nai' },
  { id: 'Dong Thap', label: 'Đồng Tháp' },
  { id: 'Gia Lai', label: 'Gia Lai' },
  { id: 'Ha Giang', label: 'Hà Giang' },
  { id: 'Ha Nam', label: 'Hà Nam' },
  { id: 'Ha Tinh', label: 'Hà Tĩnh' },
  { id: 'Hau Giang', label: 'Hậu Giang' },
  { id: 'Hoa Binh', label: 'Hòa Bình' },
  { id: 'Hung Yen', label: 'Hưng Yên' },
  { id: 'Kon Tum', label: 'Kon Tum' },
  { id: 'Lang Son', label: 'Lạng Sơn' },
  { id: 'Lao Cai', label: 'Lào Cai' },
  { id: 'Long An', label: 'Long An' },
  { id: 'Nam Dinh', label: 'Nam Định' },
  { id: 'Nghe An', label: 'Nghệ An' },
  { id: 'Ninh Thuan', label: 'Ninh Thuận' },
  { id: 'Phu Tho', label: 'Phú Thọ' },
  { id: 'Quang Ngai', label: 'Quảng Ngãi' },
  { id: 'Quang Tri', label: 'Quảng Trị' },
  { id: 'Soc Trang', label: 'Sóc Trăng' },
  { id: 'Son La', label: 'Sơn La' },
  { id: 'Tay Ninh', label: 'Tây Ninh' },
  { id: 'Thai Binh', label: 'Thái Bình' },
  { id: 'Thai Nguyen', label: 'Thái Nguyên' },
  { id: 'Tien Giang', label: 'Tiền Giang' },
  { id: 'Tra Vinh', label: 'Trà Vinh' },
  { id: 'Tuyen Quang', label: 'Tuyên Quang' },
  { id: 'Vinh Long', label: 'Vĩnh Long' },
  { id: 'Vinh Phuc', label: 'Vĩnh Phúc' },
  { id: 'Yen Bai', label: 'Yên Bái' },
  { id: 'Thanh Hoa', label: 'Thanh Hóa' },
];

const PROVINCE_MAP = ALL_PROVINCES.reduce((acc, p) => {
  acc[p.id] = p.label;
  return acc;
}, {});

function searchFailed(error, retry) {
  Alert.alert('Tìm quán', errorText(error, 'Chưa tải được danh sách quán.'), [
    {text:'Đóng', style:'cancel'}, {text:'Thử lại', onPress:retry},
  ]);
}

export default function HomeScreen({ navigation, route }) {
  const [query, setQuery] = useState("");
  const [places, setPlaces] = useState([]);
  const [userLoc, setUserLoc] = useState(null);
  const [dropdownVisible, setDropdownVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const mapRef = useRef(null);
  const { handleScroll, headerAnimatedStyle } = useHeaderAnimation();

  // ⭐️ UPDATED: Mặc định là "Gần tôi" (near_me) ⭐️
  const [selectedProvinceId, setSelectedProvinceId] = useState("near_me");
  const [selectedProvinceName, setSelectedProvinceName] = useState("Gần tôi");
  const [searchLocation, setSearchLocation] = useState(null);
  const [searchMode, setSearchMode] = useState("nearby");
  const categories = [
    { name: "Món mặn", icon: require("../assets/beef.jpg") },
    { name: "Món nước", icon: require("../assets/monnuoc.png") },
    { name: "Món chay", icon: require("../assets/dochay.jpg") },
    { name: "Tráng miệng", icon: require("../assets/coffee.jpg") },
    { name: "Đặc sản", icon: require("../assets/dacsan.png") },
    { name: "Ăn nhẹ", icon: require("../assets/pizza.png") },
    { name: "xem thêm..." },
  ];
  const findImageFromRestaurants = (place) => {
    if (IS_LOCAL) return place?.image_url || null;
    if (!place?.name) return null;

    const placeName = place.name.toLowerCase();

    const found = restaurants.find(r => {
      const rName = r.name.toLowerCase();
      return (
        rName.includes(placeName) ||
        placeName.includes(rName)
      );
    });

    return found?.image_url || null;
  };


  const MAX_NEARBY = 10; // Số lượng mặc định hiển thị trong danh sách "Gần bạn"
  const shownPlaces = IS_LOCAL ? places.slice(0, 50) : places;
  const displayedNearby = Array.isArray(places) ? places.slice(0, MAX_NEARBY) : [];

  const generation = useRef(0);
  const activeFilters = useRef(null);

  const loadPlaces = async (text, requested, currentLocation, retryGPS = false) => {
    const ticket = ++generation.current;
    setLoading(true);
    setDropdownVisible(false);
    try {
      let location = currentLocation;
      if (requested === 'near_me' && !location && retryGPS) {
        location = await getUserLocation();
        if (ticket !== generation.current) return;
        setUserLoc(location);
      }
      const provinceId = IS_LOCAL && requested === 'near_me' && !location
        ? 'Ho Chi Minh' : requested;
      const label = PROVINCE_MAP[provinceId] || ALL_PROVINCES[0].label;
      const center = await getSearchLocation(provinceId, location);
      if (ticket !== generation.current) return;
      const filters = {query:text || '', provinceId, provinceName:label, userLoc:location};
      const rows = await searchRestaurants(filters);
      if (ticket !== generation.current) return;
      activeFilters.current = filters;
      setQuery(text);
      setSelectedProvinceId(provinceId);
      setSelectedProvinceName(label);
      setSearchMode(provinceId === 'near_me' && !text?.trim() ? 'nearby' : 'full');
      setSearchLocation(center);
      setPlaces(rows);
    } catch (error) {
      if (ticket === generation.current) {
        searchFailed(error, () => loadPlaces(text,requested,currentLocation,retryGPS));
      }
    } finally {
      if (ticket === generation.current) setLoading(false);
    }
  };

  useEffect(() => {
    loadPlaces('', 'near_me', null, true);
    const cancel = () => { generation.current++; };
    return cancel;
  }, []);

  const handleFilterSelect = id => loadPlaces(query,id,userLoc,true);
  const doSearch = text => loadPlaces(text,selectedProvinceId,userLoc);
  const handleCategoryPress = name => {
    setSelectedCategory(name);
    doSearch(name);
  };
  const category = route.params?.selectedCategory;
  useEffect(() => {
    if (!category) return;
    navigation.setParams({ selectedCategory: undefined });
    handleCategoryPress(category);
  }, [category]);

  const handleRefresh = async () => {
    if (IS_LOCAL) return loadPlaces(query, selectedProvinceId, selectedProvinceId === 'near_me' ? null : userLoc, true);
    setLoading(true);
    try {
      setPlaces(await restaurantAPI.getAllRestaurants());
    } catch (error) {
      searchFailed(error, handleRefresh);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#ff6347" />
        <Text>Đợi xíu nhoo...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: "#9a0e0eff" }}>
      <Animated.View style={headerAnimatedStyle}>
        <HomeHeader
          initialQuery={query}
          onSubmitSearch={(q) => doSearch(q)}
          onAddressSearch={IS_LOCAL ? () => navigation.navigate('Search') : undefined}
          onQueryChange={(t) => setQuery(t)}
          onOpenProfile={() => navigation.navigate("ProfileStack")}
          onOpenFilter={() => setDropdownVisible(true)}
          selectedProvinceName={selectedProvinceName}
        />
      </Animated.View>

      <FilterDropdown
        visible={dropdownVisible}
        onSelect={handleFilterSelect}
        onClose={() => setDropdownVisible(false)}
        style={{ top: 80, right: 16 }}
        provinces={ALL_PROVINCES} // Pass ALL_PROVINCES
      />

      <Pressable onPress={() => dropdownVisible && setDropdownVisible(false)} style={{ flex: 1 }} accessibilityLabel="Dismiss dropdown">
        <View style={{ flex: 1 }}>
          <ScrollView showsVerticalScrollIndicator={false} onScroll={handleScroll} scrollEventThrottle={16} refreshControl={
            <RefreshControl
              refreshing={loading}
              onRefresh={handleRefresh} // ⭐️ SỬ DỤNG HÀM REFRESH MỚI ⭐️
              //               onRefresh={async () => {
              //                 setLoading(true);
              //                 const mode = query?.trim() ? "full" : "nearby";
              //                 setSearchMode(mode);
              //                 // Use current selected province ID and userLoc for refresh
              //                 const data = await searchRestaurants({
              //                   query: query || "",
              //                   provinceId: selectedProvinceId,
              //                   provinceName: selectedProvinceName,
              //                   userLoc: userLoc,
              //                   radius: mode === "nearby" ? 2000 : null,
              //                 });
              //                 setPlaces(data);
              //                 setLoading(false);
              //               }}

              colors={["#ff6347"]}
            />
          }>
            <View style={styles.bannerWrapper}>
              <BannerCarousel />
            </View>

            <View style={styles.whiteSection}>
              {/* Category */}
              <CategorySection
                categories={categories}
                onCategoryPress={handleCategoryPress}
                selectedCategory={selectedCategory}
                onViewAllPress={() => navigation.navigate('AllCategories', { categories })}
              />

              {/* Map ⭐️ MODIFIED PROP: Pass searchLocation as centerLocation ⭐️ */}
              <MapSection
                centerLocation={searchLocation} // Tọa độ trung tâm (User hoặc Tỉnh)
                shownPlaces={shownPlaces}       // Danh sách quán ăn xung quanh
                mapRef={mapRef}
                searchMode={searchMode}
                onMarkerPress={(p) => {
                  const image_url = findImageFromRestaurants(p);

                  navigation.navigate("RestaurantDetail", {
                    item: {
                      ...p,
                      image_url,
                    },
                  });
                }}
                // Truyền thêm 2 props này để hiển thị tiêu đề marker đúng
                selectedProvinceId={selectedProvinceId}
                selectedProvinceName={selectedProvinceName}
              />

              {/* Nearby */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{IS_LOCAL && selectedProvinceId !== 'near_me' ? selectedProvinceName : 'Gần bạn'}</Text>
              </View>

              <NearbyList
                shownPlaces={displayedNearby}
                onItemPress={(item) => navigation.navigate("RestaurantDetail", { item })}
                hasMore={Array.isArray(places) && places.length > MAX_NEARBY}
                onViewMore={() => navigation.navigate('AllRestaurants', { places, userLoc, filters: IS_LOCAL ? activeFilters.current : null })}
              />

              <View style={{ height: 60 }} />
            </View>
          </ScrollView>
        </View>
      </Pressable>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    width: 60,        // nhỏ lại (từ 80–100 → 60)
    height: 60,
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 8,
    marginTop: 12,
  },
  sectionTitle: { fontSize: 18, color: "#ffffffff", fontWeight: "700" },
  seeAll: { fontSize: 14, color: "#ff6347" },
});

