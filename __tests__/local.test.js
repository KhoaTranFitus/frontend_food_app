import React from 'react';
import {Alert} from 'react-native';
import {readRoutePlan} from '../utils/routePlan';
import {forgetLocation} from '../services/location';
import {act,fireEvent,render,screen,waitFor,within} from '@testing-library/react-native';
import axios from 'axios';
import device from '@react-native-async-storage/async-storage';
import * as gps from 'expo-location';
import * as secure from 'expo-secure-store';
import {AuthContext,AuthProvider} from '../context/AuthContext';
import api,{authAPI,favoriteAPI,userAPI} from '../services/flaskApi';
import {getUserLocation,searchRestaurants} from '../services/homeService';
import Chat from '../screens/ChatBotScreen';
import Search from '../screens/SearchScreen';
import Home from '../screens/HomeScreen';
import MapScreen from '../screens/MapScreen';
import Detail from '../screens/RestaurantDetailScreen';
import Verify from '../screens/VerifyScreen';
import Login from '../screens/LoginScreen';

jest.mock('../services/apiConfig',()=>({IS_MAIN_DEMO:false,IS_LOCAL:true,API_BASE_URL:'http://127.0.0.1:15536/api'}));
jest.mock('expo-secure-store',()=>({
  getItemAsync:jest.fn(),setItemAsync:jest.fn(),deleteItemAsync:jest.fn(),
}));
const mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({
  useNavigation:()=>({navigate:mockNavigate}),
  useRoute:()=>({params:{email:'an@demo.test',mode:'reset_password'}}),
}));
jest.mock('../data/restaurants.json',()=>[],{virtual:true});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null,Feather:()=>null,MaterialIcons:()=>null}));
jest.mock('react-native-safe-area-context',()=>({SafeAreaView:'View',SafeAreaProvider:'View',useSafeAreaInsets:()=>({top:0,bottom:0})}));
jest.mock('react-native-gesture-handler',()=>({GestureHandlerRootView:'View'}));
jest.mock('react-native-maps',()=>({__esModule:true,default:require('react').forwardRef((props,ref)=>{
  require('react').useImperativeHandle(ref,()=>({animateToRegion:jest.fn(),fitToCoordinates:jest.fn()}));
  return require('react').createElement('View',{},props.children);
}),Circle:'View',Callout:'View',Marker:'View',Polyline:'View'}));
jest.mock('react-native-reanimated',()=>({__esModule:true,default:require('react-native').Animated,
  useSharedValue:value=>({value}),useAnimatedStyle:f=>f(),withTiming:value=>value,
  FadeInUp:{delay:()=>({duration:()=>null})}}));

const place={id:'place_36',name:'Quán thử',image_url:'https://example.test/a.jpg',lat:10.77,lon:106.7,
  position:{lat:10.77,lon:106.7},address:'TP Hồ Chí Minh',open_hours:'08–18',rating:4.2};
const user={uid:'local-user',email:'an@demo.test',name:'An',favorites:[]};
let adapter,requests,token;
const original=api.defaults.adapter;
beforeEach(()=>{
  forgetLocation();
  token=null;
  requests=[];
  gps.requestForegroundPermissionsAsync.mockResolvedValue({status:'denied'});
  secure.getItemAsync.mockImplementation(async()=>token);
  secure.setItemAsync.mockImplementation(async(_,value)=>{token=value;});
  secure.deleteItemAsync.mockImplementation(async()=>{token=null;});
  jest.spyOn(axios,'get').mockResolvedValue({data:{mode:'local',status:'ready'}});
  adapter=jest.fn(async config=>{
    requests.push([config.url,JSON.parse(config.data||'{}'),config.headers.Authorization]);
    const data={
      '/login':{user,token:'local-example'},'/logout':{},'/profile':{user},
      '/verify':{reset_ticket:'ticket'},'/search':{places:[place]},
      '/map/filter':{success:true,places:[place]},
      '/favorite/toggle-restaurant':{favorites:[place.id]},
      '/foods/restaurant/place_36':{menu:[]},'/reviews/restaurant/place_36':{reviews:[]},
    }[config.url];
    if(!data) throw new Error('Unexpected '+config.url);
    return {status:200,config,data};
  });
  api.defaults.adapter=adapter;
});
afterEach(()=>{api.defaults.adapter=original;jest.restoreAllMocks();});

