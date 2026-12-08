// config.js — SEPAK TARKAM tuning, teams, rosters and the 8 locked tricks.
// One job: every number the rest of the game reads, in one place.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const PITCH_W = 1200;
export const PITCH_H = 640;
export const GOAL_HALF = 90; // goal mouth half-height, centred on midline
export const CAM_W = 960; // world units visible across the broadcast camera
export const CAM_H = 640; // world units tall in the broadcast camera (full pitch + crowd)

export const CLOCK_START = 89 * 60; // 89:00, match clock in game-seconds
export const CLOCK_END = 90 * 60; // 90:00, then stoppage bank decides the whistle
export const CLOCK_RATE = 0.5; // game clock runs at half real time
export const PASS_STOPPAGE = 2; // +2s stoppage per completed pass
export const JURUS_CHAIN = 5; // chain that fills the jurus meter
export const WIN_SCORE = 2; // comeback needs 2 goals

export const TEAMS = {
  home: {
    key: 'home', name: 'KALIGESING', short: 'KaliGesing',
    jersey: '#e5322d', jerseyDark: '#a81f1c', shorts: '#f4f1e8', socks: '#f4f1e8',
    skin: ['#8a5a3b', '#6b4423', '#c68e5e', '#7a4a2b', '#5d3a22'],
  },
  away: {
    key: 'away', name: 'KALIURANG', short: 'KaliUrang',
    jersey: '#f5c518', jerseyDark: '#b8910a', shorts: '#1c1c22', socks: '#1c1c22',
    skin: ['#7a4a2b', '#8a5a3b', '#5d3a22', '#c68e5e', '#6b4423'],
  },
};

// Roster, locked by the dossier (§12–13). Numbers show on the shirts.
export const ROSTER = {
  home: [
    { name: 'Tembok', role: 'GK', num: 1, pos: 'keeper' },
    { name: 'Kepala Besi', role: 'DF', num: 4, pos: 'defender' },
    { name: 'Kaki Kilat', role: 'W', num: 7, pos: 'wing' },
    { name: 'Si Pengatur', role: 'MF', num: 8, pos: 'midfield' },
    { name: 'Kapten', role: 'FW', num: 9, pos: 'striker', captain: true },
  ],
  away: [
    { name: 'Lonceng Besi', role: 'GK', num: 1, pos: 'keeper' },
    { name: 'Si Tukang Sikut', role: 'DF', num: 3, pos: 'defender' },
    { name: 'Si Licik', role: 'DF', num: 5, pos: 'defender' },
    { name: 'Si Pelari', role: 'W', num: 11, pos: 'wing' },
    { name: 'Si Pamer', role: 'FW', num: 10, pos: 'striker' },
  ],
};

// The 8 tricks, locked (§13): name, chain value, key, and what the eye sees.
export const TRICKS = [
  { key: '1', name: 'RAINBOW FLICK', chain: 2, blurb: 'chip over the defender', fx: 'rainbow' },
  { key: '2', name: 'ELASTICO', chain: 1, blurb: 'snap in, snap out', fx: 'elastico' },
  { key: '3', name: 'ROULETTE', chain: 2, blurb: '360 spin past the tackle', fx: 'roulette' },
  { key: '4', name: 'PANNA', chain: 2, blurb: 'through the legs — crowd erupts', fx: 'panna' },
  { key: '5', name: 'AROUND THE WORLD', chain: 2, blurb: 'fastest jurus filler', fx: 'atw' },
  { key: '6', name: 'JUGGLING', chain: 1, blurb: '+1 per touch, holds pressure', fx: 'juggle' },
  { key: '7', name: 'HEEL CHOP', chain: 1, blurb: 'sudden heel cut', fx: 'heel' },
  { key: '8', name: 'PANTULAN PAGAR', chain: 2, blurb: 'fence rebound — only in a cage', fx: 'fence' },
];

export const CONTROLS = [
  'WASD / ARROWS — move',
  'SHIFT — sprint (stamina)',
  'SPACE tap — pass',
  'SPACE hold + release — shoot',
  '1–8 — tricks',
  'CLICK — shoot at pointer',
  'P — pause · R — restart',
];
