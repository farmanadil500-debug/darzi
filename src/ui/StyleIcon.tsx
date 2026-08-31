import React from 'react';
import { Image, ImageSourcePropType, View } from 'react-native';

import { adjust } from '../utils/adjust';

// Selected (White) Style PNG Assets
const STYLE_IMAGES_SELECTED: Record<string, ImageSourcePropType> = {
  // 1. Collar (Group 0)
  '0_0': require('../../assets/style/collar_band.png'),
  '0_1': require('../../assets/style/collar_shirt.png'),

  // 2. Sleeves / Cuff (Group 1)
  '1_0': require('../../assets/style/cuff_button.png'),
  '1_1': require('../../assets/style/cuff_plain.png'),
  '1_2': require('../../assets/style/sleeve_simple.png'),

  // 3. Pockets (Group 2)
  '2_0': require('../../assets/style/pocket_front.png'),
  '2_1': require('../../assets/style/pocket_side.png'),
  '2_2': require('../../assets/style/pocket_left.png'),
  '2_3': require('../../assets/style/pocket_shalwar.png'),

  // 4. Daman / Hem (Group 3)
  '3_0': require('../../assets/style/daman_round.png'),
  '3_1': require('../../assets/style/daman_straight.png'),
};

// Unselected (Black) Style PNG Assets
const STYLE_IMAGES_UNSELECTED: Record<string, ImageSourcePropType> = {
  // 1. Collar (Group 0)
  '0_0': require('../../assets/style/collar_bandBlack.png'),
  '0_1': require('../../assets/style/collar_shirtBlack.png'),

  // 2. Sleeves / Cuff (Group 1)
  '1_0': require('../../assets/style/cuff_buttonBlack.png'),
  '1_1': require('../../assets/style/cuff_plainBlack.png'),
  '1_2': require('../../assets/style/sleeve_simpleBlack.png'),

  // 3. Pockets (Group 2)
  '2_0': require('../../assets/style/pocket_frontBlack.png'),
  '2_1': require('../../assets/style/pocket_sideBlack.png'),
  '2_2': require('../../assets/style/pocket_leftBlack.png'),
  '2_3': require('../../assets/style/pocket_shalwarBlack.png'),

  // 4. Daman / Hem (Group 3)
  '3_0': require('../../assets/style/daman_roundBlack.png'),
  '3_1': require('../../assets/style/daman_straightBlack.png'),
};

interface StyleIconProps {
  group: number; // 0: Collar, 1: Cuff/Sleeve, 2: Pockets, 3: Daman
  index: number; // index within that group
  size?: number;
  selected?: boolean;
}

export function StyleIcon({
  group,
  index,
  size = 42,
  selected = false,
}: StyleIconProps) {
  const s = adjust(size);
  const key = `${group}_${index}`;
  const images = selected ? STYLE_IMAGES_SELECTED : STYLE_IMAGES_UNSELECTED;
  const source = images[key] || (selected ? STYLE_IMAGES_SELECTED['0_0'] : STYLE_IMAGES_UNSELECTED['0_0']);

  // Pure React Native Image with transparent container (renders original colors, lines & details cleanly)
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
