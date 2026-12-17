import { Dimensions } from 'react-native';

const { width, height } = Dimensions.get('window');

export const SCREEN_WIDTH = width;
export const SCREEN_HEIGHT = height;

export const wp = percent => Math.round((width * percent) / 100);
export const hp = percent => Math.round((height * percent) / 100);

export const CARD_HORIZONTAL_WIDTH = Math.min(Math.round(width * 0.66), 255);
export const MODULE_CARD_HEIGHT = 156;

export default {
  SCREEN_WIDTH,
  SCREEN_HEIGHT,
  wp,
  hp,
  CARD_HORIZONTAL_WIDTH,
  MODULE_CARD_HEIGHT,
};
