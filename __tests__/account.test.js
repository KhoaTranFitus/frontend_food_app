import {renderHook,act} from '@testing-library/react-native';
import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DemoAuthProvider,useAuth} from '../context/AuthContext';
import api, {chatbotAPI} from '../services/flaskApi';

test('demo session is in memory, logout clears the header before switching',async()=>{
  const headers=[];
  const original=axios.defaults.adapter;
  axios.defaults.adapter=async config=>{
    headers.push(config.headers.Authorization);
    const uid=JSON.parse(config.data || '{}').account;
    return {config,status:200,data:uid?{user:{uid},token:'demo-'+uid}:{places:[]}};
  };
  try {
    const {result}=renderHook(()=>useAuth(),{wrapper:DemoAuthProvider});
    await act(async()=>{await result.current.login('an')});
    await result.current.demo.search('pho');
    act(()=>result.current.logout());
    expect(result.current.isLoggedIn).toBe(false);
    await act(async()=>{await result.current.login('binh')});
    await result.current.demo.search('');
    expect(result.current.user.uid).toBe('binh');
    expect(headers).toEqual([undefined,'Bearer demo-an',undefined,'Bearer demo-binh']);
    expect(AsyncStorage.getItem).not.toHaveBeenCalled();
  } finally {axios.defaults.adapter=original}
});

test('real client sends the correct endpoints and payload',async()=>{
  const get=jest.spyOn(api,'get').mockResolvedValue({data:{}});
  const post=jest.spyOn(api,'post').mockResolvedValue({data:{}});
  try{
    await chatbotAPI.getFavoritesForRoute();
    await chatbotAPI.createRoute([1,3],null);
    expect(get).toHaveBeenCalledWith('/chatbot/favorites-for-route',{timeout:5000});
    expect(post).toHaveBeenCalledWith('/chatbot/create-route',{restaurant_ids:[1,3],user_location:null},{timeout:7000,headers:{'X-FoodApp-Contract':'2'}});
  }finally{get.mockRestore();post.mockRestore()}
});
