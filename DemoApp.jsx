import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { DemoAuthProvider, useAuth } from './context/AuthContext';
import {readRoutePlan,routeNotice} from './utils/routePlan';
import {errorText} from './services/reliability';
import RoutePlannerModal from './components/RoutePlannerModal';

function Button({ label, onPress, disabled, secondary }) {
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.button, secondary && s.secondary, (pressed || disabled) && s.dim]}>
      <Text style={[s.buttonText, secondary && s.secondaryText]}>{label}</Text>
    </Pressable>
  );
}

function AccountPicker() {
  const { login } = useAuth();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  async function select(account) {
    setBusy(true);
    setFailed(false);
    try {
      await login(account);
    } catch (error) {
      setFailed(errorText(error,'Chưa kết nối được với FoodApp Demo. Kiểm tra mạng rồi thử lại.'));
      setBusy(false);
    }
  }
  return (
    <View style={s.picker}>
      <Text style={s.label}>FOODAPP   /   DEMO</Text>
      <Text style={s.title}>Hôm nay mình ăn gì?</Text>
      <Text style={s.body}>Chọn một hồ sơ mẫu để thử tìm quán và lập lộ trình. Ứng dụng không cần vị trí của bạn.</Text>
      <Button label="Thử với An" onPress={() => select('an')} disabled={busy} />
      <Button label="Thử với Bình" onPress={() => select('binh')} disabled={busy} secondary />
      {busy && <ActivityIndicator />}
      {failed && <Text accessibilityRole="alert" style={s.error}>
        {failed}
      </Text>}
    </View>
  );
}

export function Itinerary({ plan, retry, busy }) {
  const {markers,line}=readRoutePlan(plan);
  const notice=routeNotice(plan);
  const stops=markers.map(({id,order,name,latitude,longitude})=>({
    id,title:order+'. '+name,coordinate:{latitude,longitude},
  }));
  return (
    <View style={s.card}>
      <Text style={s.heading}>Lộ trình của bạn</Text>
      <Text style={s.body}>Đường minh họa từ dữ liệu mẫu. Không dùng để dẫn đường.</Text>
      <MapView style={s.map} initialRegion={{ ...stops[0].coordinate, latitudeDelta: 0.025, longitudeDelta: 0.025 }}>
        {stops.map(stop => <Marker key={stop.id} coordinate={stop.coordinate} title={stop.title} />)}
        {line.length>0 && <Polyline coordinates={line} strokeColor="#C74A28" strokeWidth={4} />}
      </MapView>
      <Text style={s.body}>Khoảng cách ước tính {plan.total_distance_km.toFixed(2)} km</Text>
      {!!notice && <Text style={s.error} selectable accessibilityRole="alert">{notice}</Text>}
      {!!notice && <Button label={busy?'Đang thử lại…':'Thử lại đường đi'} onPress={retry} disabled={busy} secondary />}
      {stops.map(stop => <Text key={stop.id} style={s.name}>{stop.title}</Text>)}
    </View>
  );
}

