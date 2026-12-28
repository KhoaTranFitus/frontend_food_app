import React from 'react';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react-native';
import device from '@react-native-async-storage/async-storage';
import * as gps from 'expo-location';
import App from '../App';
import api, {authAPI, favoriteAPI, chatbotAPI} from '../services/flaskApi';
import {getUserLocation, searchRestaurants} from '../services/homeService';

jest.mock('../services/apiConfig', () => ({IS_MAIN_DEMO:true,API_BASE_URL:'http://127.0.0.1:15535/api'}));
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
jest.mock('moti',()=>({MotiView:'View'}));
jest.mock('@react-navigation/native',()=>({
  NavigationContainer:'View', useNavigation:()=>({navigate:jest.fn()}),
  useFocusEffect:fn=>require('react').useEffect(fn,[fn]),
}));
jest.mock('@react-navigation/stack',()=>({
  TransitionPresets:{},createStackNavigator:()=>({
    Navigator:({children})=>require('react').Children.toArray(children)[0],
    Screen:({component:Screen})=><Screen navigation={{navigate:jest.fn()}} route={{}}/>,
  })
}));
jest.mock('@react-navigation/bottom-tabs',()=>({
  createBottomTabNavigator:()=>({
    Navigator:({children,initialRouteName})=>{
      const [active,set]=require('react').useState(initialRouteName);
      const {View,Text}=require('react-native');
      return <View>{children.map(el=><Text key={el.props.name} onPress={()=>set(el.props.name)}>{el.props.name}</Text>)}
        {children.find(el=>el.props.name===active)}</View>;
    },
    Screen:({component:Screen})=><Screen navigation={{navigate:jest.fn(),setParams:jest.fn()}} route={{}}/>,
  })
}));

let calls;
const original=api.defaults.adapter;
beforeEach(()=>{
  calls=[];
  api.defaults.adapter=async config=>{
    const body=JSON.parse(config.data || '{}');
    calls.push([config.url,body,config.headers.Authorization]);
    const place={id:1,name:'Phở Mây',lat:10.775,lon:106.699,address:'01 Đường Mẫu',rating:4.8};
    const data={
      '/demo/login':{token:'demo-'+body.account,user:{name:'An',uid:body.account,favorites:[1,2,3]}},
      '/demo/logout':{success:true}, '/search':{places:[place]},
      '/restaurants/details-by-ids':{restaurants:[place]},
      '/map/filter':{success:true,places:[]},
      '/favorite/toggle-restaurant':{favorites:[2,3]},
      '/chat':{bot_response:'Gợi ý mẫu'},
    }[config.url];
    if (!data) throw new Error('Unexpected request '+config.url);
    return {config,status:200,data};
  };
});
afterEach(async()=>{await authAPI.logout(); api.defaults.adapter=original;});

test('original login opens Home, all five tabs and profile logout with no live storage or GPS',async()=>{
  render(<App/>);
  expect(screen.queryByText(/Thử với/)).toBeNull();
  fireEvent.changeText(screen.getByPlaceholderText('Email'),' An@demo.test ');
  fireEvent.changeText(screen.getByPlaceholderText('Password'),'demo');
  await act(async()=>fireEvent.press(screen.getByRole('button',{name:'LOGIN'})));
  await screen.findByText('HomeStack');
  await waitFor(()=>expect(calls.some(([url])=>url==='/search')).toBe(true));
  expect(calls[0]).toEqual(['/demo/login',{account:'an'},undefined]);
  expect(calls[1][2]).toBe('Bearer demo-an');
  fireEvent.press(screen.getByText('FavoriteStack'));
  await screen.findByText('Phở Mây');
  fireEvent.press(screen.getByText('Map'));
  await waitFor(()=>expect(calls.some(([url])=>url==='/map/filter')).toBe(true));
  fireEvent.press(screen.getByText('ChatBot'));
  expect(await screen.findByText('Gợi ý quán phở')).toBeTruthy();
  fireEvent.press(screen.getByText('ProfileStack'));
  await screen.findByText('an@demo.test');
  fireEvent.press(screen.getByText('Đăng xuất'));
  await screen.findByRole('button',{name:'LOGIN'});
  expect(calls.at(-1)[0]).toBe('/demo/logout');
  expect(device.getItem).not.toHaveBeenCalled();
  expect(device.setItem).not.toHaveBeenCalled();
  expect(device.removeItem).not.toHaveBeenCalled();
  expect(gps.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  expect(gps.getCurrentPositionAsync).not.toHaveBeenCalled();
});

test('Home can distinguish no matching restaurants from an outage',async()=>{
  const search=()=>searchRestaurants({query:'pho',userLoc:{latitude:10.774,longitude:106.7}});
  api.defaults.adapter=async()=>({status:200,data:{places:[]}});
  await expect(search()).resolves.toEqual([]);
  api.defaults.adapter=async()=>{throw Object.assign(new Error('unavailable'),{response:{
    status:503,headers:{'x-request-id':'a'.repeat(32)},
  }});};
  await expect(search()).rejects.toMatchObject({status:503,requestId:'a'.repeat(32)});
});

test('login rejects personal data before transport, demo never posts passwords or chat text',async()=>{
  await expect(authAPI.login('example@example.com','private')).rejects.toBeDefined();
  await expect(authAPI.login('an@demo.test','private')).rejects.toBeDefined();
  await expect(authAPI.register('example@example.com','private','test')).rejects.toBeDefined();
  expect(calls).toHaveLength(0);
  const {user}=await authAPI.login('binh@demo.test','demo');
  expect(user.favorites).toEqual(['1','2','3']);
  expect((await favoriteAPI.toggleRestaurantFavorite(1)).favorites).toEqual(['2','3']);
  await chatbotAPI.sendMessage('private chat text');
  expect(calls.at(-1)).toEqual(['/chat',{message:'Gợi ý lộ trình mẫu'},'Bearer demo-binh']);
  expect(await getUserLocation()).toEqual({latitude:10.774,longitude:106.7});
  expect(gps.getCurrentPositionAsync).not.toHaveBeenCalled();
});
