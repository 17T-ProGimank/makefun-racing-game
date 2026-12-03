// championship.js — the 3-race cup: points, standings across races,
// and the garage upgrades offered between races.

export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4];

export const UPGRADES = [
  {
    id: 'engine',
    icon: '⚙',
    name: '+ENGINE',
    desc: 'Bigger turbo, +12 top speed. The straights get shorter.',
  },
  {
    id: 'tyres',
    icon: '◉',
    name: '+TYRES',
    desc: 'Softer compound, +grip. Brake later, hold the line.',
  },
  {
    id: 'aero',
    icon: '➤',
    name: '+AERO',
    desc: 'New front wing, +speed and +steering. Corners feel calmer.',
  },
];

export function createCup(driverNames) {
  const totals = {};
  for (const n of driverNames) totals[n] = 0;
  return { raceIndex: 0, totals, raceResults: [] };
}

// order: array of car states sorted by finish position.
export function addRaceResult(cup, order) {
  const result = order.map((c, i) => ({
    name: c.name,
    isPlayer: c.isPlayer,
    points: POINTS[i] || 0,
  }));
  for (const r of result) cup.totals[r.name] += r.points;
  cup.raceResults.push(result);
  cup.raceIndex += 1;
  return result;
}

export function cupStandings(cup) {
  return Object.entries(cup.totals)
    .map(([name, points]) => ({ name, points }))
    .sort((a, b) => b.points - a.points);
}
