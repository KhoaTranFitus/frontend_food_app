import React from 'react';
import {Alert} from 'react-native';
import {act,fireEvent,render,screen,waitFor} from '@testing-library/react-native';
import * as Location from 'expo-location';
import axios from 'axios';
import {readRoutePlan,routeNotice} from '../utils/routePlan';
import {errorText,routeResponse} from '../services/reliability';
import {chatbotAPI} from '../services/flaskApi';
import {Itinerary} from '../DemoApp';
import MapScreen from '../screens/MapScreen';
import Chat from '../screens/ChatBotScreen';
import full from '../contracts/v2/route.json';
import partial from '../contracts/v2/partial.json';
import lost from '../contracts/v2/unavailable.json';
import schema from '../contracts/v2/route.schema.json';
import Ajv from 'ajv';

const mockNavigate=jest.fn();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate})}));
jest.mock('../data/restaurants.json',()=>[],{virtual:true});
jest.mock('react-native-safe-area-context',()=>({SafeAreaView:'View',SafeAreaProvider:'View'}));
jest.mock('react-native-maps',()=>{
  const React=require('react');
  const Box=({children})=>React.createElement('View',{},children);
  return {__esModule:true, default:React.forwardRef((props,ref)=>{
    React.useImperativeHandle(ref,()=>({fitToCoordinates:jest.fn()}));
    return React.createElement(Box,props);
  }),Callout:Box,Marker:({children})=>React.createElement('View',{testID:'marker'},children),
  Polyline:({coordinates})=>React.createElement('View',{testID:'line',coordinates})};
});
afterEach(()=>jest.restoreAllMocks());

test.each([full,partial,lost])('reader and JSON schema $route_status',plan=>{
  expect(new Ajv().compile(schema)(plan)).toBe(true);
  const {markers,line,status}=readRoutePlan(plan);
  expect(markers.map(m=>m.id)).toEqual([1,2,3]);
  expect(line).toHaveLength(plan===full?5:0);
  expect(status).toBe(plan.route_status);
});
test.each([{missing_segments:2},{route_status:'unknown'},{has_origin:true},{total_segments:3},
  {route_coordinates:full.route_coordinates},{route_status:'complete',missing_segments:0},
  {route_status:undefined},{distance_estimated:false}])('reject contradictions %j',invalid=>{
    expect(()=>readRoutePlan({...partial,...invalid})).toThrow();
  });
