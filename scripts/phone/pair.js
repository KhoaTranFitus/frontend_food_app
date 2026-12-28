import {Alert} from 'react-native';

let current;
function pairing(){
  if (!current) current = new Promise((resolve,reject)=>{
    Alert.prompt('Ghép đôi FoodApp', 'Nhập mã phiên 8 số do laptop cấp. Chỉ dùng tài khoản và ảnh thử.',[
      {text:'Đóng',style:'cancel',onPress:()=>reject(new Error('Chưa ghép đôi.'))},
      {text:'Kết nối',onPress:value=>/^\d{8}$/.test(value) ? resolve(value) : reject(new Error('Cần mã phiên 8 số.'))},
    ],'secure-text','','number-pad');
  }).catch(error=>{current=undefined;throw error;});
  return current;
}

export async function pairHeaders() {
  return {'X-FoodApp-Code':await pairing()};
}
export function forgetPair() {current=undefined;}