function Explore() {
  const { user, logout, demo } = useAuth();
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [visible, setVisible] = useState(false);
  const [plan, setPlan] = useState(null);
  const [tip, setTip] = useState('');
  const scroll = useRef(null);
  const pending = useRef(false);
  const retrying = useRef(false);
  const [busy, setBusy] = useState(false);
  const [suggesting,setSuggesting] = useState(false);
  const [routeError,setRouteError] = useState('');

  async function retry() {
    if (retrying.current) return;
    retrying.current=true;
    setBusy(true);
    setRouteError('');
    try {
      const next=await demo.createRoute(plan.route.map(stop=>stop.id));
      readRoutePlan(next);
      setPlan(next);
    } catch (error) {
      setRouteError(errorText(error,'Chưa thể cập nhật lộ trình.'));
    } finally {
      retrying.current=false;
      setBusy(false);
    }
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    setFailed(false);
    const timer = setTimeout(() => {
      demo.search(query.trim())
        .then(items => { if (active) setPlaces(items); })
        .catch(() => { if (active) setFailed(true); })
        .finally(() => { if (active) setLoading(false); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [query, demo]);

  async function suggest() {
    if (pending.current) return;
    pending.current=true;
    setSuggesting(true);
    try {
      setTip(await demo.suggest());
    } catch (error) {
      setTip(errorText(error,'Chưa tải được gợi ý.',true));
    } finally {
      pending.current=false;
      setSuggesting(false);
    }
  }

  return (
    <ScrollView ref={scroll} contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
      <View style={s.row}>
        <Text style={s.label}>FOODAPP   /   DEMO</Text>
        <Button label="Đổi hồ sơ" secondary onPress={logout} />
      </View>
      <Text style={s.title}>Chào {user.name}!</Text>
      <Button label="Lập tuyến từ 3 quán yêu thích" disabled={busy} onPress={() => setVisible(true)} />
      <Button label="Gợi ý mẫu" secondary disabled={suggesting} onPress={suggest} />
      {!!tip && <Text style={s.body}>{tip}</Text>}
      {plan && <Itinerary key={plan.created_at} plan={plan} retry={retry} busy={busy} />}
      {!!routeError && <Text style={s.error} accessibilityRole="alert">{routeError}</Text>}
      <Text style={s.heading}>Khám phá quán mẫu</Text>
      <TextInput style={s.input} value={query} onChangeText={setQuery} placeholder="Tìm phở, bánh mì, cơm…"
        accessibilityLabel="Tìm quán" placeholderTextColor="#63716B" clearButtonMode="while-editing" />
      {loading ? <ActivityIndicator /> : failed ? (
        <Text style={s.error}>Không tải được danh sách. Kiểm tra Wi-Fi hoặc đổi hồ sơ để đăng nhập lại.</Text>
      ) : places.length === 0 ? (
        <Text style={s.body}>Chưa có quán phù hợp. Thử từ khóa khác nhé.</Text>
      ) : places.map(place => (
        <View key={place.id} style={s.card}>
          <Text style={s.name}>{place.name}   ·   ★ {place.rating}</Text>
          <Text style={s.body}>{place.address}</Text>
        </View>
      ))}
      {visible && <RoutePlannerModal visible onClose={() => setVisible(false)}
        onRouteCreated={route => { setRouteError(''); setPlan(route); scroll.current?.scrollTo({ y: 0 }); }} />}
    </ScrollView>
  );
}

function Content() {
  const {user}=useAuth();
  return user ? <Explore key={user.uid} /> : <AccountPicker />;
}

export default function DemoApp() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={s.root}>
        <DemoAuthProvider><Content /></DemoAuthProvider>
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#FAF7EF' },
  picker: { flex: 1, padding: 26, justifyContent: 'center', gap: 18 },
  page: { padding: 20, gap: 12, paddingBottom: 48 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 34, fontWeight: '800', color: '#173D32' },
  label: { color: '#A73A1A', fontSize: 12, fontWeight: '800', letterSpacing: 1.4 },
  heading: { color: '#173D32', fontSize: 21, fontWeight: '700', marginTop: 8 },
  body: { color: '#485B54', lineHeight: 22, fontSize: 16 },
  button: { backgroundColor: '#175143', paddingVertical: 14, paddingHorizontal: 15, borderRadius: 14 },
  buttonText: { color: '#FFF', fontWeight: '700', textAlign: 'center', fontSize: 16 },
  secondary: { backgroundColor: '#E4EEE6' },
  secondaryText: { color: '#175143' },
  dim: { opacity: 0.6 },
  card: { backgroundColor: 'white', padding: 15, borderRadius: 16, gap: 7 },
  name: { color: '#183D33', fontSize: 17, fontWeight: '600' },
  error: { color: '#A02B16', lineHeight: 22 },
  map: { height: 210, borderRadius: 12 },
  input: { borderRadius: 12, backgroundColor: 'white', padding: 15, fontSize: 17, color: '#183D33' },
});