test('only an HTTP response can supply an ID',()=>{
  const id='a'.repeat(32);
  const plan=routeResponse({data:partial,headers:{'x-request-id':id}});
  expect(routeNotice(plan)).toContain(id);
  expect(errorText({response:{status:504,headers:{'x-request-id':id}}})).toContain(id);
  expect(errorText({code:'ERR_NETWORK'})).not.toContain('Mã hỗ trợ');
});
test('demo complete, degraded and recovered',()=>{
  const retry=jest.fn();
  const view=render(<Itinerary plan={full}/>);
  expect(screen.getByTestId('line').props.coordinates).toHaveLength(5);
  view.rerender(<Itinerary plan={partial} retry={retry}/>);
  expect(screen.queryByTestId('line')).toBeNull();
  expect(screen.getAllByTestId('marker')).toHaveLength(3);
  fireEvent.press(screen.getByText('Thử lại đường đi'));
  expect(retry).toHaveBeenCalledTimes(1);
  view.rerender(<Itinerary plan={full}/>);
  expect(screen.getByTestId('line')).toBeTruthy();
  expect(screen.queryByText(/Chưa có đủ/)).toBeNull();
});
test('live map with denied GPS keeps all markers and hides stale path',async()=>{
  jest.spyOn(Alert,'alert').mockImplementation(()=>{});
  Location.requestForegroundPermissionsAsync.mockResolvedValue({status:'denied'});
  const navigation={setParams:jest.fn()};
  const map=routePlan=><MapScreen navigation={navigation} route={{params:{routePlan}}}/>;
  const view=render(map(full));
  await screen.findByTestId('line');
  view.rerender(map(lost));
  expect(screen.queryByTestId('line')).toBeNull();
  expect(screen.getAllByTestId('marker')).toHaveLength(3);
  view.rerender(map(full));
  expect(screen.getByTestId('line')).toBeTruthy();
  fireEvent.press(screen.getByText(/Hủy Lộ Trình/));
  expect(screen.queryByTestId('line')).toBeNull();
});
test('a retry restores the path using the same stops and removes the warning', async()=>{
  Location.requestForegroundPermissionsAsync.mockResolvedValue({status:'denied'});
  jest.spyOn(Alert,'alert').mockImplementation(()=>{});
  const retry=jest.spyOn(chatbotAPI,'createRoute').mockResolvedValue(full);
  render(<MapScreen navigation={{setParams:jest.fn()}} route={{params:{routePlan:partial}}}/>);
  fireEvent.press(await screen.findByText('Thử lại lộ trình'));
  await screen.findByTestId('line');
  expect(retry).toHaveBeenCalledWith(partial.route.map(stop=>stop.id),null);
  expect(screen.queryByText(/Chưa có đủ/)).toBeNull();
});
test('cancelled route cannot reappear after a late retry',async()=>{
  Location.requestForegroundPermissionsAsync.mockResolvedValue({status:'denied'});
  jest.spyOn(Alert,'alert').mockImplementation(()=>{});
  let finish;
  jest.spyOn(chatbotAPI,'createRoute').mockReturnValue(new Promise(r=>{finish=r}));
  render(<MapScreen navigation={{setParams:jest.fn()}} route={{params:{routePlan:lost}}}/>);
  fireEvent.press(await screen.findByText('Thử lại lộ trình'));
  fireEvent.press(screen.getByText(/Hủy Lộ Trình/));
  await act(async()=>finish(full));
  expect(screen.queryByTestId('line')).toBeNull();
  expect(screen.queryByText(/Hủy Lộ Trình/)).toBeNull();
});
test('delayed directions cannot overwrite the new itinerary',async()=>{
  let resolve;
  const pending=new Promise(r=>{resolve=r});
  Location.requestForegroundPermissionsAsync.mockResolvedValue({status:'granted'});
  Location.getCurrentPositionAsync.mockResolvedValue({coords:{latitude:10,longitude:106}});
  const post=jest.spyOn(axios,'post').mockImplementation(url=>url.endsWith('/get-route')?
    pending:Promise.resolve({data:{success:true,places:[]}}));
  const navigation={setParams:jest.fn()};
  const map=params=><MapScreen navigation={navigation} route={{params}}/>;
  const view=render(map({destination:{latitude:11,longitude:106}}));
  await waitFor(()=>expect(post.mock.calls.some(([url])=>url.endsWith('/get-route'))).toBe(true));
  view.rerender(map({routePlan:partial}));
  await act(async()=>resolve({data:{success:true,coordinates:full.route_coordinates}}));
  expect(screen.queryByTestId('line')).toBeNull();
  expect(screen.getAllByTestId('marker')).toHaveLength(3);
});
test.each([429,504])('chat %s permits normal search and unlocks input',async status=>{
  const send=jest.spyOn(chatbotAPI,'sendMessage').mockRejectedValue({response:{status}});
  render(<Chat/>);
  fireEvent.press(screen.getByText('Gợi ý quán phở'));
  fireEvent.press(await screen.findByText('Tìm quán trên Trang chủ'));
  expect(send).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('HomeStack',{screen:'Home'});
  expect(screen.getByLabelText('Gửi tin nhắn')).toBeTruthy();
});
test('late chat result after cancellation is ignored',async()=>{
  let resolve;
  const send=jest.spyOn(chatbotAPI,'sendMessage').mockReturnValue(new Promise(r=>{resolve=r}));
  render(<Chat/>);
  act(()=>{const item=screen.getByText('Gợi ý quán phở');fireEvent.press(item);fireEvent.press(item);});
  fireEvent.press(screen.getByLabelText('Dừng gửi'));
  expect(send).toHaveBeenCalledTimes(1);
  expect(send.mock.calls[0][2].aborted).toBe(true);
  await act(async()=>resolve({bot_response:'late result'}));
  expect(screen.queryByText('late result')).toBeNull();
});
