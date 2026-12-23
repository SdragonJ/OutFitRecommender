import React from 'react';
import { SvgXml } from 'react-native-svg';
import { avatarSvg, Garments } from '../avatarSvg';
import type { CharacterId } from '../character';

export default function Avatar({ character, width, garments, fitted }: { character: CharacterId; width: number; garments?: Garments; fitted?: boolean }) {
  return <SvgXml xml={avatarSvg(character, garments, fitted)} width={width} height={(width * 1000) / 600} />;
}
