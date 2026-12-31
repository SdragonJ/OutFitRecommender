import React from 'react';
import Svg, { Path } from 'react-native-svg';

const PATH = {
  heart: 'M12 20.5C7 16.8 3 13.4 3 9.2C3 6.4 5.1 4.3 7.7 4.3C9.5 4.3 11.1 5.3 12 6.9C12.9 5.3 14.5 4.3 16.3 4.3C18.9 4.3 21 6.4 21 9.2C21 13.4 17 16.8 12 20.5Z',
  message: 'M20.7 20.3L19.4 16.2C20.3 14.9 20.8 13.400 20.8 11.800C20.8 7.200 16.9 3.500 12 3.500C7.100 3.500 3.200 7.200 3.200 11.800C3.200 16.400 7.100 20.100 12 20.100C13.500 20.100 14.900 19.800 16.100 19.100Z',
};

/** 착용 이미지 위의 흰 선 아이콘. 밝은 배경에서도 보이도록 어두운 선을 아래에 한 번 더 그린다. */
export default function LookIcon({ name, fill }: { name: keyof typeof PATH; fill?: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      <Path d={PATH[name]} fill="none" stroke="rgba(0,0,0,0.35)" strokeWidth={3.4} strokeLinejoin="round" />
      <Path d={PATH[name]} fill={fill ?? 'none'} stroke={fill ?? '#FFFFFF'} strokeWidth={1.9} strokeLinejoin="round" />
    </Svg>
  );
}
