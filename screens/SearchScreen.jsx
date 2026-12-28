import React, {useState, useEffect} from 'react';
import { Alert, View, TextInput, TouchableOpacity, Text, StyleSheet } from 'react-native';
import { IS_LOCAL } from '../services/apiConfig';
import { findAddress } from '../services/street';
import { errorText } from '../services/reliability';
import MapView, { Marker } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from '../services/location';
import { searchAddress } from '../services/tomtomApi.jsx';

export default function SearchScreen({navigation}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [userLoc, setUserLoc] = useState(null);

  const generation = React.useRef(0);
  const pending = React.useRef(null);
  const map = React.useRef(null);
  useEffect(()=>{
    let mounted = true;
    (async ()=>{
      try {
        const {status} = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted' || !mounted) return;
        const loc = await Location.getCurrentPositionAsync({accuracy: Location.Accuracy.High});
        if (mounted) setUserLoc({latitude: loc.coords.latitude, longitude: loc.coords.longitude});
      } catch { /* Address lookup works without GPS. */ }
    })();
    const invalidate = ()=>{mounted=false; generation.current++;};
    return invalidate;
  },[]);

  const change = value => {
    generation.current++;
    pending.current = null;
    setQuery(value);
    setResults([]);
  };

  const handleSearch = async ()=>{
    const value = query.trim();
    if (pending.current === value || !value) return;
    if (value.length > 150) return Alert.alert('Tìm địa chỉ','Vui lòng nhập tối đa 150 ký tự.');
    const ticket = ++generation.current;
    const active = () => ticket === generation.current;
    pending.current = value;
    try {
      const rows = IS_LOCAL ? await findAddress(value, active) : await searchAddress(value);
      if (!active()) return;
      setResults(rows);
      if (!rows.length) return Alert.alert('Tìm địa chỉ', 'Chưa có kết quả phù hợp.');
      const points = rows.map(r => ({latitude:r.position.lat,longitude:r.position.lon}));
      if (points.length === 1) map.current?.animateToRegion({...points[0],latitudeDelta:0.02,longitudeDelta:0.02});
      else map.current?.fitToCoordinates(points,{edgePadding:{top:55,left:45,bottom:55,right:45},animated:true});
    } catch (error) {
      if (active()) Alert.alert('Tìm địa chỉ', errorText(error,'Không thể tìm lúc này.'));
    } finally {
      if (active()) pending.current = null;
    }
  };

  return (
    <SafeAreaView style={{flex:1}}>
      <View style={{padding:12}}>
        <TextInput placeholder={IS_LOCAL ? "Tìm địa chỉ, tên quán..." : "Tìm nhà hàng, ẩm thực..."} value={query} onChangeText={change} onSubmitEditing={handleSearch} style={styles.input} />
        <TouchableOpacity style={styles.btn} onPress={handleSearch}><Text style={{color:'#fff'}}>Tìm</Text></TouchableOpacity>
      </View>
      <MapView ref={map} style={{flex:1}} initialRegion={{latitude:userLoc?.latitude||10.776530, longitude:userLoc?.longitude||106.700981, latitudeDelta:0.08, longitudeDelta:0.08}}>
        {userLoc && <Marker coordinate={userLoc} title="Bạn" />}
        {results.map((r, idx)=>(<Marker key={r.id || idx} onCalloutPress={IS_LOCAL && r.id ? () => navigation.navigate('RestaurantDetail',{item:r}) : undefined} coordinate={{latitude:r.position.lat, longitude:r.position.lon}} title={r.poi?.name || r.address.freeformAddress} />))}
      </MapView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  input:{backgroundColor:'#fff',padding:12,borderRadius:10,marginBottom:8,elevation:2},
  btn:{backgroundColor:'#d32f2f',padding:12,alignItems:'center',borderRadius:10}
});