test('rejects the wrong server mode before sending any credentials',async()=>{
  axios.get.mockResolvedValueOnce({data:{status:'ready',mode:'live'}});
  await expect(authAPI.login(user.email,'example')).rejects.toBeDefined();
  expect(adapter).not.toHaveBeenCalled();
  expect(secure.setItemAsync).not.toHaveBeenCalled();
});
test('LOGIN keeps only the local opaque session in secure storage and reloads profile',async()=>{
  render(<AuthProvider><Login/></AuthProvider>);
  fireEvent.changeText(screen.getByPlaceholderText('Email'),user.email);
  fireEvent.changeText(screen.getByPlaceholderText('Password'),'example');
  await act(async()=>fireEvent.press(screen.getByRole('button',{name:'LOGIN'})));
  await waitFor(()=>expect(requests.some(([url])=>url==='/profile')).toBe(true));
  expect(secure.setItemAsync).toHaveBeenCalledTimes(1);
  expect(secure.setItemAsync).toHaveBeenCalledWith('foodapp.local36.session','local-example');
  expect(await userAPI.getProfile()).toEqual(user);
  expect(requests.at(-1)[2]).toBe('Bearer local-example');
  expect(device.getItem).not.toHaveBeenCalled();
  expect(device.setItem).not.toHaveBeenCalled();
  await authAPI.logout();
  expect(token).toBeNull();
});
test('reset OTP goes to the right purpose and only passes the single-use ticket onward',async()=>{
  render(<Verify/>);
  fireEvent.changeText(screen.getByPlaceholderText('Nhập mã OTP 6 chữ số'),'123456');
  fireEvent.press(screen.getByText('XÁC THỰC'));
  await waitFor(()=>expect(mockNavigate).toHaveBeenCalledWith('ChangePassword',{email:user.email,code:'ticket'}));
  expect(requests[0][1].purpose).toBe('reset');
});
test('Home on denied GPS labels the selected city and passes the original restaurant ID and hours',async()=>{
  render(<Home navigation={{navigate:mockNavigate}} route={{}}/>);
  await screen.findAllByText(place.name);
  expect(requests[0][1].province).toBe('Ho Chi Minh');
  expect(gps.getCurrentPositionAsync).not.toHaveBeenCalled();
  expect(await searchRestaurants({query:'Phở',provinceId:'Ha Noi',offset:60})).toEqual([
    expect.objectContaining({id:place.id,image_url:place.image_url,open_hours:place.open_hours}),
  ]);
  expect(requests.at(-1)[1]).toMatchObject({province:'Ha Noi',offset:60,limit:60});
});
test('Map on denied GPS loads selectable markers from the signed-in client',async()=>{
  token='local-map';
  render(<MapScreen navigation={{setParams:jest.fn()}} route={{}}/>);
  await screen.findByText(place.name);
  expect(requests[0]).toEqual(['/map/filter',expect.objectContaining({categories:[1,2,3,4,5]}),'Bearer local-map']);
});
test('GPS uses device coordinates for near-me and does not invent a location on failure',async()=>{
  gps.requestForegroundPermissionsAsync.mockResolvedValue({status:'granted'});
  gps.getCurrentPositionAsync.mockResolvedValueOnce({coords:{latitude:12.7,longitude:108.1}});
  const userLoc=await getUserLocation();
  await searchRestaurants({userLoc,query:'pho',provinceId:'near_me'});
  expect(requests[0][1]).toMatchObject({lat:12.7,lon:108.1,province:'',radius:5000});
  gps.getCurrentPositionAsync.mockRejectedValueOnce(new Error('No fix'));
  expect(await getUserLocation()).toBeNull();
});
test('no menu still shows reviews and the existing details layout',async()=>{
  render(<AuthContext.Provider value={{user,updateUser:jest.fn()}}>
    <Detail navigation={{navigate:mockNavigate}} route={{params:{item:place}}}/>
  </AuthContext.Provider>);
  await screen.findByText('Quán chưa cập nhật thực đơn.');
  expect(screen.getByText(place.name)).toBeTruthy();
  expect(requests.some(([url])=>url.startsWith('/reviews/'))).toBe(true);
  expect((await favoriteAPI.toggleRestaurantFavorite(place.id,true)).favorites).toEqual([place.id]);
  expect(requests.at(-1)[1]).toEqual({restaurant_id:place.id,favorite:true});
});

