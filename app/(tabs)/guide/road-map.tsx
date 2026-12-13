import React from 'react';
import { Platform } from 'react-native';
import RoadMapScreen from '../home/road-map';
import { useTabBarCover } from '../../../src/components/sheetPresence';

/**
 * Mappa a tutto schermo della tab Guide. Su iOS (fase 4, tavola 91) arriva con
 * il secondo zoom dalla copertina della guida fatta: è un push dello stack,
 * quindi la tab bar va tolta finché la mappa è aperta. Su Android resta il
 * modale a tutto schermo.
 */
export default function GuideRoadMap() {
  useTabBarCover(Platform.OS === 'ios');
  return <RoadMapScreen />;
}
