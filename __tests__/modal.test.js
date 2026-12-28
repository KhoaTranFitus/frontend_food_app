import React from 'react';
import {Alert} from 'react-native';
import {render,fireEvent,screen,waitFor,act} from '@testing-library/react-native';
import * as Location from 'expo-location';
import {AuthContext} from '../context/AuthContext';
import {chatbotAPI} from '../services/flaskApi';
import Modal from '../components/RoutePlannerModal';
import favorites from '../contracts/v1/favorites.json';
import plan from '../contracts/v1/route.json';

let api, created, close, alert;
beforeEach(()=>{
  api={getFavoritesForRoute:jest.fn().mockResolvedValue(favorites),createRoute:jest.fn().mockResolvedValue(plan)};
  created=jest.fn();
  close=jest.fn();
  alert=jest.spyOn(Alert,'alert').mockImplementation(()=>{});
});
afterEach(()=>jest.restoreAllMocks());
function open(demo=api){
  return render(<AuthContext.Provider value={{demo,user:{uid:'an'}}}>
    <Modal visible onClose={close} onRouteCreated={created}/>
  </AuthContext.Provider>);
}
const createButton=()=>screen.getByLabelText('Tạo lộ trình đã chọn');
const tap = text=>fireEvent.press(text==='Tạo Lộ Trình'?createButton():screen.getByText(text));
async function select(){
  await screen.findByText('Phở Mây');
  tap('Phở Mây');
  tap('Bánh mì Nắng');
}
test('cannot send 0 or 1, only one request even on fast taps',async()=>{
  let resolve;
  api.createRoute.mockReturnValue(new Promise(r=>{resolve=r}));
  open();
  await screen.findByText('Phở Mây');
  tap('Tạo Lộ Trình');
  tap('Phở Mây');
  tap('Tạo Lộ Trình');
  expect(api.createRoute).not.toHaveBeenCalled();
  tap('Bánh mì Nắng');
  const button=createButton();
  act(()=>{fireEvent.press(button);fireEvent.press(button)});
  expect(api.createRoute).toHaveBeenCalledTimes(1);
  expect(api.createRoute).toHaveBeenCalledWith([1,2],null);
  expect(Location.requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  await act(async()=>resolve(plan));
  expect(created).toHaveBeenCalledWith(plan);
  expect(close).toHaveBeenCalledTimes(1);
});
test('closing during a request prevents stale navigation',async()=>{
  let resolve;
  api.createRoute.mockReturnValue(new Promise(r=>{resolve=r}));
  open();await select();tap('Tạo Lộ Trình');
  fireEvent.press(screen.getByLabelText('Đóng'));
  await act(async()=>resolve(plan));
  expect(created).not.toHaveBeenCalled();
  expect(close).toHaveBeenCalledTimes(1);
});
test('timeout offers a retry',async()=>{
  api.createRoute.mockRejectedValueOnce(new Error('timeout'));
  open();await select();tap('Tạo Lộ Trình');
  await waitFor(()=>expect(alert).toHaveBeenCalledWith('Lỗi','timeout'));
  tap('Tạo Lộ Trình');
  await waitFor(()=>expect(created).toHaveBeenCalledWith(plan));
});
test('empty list and reload after error',async()=>{
  api.getFavoritesForRoute.mockRejectedValueOnce(new Error()).mockResolvedValueOnce({favorites:[]});
  open();
  await waitFor(()=>expect(alert).toHaveBeenCalled());
  fireEvent.press(screen.getByLabelText('Tải lại'));
  await screen.findByText(/Hãy thêm quán/);
  fireEvent.press(screen.getByLabelText('Tải lại'));
  await screen.findByText('Phở Mây');
});
test('denied GPS permission keeps live route usable',async()=>{
  jest.spyOn(chatbotAPI,'getFavoritesForRoute').mockResolvedValue(favorites);
  const create=jest.spyOn(chatbotAPI,'createRoute').mockResolvedValue(plan);
  Location.requestForegroundPermissionsAsync.mockResolvedValue({status:'denied'});
  open(null);await select();tap('Tạo Lộ Trình');
  await waitFor(()=>expect(created).toHaveBeenCalledWith(plan));
  expect(create).toHaveBeenCalledWith([1,2],null);
  expect(Location.getCurrentPositionAsync).not.toHaveBeenCalled();
});
