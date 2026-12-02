// Shared constants for Coral Coast Grand Prix: two original circuits, two cars
// that drive differently, and the race format (3 laps, 4 cars, checkpoints).

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const RACE_LAPS = 3;
export const TRACK_HALF_WIDTH = 42;
export const CAR_LENGTH = 44;
export const CAR_WIDTH = 22;

// Physics, in world pixels and seconds. 1 px is about 0.38 km/h of speed readout.
export const PHYSICS = {
  engineAccel: 430,
  brakeDecel: 720,
  reverseMax: 110,
  topSpeed: 560,
  drag: 0.22,
  offTrackDrag: 1.15,
  grip: 9.0,
  driftGrip: 2.4,
  offTrackGrip: 4.5,
  oilGrip: 1.1,
  turnRate: 2.55,
  wallBounce: 0.35,
};

// The two circuits. Control points are visited in order; a closed Catmull-Rom
// spline through them is the centreline. The start/finish line sits at s = 0,
// on the top straight of each circuit.
export const TRACKS = [
  {
    id: 'coral',
    name: 'Coral Coast Circuit',
    blurb: 'A pinched peanut loop along the shore.',
    points: [
      [650, 110], [930, 140], [1130, 340], [1000, 450], [1130, 560], [930, 760],
      [650, 720], [370, 760], [170, 560], [300, 450], [170, 340], [370, 140],
    ],
    boosts: [{ at: 0.10, lateral: 0 }, { at: 0.58, lateral: -14 }],
    oils: [{ at: 0.36, lateral: 10 }, { at: 0.84, lateral: -10 }],
    water: 'bottom',
  },
  {
    id: 'ember',
    name: 'Ember Ridge Loop',
    blurb: 'A long loop with a hairpin notch and S-curves.',
    points: [
      [650, 110], [1010, 160], [1170, 400], [1050, 680], [730, 760], [570, 600],
      [400, 760], [200, 640], [140, 400], [280, 180],
    ],
    boosts: [{ at: 0.16, lateral: 0 }, { at: 0.66, lateral: 12 }],
    oils: [{ at: 0.42, lateral: -12 }, { at: 0.90, lateral: 8 }],
    water: 'right',
  },
];

// The two selectable cars. Kestrel grips and brakes; Manta slides and is faster
// flat out, so the same corners play differently.
export const CARS = [
  {
    id: 'kestrel',
    name: 'Kestrel GT',
    blurb: 'Grippy. Brakes late, holds its line.',
    color: '#e23b3b',
    dark: '#8f1d1d',
    accent: '#ffd23e',
    topSpeed: 545,
    accel: 455,
    grip: 10.5,
    turn: 2.75,
  },
  {
    id: 'manta',
    name: 'Manta S',
    blurb: 'Drifty. Slides through corners, quicker on the straights.',
    color: '#2f7fe0',
    dark: '#17457f',
    accent: '#7ef0d4',
    topSpeed: 585,
    accel: 415,
    grip: 8.0,
    turn: 2.35,
  },
];

// The three AI rivals: fixed colours and personalities, rubber-banded to the player.
export const RIVALS = [
  { name: 'VEX', color: '#f2a007', dark: '#8a5c00', accent: '#fff3c4', skill: 0.97, aggression: 0.55 },
  { name: 'JUNO', color: '#19b28b', dark: '#0b5c46', accent: '#d8fff2', skill: 0.92, aggression: 0.4 },
  { name: 'ORIN', color: '#8a5cf6', dark: '#472a94', accent: '#e9deff', skill: 0.87, aggression: 0.7 },
];

// Deterministic seed so menu art, trees and screenshot scenes never change.
export const WORLD_SEED = 20261203;

/** Mulberry32: a tiny seeded RNG, used for decoration and AI jitter. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Format seconds as M:SS.mmm for the race timer and lap times. */
export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.---';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

/** 1st, 2nd, 3rd, 4th. */
export function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}
