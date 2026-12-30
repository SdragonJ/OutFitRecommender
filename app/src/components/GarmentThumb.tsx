import React from 'react';
import { Image, View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useTheme } from '../theme';
import type { Category } from '../types';

// 옷 그림 좌표(서버가 그려 주는 SVG 의 좌표)에서 옷 종류별로 잘라 볼 영역
const VIEW_BOX: Record<Category, string> = {
  TOP: '130 290 340 320',
  OUTER: '130 290 340 320',
  BOTTOM: '120 515 360 420',
  SHOES: '190 820 220 220',
};

// 원피스는 상의 칸에 있지만 치마 끝까지 보여야 한다
const DRESS_VIEW_BOX = '110 290 380 580';

/** 옷 1벌 미리보기: 그려 둔 그림이 있으면 그림, 없으면 사진. 정사각형. */
export default function GarmentThumb({ svg, category, photo, dress, cutout }: { svg?: string | null; category?: Category; photo?: string; dress?: boolean; cutout?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ width: '100%', aspectRatio: 1, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.soft }}>
      {cutout ? (
        <Image source={{ uri: cutout }} style={{ flex: 1, margin: 4 }} resizeMode="contain" />
      ) : svg && category ? (
        <SvgXml xml={`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${dress ? DRESS_VIEW_BOX : VIEW_BOX[category]}">${svg}</svg>`} width="100%" height="100%" />
      ) : photo ? (
        <Image source={{ uri: photo }} style={{ flex: 1 }} resizeMode="contain" />
      ) : null}
    </View>
  );
}
