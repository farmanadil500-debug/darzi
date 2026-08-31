import React from 'react';
import { Image, ImageSourcePropType, View } from 'react-native';

import { NaapKey } from '../data/model';
import { adjust } from '../utils/adjust';

// 11 Exact Tailor Measurement Diagram PNG Assets (256x256 Transparent)
const NAAP_IMAGES: Record<string, ImageSourcePropType> = {
  len: require('../../assets/naap/len.png'),
  sho: require('../../assets/naap/sho.png'),
  slv: require('../../assets/naap/slv.png'),
  cuffW: require('../../assets/naap/cuffW.png'),
  chest: require('../../assets/naap/chest.png'),
  waist: require('../../assets/naap/waist.png'),
  width: require('../../assets/naap/width.png'),
  collarSz: require('../../assets/naap/collarSz.png'),
  shal: require('../../assets/naap/shal.png'),
  shalW: require('../../assets/naap/shalW.png'),
  pain: require('../../assets/naap/pain.png'),
};

interface NaapIconProps {
  name: NaapKey | string;
  size?: number;
}

export function NaapIcon({ name, size = 48 }: NaapIconProps) {
  const s = adjust(size);
  const source = NAAP_IMAGES[name] || NAAP_IMAGES.len;

  // Pure isolated garment illustration with 100% transparent background (NO gray/border container)
  return (
    <View
      style={{
        width: s,
        height: s,
        backgroundColor: 'transparent',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Image
        source={source}
        style={{
          width: '100%',
          height: '100%',
        }}
        resizeMode="contain"
      />
    </View>
  );
}