function useEF(flags={}, offerMatrix=false) {
  token='local-ef';
  mockNavigate.mockClear();
  const replies=[];
  api.defaults.adapter=async config=>{
    const data=JSON.parse(config.data || '{}');
    requests.push([config.url,data,config.headers.Authorization,config.headers['X-FoodApp-Contract']]);
    const body={
      '/search': {places:[place]},
      '/features':{routing:false,search:false,ai:false,...flags},
      '/map/address':{results:[{...place,poi:{name:place.name}}]},
      '/chatbot/favorites-for-route':{favorites:[place,{...place,name:'Quán khác',id:'place_2'}]},
      '/chatbot/create-route':{can_request_matrix:offerMatrix && !data.external,route:[place,{...place,name:'Quán khác',id:'place_2'}].map((p,i)=>({
        ...p,order:i+1,distance_from_previous:i,coordinates:p.position,
      })),total_segments:1,missing_segments:1,route_status:'unavailable',distance_estimated:true,
      has_origin:false,total_stops:2,total_distance_km:1,route_coordinates:[]},
      '/chat':{conversation_id:'thread',context:{topic:'pho'},intro:'Tra cứu FoodApp',recommendations:[{item:place,detail:'Dữ liệu thử'}]},
    }[config.url];
    if(!body)throw Error(config.url);
    if(config.url==='/chat' && replies.length)await replies.shift();
    return {status:200,config,data:body};
  };
  return replies;
}
function chat(actor=user) {
  return <AuthContext.Provider value={{user:actor}}><Chat/></AuthContext.Provider>;
}
const submit=async q=>{
  fireEvent.changeText(screen.getByPlaceholderText(/Hỏi gì/),q);
  await act(async()=>fireEvent.press(screen.getByLabelText('Gửi tin nhắn')));
};
test('long press keeps food search and opens the existing Search route',async()=>{
  useEF();
  render(<Home navigation={{navigate:mockNavigate}} route={{}}/>);
  await screen.findAllByText(place.name);
  fireEvent(screen.getByLabelText('Tìm món'),'longPress');
  expect(mockNavigate).toHaveBeenCalledWith('Search');
});
test('address lookup never sends on typing and opens the right branch',async()=>{
  useEF();
  render(<Search navigation={{navigate:mockNavigate}}/>);
  fireEvent.changeText(screen.getByPlaceholderText(/Tìm địa chỉ/),'Sư Vạn Hạnh');
  expect(requests).toHaveLength(0);
  await act(async()=>fireEvent.press(screen.getByText('Tìm')));
  expect(requests[0]).toEqual(['/map/address',{query:'Sư Vạn Hạnh',external:false},'Bearer local-ef',undefined]);
  const marker=screen.UNSAFE_getByProps({title:place.name});
  fireEvent(marker,'calloutPress');
  expect(mockNavigate).toHaveBeenCalledWith('RestaurantDetail',{item:expect.objectContaining({id:place.id})});
});
test.each(['Gợi ý quán phở','Pizza ngon ở đâu','Nhà hàng sushi','Quán cơm gần Hcmus'])('quick suggestion sends exactly %s',async q=>{
  useEF();
  render(chat());
  await act(async()=>fireEvent.press(screen.getByText(q)));
  expect(requests.at(-1)[1]).toMatchObject({message:q,external:false,context:null});
});
test('EF-16 and EF-17 clear and account change discard all chat context',async()=>{
  useEF();
  const view=render(chat());
  await submit('phở');
  await submit('Rẻ hơn');
  expect(requests.at(-1)[1]).toMatchObject({context:{topic:'pho'},conversation_id:'thread'});
  fireEvent.press(screen.getByLabelText('Xóa cuộc trò chuyện'));
  await submit('thử lại');
  expect(requests.at(-1)[1]).toMatchObject({context:null,conversation_id:null});
  view.rerender(chat({...user,uid:'other'}));
  expect(screen.queryByText('thử lại')).toBeNull();
  await submit('đổi tên');
  expect(requests.at(-1)[1]).toMatchObject({context:null,conversation_id:null});
});
test('EF-18 late response cannot return after stop or clear',async()=>{
  const queue=useEF();
  render(chat());
  for(const label of ['Dừng gửi','Xóa cuộc trò chuyện']) {
    let done;
    queue.push(new Promise(r=>{done=r;}));
    fireEvent.changeText(screen.getByPlaceholderText(/Hỏi gì/),'phở');
    await act(async()=>{fireEvent.press(screen.getByLabelText('Gửi tin nhắn'));});
    await waitFor(()=>expect(requests.at(-1)[0]).toBe('/chat'));
    fireEvent.press(screen.getByLabelText(label));
    await act(async()=>done());
    expect(screen.queryByText(place.name)).toBeNull();
  }
});
test('EF-19 opens exactly the catalog restaurant from the answer',async()=>{
  useEF();
  render(chat());
  await submit('phở');
  fireEvent.press(await screen.findByText(place.name));
  expect(mockNavigate).toHaveBeenCalledWith('HomeStack',{screen:'RestaurantDetail',params:{item:place}});
});
test('EF-20 Chat to Map works without GPS or model, preserving contract v2',async()=>{
  useEF();
  const alert=jest.spyOn(Alert,'alert').mockImplementation((title,text,buttons)=>buttons[1].onPress());
  render(chat());
  fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
  fireEvent.press(await screen.findByText(place.name));
  fireEvent.press(screen.getByText('Quán khác'));
  await act(async()=>fireEvent.press(screen.getByLabelText('Tạo lộ trình đã chọn')));
  await waitFor(()=>expect(mockNavigate).toHaveBeenCalledWith('Map',{routePlan:expect.objectContaining({total_stops:2})}));
  expect(alert.mock.calls[0][1]).toContain(place.name);
  expect(requests.at(-1)[3]).toBe('2');
  expect(requests.at(-1)[1]).toMatchObject({external:false,user_location:null,restaurant_ids:[place.id,'place_2']});
});

