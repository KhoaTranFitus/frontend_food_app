import React, {useState} from 'react';
import {Image} from 'react-native';

// A broken legacy link should not change the card layout.
export default function RestaurantImage({source, ...props}) {
  const [failed, setFailed] = useState(null);
  const invalid = source?.uri && failed === source.uri;
  return <Image {...props}
    source={invalid || !source ? require('../assets/amthuc.jpg') : source}
    onError={() => { if (source?.uri) setFailed(source.uri); }} />;
}
