// Normalized 6v6 formations (x: 0..1 from own goal to enemy goal, y: 0..1 from top touchline to bottom)
export const FORMATIONS = {
  '2-2-1': {
    id: '2-2-1', name: '2-2-1 Dengeli',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DEF', x: 0.22, y: 0.30 },
      { role: 'DEF', x: 0.22, y: 0.70 },
      { role: 'MID', x: 0.44, y: 0.32 },
      { role: 'MID', x: 0.44, y: 0.68 },
      { role: 'FWD', x: 0.68, y: 0.50 }
    ]
  },
  '1-3-1': {
    id: '1-3-1', name: '1-3-1 Orta Saha',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DEF', x: 0.20, y: 0.50 },
      { role: 'MID', x: 0.42, y: 0.22 },
      { role: 'MID', x: 0.45, y: 0.50 },
      { role: 'MID', x: 0.42, y: 0.78 },
      { role: 'FWD', x: 0.70, y: 0.50 }
    ]
  },
  '2-1-2': {
    id: '2-1-2', name: '2-1-2 Çift Forvet',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DEF', x: 0.22, y: 0.32 },
      { role: 'DEF', x: 0.22, y: 0.68 },
      { role: 'MID', x: 0.44, y: 0.50 },
      { role: 'FWD', x: 0.68, y: 0.32 },
      { role: 'FWD', x: 0.68, y: 0.68 }
    ]
  },
  '1-2-2': {
    id: '1-2-2', name: '1-2-2 Hücumcu',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DEF', x: 0.20, y: 0.50 },
      { role: 'MID', x: 0.42, y: 0.30 },
      { role: 'MID', x: 0.42, y: 0.70 },
      { role: 'FWD', x: 0.70, y: 0.32 },
      { role: 'FWD', x: 0.70, y: 0.68 }
    ]
  },
  '3-1-1': {
    id: '3-1-1', name: '3-1-1 Çelik Savunma',
    slots: [
      { role: 'GK', x: 0.04, y: 0.50 },
      { role: 'DEF', x: 0.20, y: 0.24 },
      { role: 'DEF', x: 0.18, y: 0.50 },
      { role: 'DEF', x: 0.20, y: 0.76 },
      { role: 'MID', x: 0.44, y: 0.50 },
      { role: 'FWD', x: 0.66, y: 0.50 }
    ]
  },
  'tam_saldiri': {
    id: 'tam_saldiri', name: 'Tam Saldırı',
    slots: [
      { role: 'GK', x: 0.05, y: 0.50 },
      { role: 'DEF', x: 0.30, y: 0.50 },
      { role: 'MID', x: 0.54, y: 0.26 },
      { role: 'MID', x: 0.54, y: 0.74 },
      { role: 'FWD', x: 0.76, y: 0.34 },
      { role: 'FWD', x: 0.76, y: 0.66 }
    ]
  },
  'tam_savunma': {
    id: 'tam_savunma', name: 'Tam Savunma',
    slots: [
      { role: 'GK', x: 0.03, y: 0.50 },
      { role: 'DEF', x: 0.16, y: 0.26 },
      { role: 'DEF', x: 0.15, y: 0.50 },
      { role: 'DEF', x: 0.16, y: 0.74 },
      { role: 'MID', x: 0.34, y: 0.38 },
      { role: 'FWD', x: 0.52, y: 0.58 }
    ]
  }
};
