import { Image } from 'react-native';

const images = [
  ['Phở Mây', require('../assets/buncacay.jpg')],
  ['Bánh mì Nắng', require('../assets/amthuc.jpg')],
  ['Cơm Sen', require('../assets/comtam.jpg')],
  ['Bún Chay Lá', require('../assets/dochay.jpg')],
  ['Phở Gừng', require('../assets/beef.jpg')],
  ['Cơm Tấm Mộc', require('../assets/comtam.jpg')],
];
export default images.map(([name,asset]) => ({name,image_url:Image.resolveAssetSource(asset)?.uri}));
