import type { Transition } from 'framer-motion';

/**
 * Apple HIG physical spring curves — linear transitions are strictly forbidden.
 * Matches design-tokens.json: stiffness 400, damping 30, press scale 0.97.
 */
export const IOS_SPRING: Transition = {
  type: 'spring',
  stiffness: 400,
  damping: 30,
  mass: 1
};

export const ISLAND_SPRING: Transition = {
  type: 'spring',
  stiffness: 420,
  damping: 32,
  mass: 0.9
};

export const SHEET_SPRING: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 34,
  mass: 1
};

export const TAP_FEEDBACK = {
  scale: 0.97
};
