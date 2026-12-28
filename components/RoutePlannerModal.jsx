import { allowRoads, confirmShare } from '../services/street';
import { IS_LOCAL, IS_MAIN_DEMO } from '../services/apiConfig';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from '../services/location';
import { useAuth } from '../context/AuthContext';
import {errorText} from '../services/reliability';
import {readRoutePlan} from '../utils/routePlan';
import { chatbotAPI } from '../services/flaskApi';

const RoutePlannerModal = ({ visible, onClose, onRouteCreated }) => {
  const { demo, user } = useAuth();
  const routes = demo || chatbotAPI;
  const [favorites, setFavorites] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const generation = useRef(0);
  const submitting = useRef(false);
  const invalidate = useCallback(() => { generation.current++; }, []);
  function close() {
    invalidate();
    onClose();
  }

  const loadFavorites = useCallback(async () => {
    const id = ++generation.current;
    submitting.current = false;
    setCreating(false);
    setSelectedIds([]);
    setFavorites([]);
    setLoading(true);
    try {
      const response = await routes.getFavoritesForRoute();
      if (id === generation.current) setFavorites(response?.favorites || []);
    } catch (error) {
      if (id === generation.current) Alert.alert('Lỗi', errorText(error,'Không thể tải danh sách yêu thích'));
    } finally {
      if (id === generation.current) setLoading(false);
    }
  }, [routes]);

  useEffect(() => {
    if (visible) loadFavorites();
    return invalidate;
  }, [visible, user?.uid, user?.favorites, loadFavorites, invalidate]);

  const toggleSelection = (restaurantId) => {
    
    if (submitting.current) return;
    if (IS_LOCAL && !selectedIds.includes(restaurantId) && selectedIds.length >= 5) {
      Alert.alert('Lộ trình', 'Chọn tối đa 5 quán mỗi lần.');
      return;
    }
    setSelectedIds((prev) => {
      const newSelection = prev.includes(restaurantId)
        ? prev.filter((id) => id !== restaurantId)
        : [...prev, restaurantId];
      
      return newSelection;
    });
  };

  const handleCreateRoute = async () => {
    if (selectedIds.length < 2) {
      Alert.alert('Thông báo', 'Vui lòng chọn ít nhất 2 quán để tạo lộ trình');
      return;
    }

    if (submitting.current) return;
    const id = generation.current;
    submitting.current = true;
    try {
      setCreating(true);
      
      let userLocation = null;
      if (!demo && !IS_MAIN_DEMO) {
        userLocation = await Location.routeOrigin();
        if (id !== generation.current) return;
        while (IS_LOCAL && !userLocation) {
          const first = favorites.find(item => (item.restaurant_id || item.id) === selectedIds[0]);
          const choice = await new Promise(resolve => Alert.alert(
            'Chưa lấy được vị trí của bạn',
            'Kiểm tra quyền vị trí chính xác của Expo Go rồi thử lại. Bạn cũng có thể bắt đầu tại ' +
              (first?.name || 'quán đầu tiên đã chọn') + '.',
            [
              {text:'Quay lại', style:'cancel', onPress:() => resolve('cancel')},
              {text:'Đi từ quán đầu', onPress:() => resolve('first')},
              {text:'Thử lại GPS', onPress:() => resolve('retry')},
            ],
            {cancelable:false}
          ));
          if (id !== generation.current || choice === 'cancel') return;
          if (choice === 'first') break;
          userLocation = await Location.routeOrigin();
          if (id !== generation.current) return;
        }
      }
      const external = IS_LOCAL && await allowRoads(!!userLocation, () => id === generation.current);
      if (id !== generation.current) return;
      let routeData = IS_LOCAL
        ? await routes.createRoute(selectedIds, userLocation, {external})
        : await routes.createRoute(selectedIds, userLocation);
      if (id !== generation.current) return;
      
      if (IS_LOCAL && !external && routeData.can_request_matrix === true) {
        const share = await confirmShare('Dùng TomTom cho tuyến này?',
          'Bản đồ trên laptop chưa tính được tuyến. Gửi ' +
          (userLocation ? 'vị trí của bạn và ' : '') +
          'tọa độ các quán cho TomTom để so sánh khoảng cách và vẽ đường? Mỗi lần dùng một lượt Matrix và tối đa một lượt chỉ đường.');
        if (id !== generation.current) return;
        if (share) {
          routeData = await routes.createRoute(selectedIds, userLocation, {external:true, matrix:true});
          if (id !== generation.current) return;
        }
      }
      // Truyền dữ liệu route về parent component
      readRoutePlan(routeData);
      onRouteCreated(routeData);
      close();
    } catch (error) {
      if (id !== generation.current) return;
      Alert.alert('Lỗi', errorText(error, error.isAxiosError ? 'Không thể tạo lộ trình' : error.message || 'Không thể tạo lộ trình'));
    } finally {
      if (id === generation.current) {
        submitting.current = false;
        setCreating(false);
      }
    }
  };

  const renderRestaurantItem = ({ item }) => {
    const restaurantId = item.restaurant_id || item.id; // Fallback to item.id
    const isSelected = selectedIds.includes(restaurantId);
    
    
    return (
      <TouchableOpacity
        style={[styles.restaurantItem, isSelected && styles.selectedItem]}
        onPress={() => {
          toggleSelection(restaurantId);
        }}
      >
        <View style={styles.checkboxContainer}>
          <View style={[styles.checkbox, isSelected && styles.checkedBox]}>
            {isSelected && <Ionicons name="checkmark" size={16} color="#fff" />}
          </View>
        </View>

        {item.image_url ? (
          <Image source={{ uri: item.image_url }} style={styles.restaurantImage} />
        ) : (
          <Ionicons name="restaurant-outline" size={25} color="#175143" />
        )}

        <View style={styles.restaurantInfo}>
          <Text style={styles.restaurantName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.restaurantAddress} numberOfLines={1}>
            {item.address}
          </Text>
          <View style={styles.ratingContainer}>
            <Ionicons name="star" size={14} color="#FFD700" />
            <Text style={styles.ratingText}>{item.rating || '0.0'}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={close}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Tạo Lộ Trình</Text>
            <View style={styles.headerButtons}>
              <TouchableOpacity 
                accessibilityLabel="Tải lại" onPress={loadFavorites}
                style={styles.refreshButton}
                disabled={loading || creating}
              >
                <Ionicons name="refresh" size={24} color={loading ? "#ccc" : "#FF6347"} />
              </TouchableOpacity>
              <TouchableOpacity accessibilityLabel="Đóng" onPress={close}>
                <Ionicons name="close" size={28} color="#333" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Subtitle */}
          <Text style={styles.subtitle}>
             {IS_LOCAL ? 'Chọn 2–5 quán. FoodApp sẽ tìm thứ tự ghé có tổng quãng đường ngắn nhất.' : 'Chọn ít nhất 2 quán để tạo lộ trình tối ưu'}
          </Text>

          {/* Selection Counter */}
          <View style={styles.counterContainer}>
            <Text style={styles.counterText}>
              Đã chọn: {selectedIds.length} quán
            </Text>
          </View>

          {/* Restaurant List */}
          {loading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#FF6347" />
              <Text style={styles.loadingText}>Đang tải...</Text>
            </View>
          ) : favorites.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="heart-dislike-outline" size={64} color="#ccc" />
              <Text style={styles.emptyText}>Chưa có quán yêu thích</Text>
              <Text style={styles.emptySubtext}>
                Hãy thêm quán vào danh sách yêu thích để tạo lộ trình
              </Text>
            </View>
          ) : (
            <FlatList
              data={favorites}
              renderItem={renderRestaurantItem}
              keyExtractor={(item, index) => String(item.restaurant_id || item.id || `restaurant-${index}`)}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              extraData={selectedIds}
            />
          )}

          {/* Create Route Button */}
          <TouchableOpacity
            style={[
              styles.createButton,
              (selectedIds.length < 2 || creating) && styles.createButtonDisabled,
            ]}
            accessibilityRole="button"
            accessibilityLabel="Tạo lộ trình đã chọn"
            onPress={handleCreateRoute}
            disabled={selectedIds.length < 2 || creating}
          >
            {creating ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Ionicons name="navigate" size={20} color="#fff" />
                <Text style={styles.createButtonText}>Tạo Lộ Trình</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 30,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#333',
  },
  headerButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  refreshButton: {
    padding: 4,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginBottom: 15,
  },
  counterContainer: {
    backgroundColor: '#FFF4F4',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 15,
  },
  counterText: {
    fontSize: 14,
    color: '#FF6347',
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    color: '#666',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#999',
    marginTop: 15,
  },
  emptySubtext: {
    fontSize: 13,
    color: '#bbb',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 40,
  },
  listContent: {
    paddingBottom: 10,
  },
  restaurantItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9F9F9',
    borderRadius: 12,
    padding: 12,
    marginBottom: 10,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  selectedItem: {
    backgroundColor: '#FFF4F4',
    borderColor: '#FF6347',
  },
  checkboxContainer: {
    marginRight: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#ddd',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkedBox: {
    backgroundColor: '#FF6347',
    borderColor: '#FF6347',
  },
  restaurantImage: {
    width: 60,
    height: 60,
    borderRadius: 8,
    marginRight: 12,
  },
  restaurantInfo: {
    flex: 1,
  },
  restaurantName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  restaurantAddress: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratingText: {
    fontSize: 12,
    color: '#666',
    marginLeft: 4,
  },
  createButton: {
    backgroundColor: '#FF6347',
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: 12,
    marginTop: 15,
  },
  createButtonDisabled: {
    backgroundColor: '#ccc',
  },
  createButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
    marginLeft: 8,
  },
});

export default RoutePlannerModal;