test('local roads keep the GPS request on the laptop even if TomTom is available',async()=>{
  useEF({routing:true,local_roads:true});
  const prompts=jest.spyOn(Alert,'alert').mockImplementation(()=>{});
  gps.requestForegroundPermissionsAsync.mockResolvedValue({status:'granted'});
  gps.getCurrentPositionAsync.mockResolvedValue({coords:{latitude:10.762,longitude:106.685}});
  render(chat());
  fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
  fireEvent.press(await screen.findByText('Quán khác'));
  fireEvent.press(screen.getByText(place.name));
  await act(async()=>fireEvent.press(screen.getByLabelText('Tạo lộ trình đã chọn')));
  await waitFor(()=>expect(requests.at(-1)[0]).toBe('/chatbot/create-route'));
  expect(prompts).not.toHaveBeenCalled();
  expect(requests.at(-1)[1]).toMatchObject({preserve_order:false,user_location:{lat:10.762,lon:106.685},restaurant_ids:['place_2',place.id]});
});

test('when GPS is unavailable cancel keeps the selection and sends no route',async()=>{
  useEF();
  jest.spyOn(Alert,'alert').mockImplementation((title,text,buttons)=>buttons[0].onPress());
  render(chat());
  fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
  fireEvent.press(await screen.findByText(place.name));
  fireEvent.press(screen.getByText('Quán khác'));
  await act(async()=>fireEvent.press(screen.getByLabelText('Tạo lộ trình đã chọn')));
  expect(requests.some(([path])=>path==='/chatbot/create-route')).toBe(false);
  expect(mockNavigate).not.toHaveBeenCalled();
  expect(screen.getByText('Đã chọn: 2 quán')).toBeTruthy();
});

test('map lists server order and real leg distances, with matching total',async()=>{
  const plan={
    has_origin:true,originalOrigin:{lat:10.76,lon:106.69},total_stops:2,total_distance_km:2,
    ordering:'road_tsp',route_source:'osrm',distance_estimated:true,road_distance_m:3459,total_segments:2,missing_segments:0,route_status:'complete',
    route_coordinates:[{lat:10.76,lon:106.69},place.position,{lat:10.78,lon:106.72}],
    route:[{...place,name:'B',order:1,distance_from_previous:1,road_distance_m:844},
      {...place,id:'second',name:'A',lat:10.78,lon:106.72,order:2,distance_from_previous:1,road_distance_m:2615}],
  };
  const navigation={setParams:jest.fn()};
  render(<MapScreen route={{params:{routePlan:plan}}} navigation={navigation}/>);
  expect(await screen.findByText('Xuất phát từ vị trí của bạn')).toBeTruthy();
  const panel=within(screen.getByTestId('route-info'));
  for(const text of ['1. B','2. A','844 m','2,62 km','Tổng đường đi 3,46 km','📍 Lộ trình tối ưu','© OpenStreetMap contributors'])
    expect(panel.getByText(text)).toBeTruthy();
  expect(()=>readRoutePlan({...plan,road_distance_m:2000})).toThrow();
});

