// cars.js — Car classes and drivers for TIDEBREAK NIGHT GP.
// Stats are 0-100 unless noted. topSpeed is km/h; the physics layer maps
// it to px/s (~238 km/h -> ~520 px/s).

export const CAR_CLASSES = [
  {
    id: 'squall',
    name: 'Squall GT',
    topSpeed: 238,
    accel: 78,
    grip: 72,
    drift: 60,
    color: '#14b8a6',
    accent: '#f59e0b',
    shape: 'wedge',
    desc: 'Balanced-fast wedge, quick.',
  },
  {
    id: 'breakwater',
    name: 'Breakwater',
    topSpeed: 214,
    accel: 88,
    grip: 94,
    drift: 45,
    color: '#f59e0b',
    accent: '#0f766e',
    shape: 'box',
    desc: 'Grippy bruiser, planted in rain.',
  },
  {
    id: 'typhoon',
    name: 'Typhoon R',
    topSpeed: 226,
    accel: 96,
    grip: 58,
    drift: 92,
    color: '#d946ef',
    accent: '#facc15',
    shape: 'dart',
    desc: 'Drift-happy dart, loose and fast.',
  },
];

export const DRIVERS = [
  { name: 'YOU', color: '#14b8a6', carClass: 'squall', skill: 1.0 },
  { name: 'Mara Voss', color: '#f59e0b', carClass: 'breakwater', skill: 0.97 },
  { name: 'Kaito Ren', color: '#d946ef', carClass: 'typhoon', skill: 0.95 },
  { name: 'Ines Duarte', color: '#38bdf8', carClass: 'squall', skill: 0.93 },
  { name: 'Tomas Hale', color: '#f97316', carClass: 'breakwater', skill: 0.9 },
  { name: 'Yuki Sora', color: '#a78bfa', carClass: 'typhoon', skill: 0.86 },
];