test('retrying GPS sends the fresh fix without ever posting an originless itinerary',async()=>{
  useEF();
  gps.requestForegroundPermissionsAsync.mockResolvedValueOnce({status:'denied'}).mockResolvedValue({status:'granted'});
  gps.getCurrentPositionAsync.mockResolvedValue({coords:{latitude:10.75, longitude:106.6,accuracy:10}});
  jest.spyOn(Alert,'alert').mockImplementation((title,text,buttons)=>buttons.find(b=>b.text==='Thử lại GPS').onPress());
  render(chat());
  fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
  fireEvent.press(await screen.findByText(place.name));
  fireEvent.press(screen.getByText('Quán khác'));
  await act(async()=>fireEvent.press(screen.getByLabelText('Tạo lộ trình đã chọn')));
  const calls=requests.filter(([url])=>url==='/chatbot/create-route');
  expect(calls).toHaveLength(1);
  expect(calls[0][1].user_location).toEqual({lat:10.75,lon:106.6});
});

test.each([false,true])('TomTom fallback only after a separate choice, consent=%s',async consent=>{
  useEF({local_roads:true,routing:true},true);
  gps.requestForegroundPermissionsAsync.mockResolvedValue({status:'granted'});
  gps.getCurrentPositionAsync.mockResolvedValue({coords:{latitude:10.76,longitude:106.67}});
  const prompt=jest.spyOn(Alert,'alert').mockImplementation((title,text,buttons)=>buttons[consent?1:0].onPress());
  render(chat());
  fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
  fireEvent.press(await screen.findByText(place.name));
  fireEvent.press(screen.getByText('Quán khác'));
  await act(async()=>fireEvent.press(screen.getByLabelText('Tạo lộ trình đã chọn')));
  expect(prompt).toHaveBeenCalledTimes(1);
  expect(prompt.mock.calls[0][1]).toContain('vị trí của bạn');
  const calls=requests.filter(([url])=>url==='/chatbot/create-route');
  expect(calls).toHaveLength(consent?2:1);
  expect(calls[0][1].external).toBe(false);
  expect(calls[0][1].matrix).toBeUndefined();
  if(consent)expect(calls[1][1]).toMatchObject({external:true,matrix:true,user_location:{lat:10.76,lon:106.67}});
});

test.each([false,true])('Chỉ đường from an unsaved marker uses OSRM even if TomTom is enabled=%s',async routing=>{
  token='local-map';
  const prompts=jest.spyOn(Alert,'alert').mockImplementation(()=>{});
  const coordinates=[{latitude:10.76,longitude:106.69},{latitude:place.lat,longitude:place.lon}];
  gps.requestForegroundPermissionsAsync.mockResolvedValue({status:'granted'});
  gps.getCurrentPositionAsync.mockResolvedValue({coords:coordinates[0]});
  api.defaults.adapter=async config=>{
    if(config.url==='/features')return {status:200,config,data:{local_roads:true,routing}};
    if(config.url==='/get-route'){
      requests.push([config.url,JSON.parse(config.data),config.headers.Authorization]);
      return {status:200,config,data:{success:true,coordinates,route_source:'osrm'}};
    }
    return adapter(config);
  };
  render(<MapScreen navigation={{setParams:jest.fn()}} route={{params:{destination:coordinates[1]}}}/>);
  await waitFor(()=>expect(requests.filter(([url])=>url==='/get-route')).toEqual([
    ['/get-route',{external:false,start_lat:10.76,start_lon:106.69,end_lat:place.lat,end_lon:place.lon},'Bearer local-map'],
  ]));
  expect(screen.UNSAFE_getByProps({strokeColor:'#FF6347'}).props.coordinates).toEqual(coordinates);
  expect(prompts).not.toHaveBeenCalled();
  expect(requests.some(([url])=>url.includes('favorite'))).toBe(false);
});

test('Chỉ đường with denied GPS keeps the destination pin and never posts coordinates',async()=>{
  token='local-map';
  const prompts=jest.spyOn(Alert,'alert').mockImplementation(()=>{});
  render(<MapScreen navigation={{setParams:jest.fn()}} route={{params:{destination:{latitude:10.71,longitude:106.6}}}}/>);
  await waitFor(()=>expect(prompts).toHaveBeenCalledWith('Vị trí quán',expect.stringContaining('quyền vị trí')));
  expect(screen.UNSAFE_getByProps({title:'Điểm đến'})).toBeTruthy();
  expect(requests.some(([url])=>url==='/get-route')).toBe(false);
});
