export const EQUIPMENT_ITEMS = [
  { id: 'cleat_speed', category: 'cleat', name: 'Hız Kramponu', rarity: 'Nadir', price: 300, bonus: { speed: 6 }, desc: 'Depar hızını artırır.' },
  { id: 'cleat_power', category: 'cleat', name: 'Güç Kramponu', rarity: 'Nadir', price: 350, bonus: { shot: 6, power: 5 }, desc: 'Şut ve darbe gücünü yükseltir.' },
  { id: 'cleat_rain', category: 'cleat', name: 'Yağmur Kramponu', rarity: 'Destansı', price: 500, bonus: { balance: 10 }, desc: 'Islak zeminde kaymayı önler.' },
  { id: 'cleat_jump', category: 'cleat', name: 'Zıplama Kramponu', rarity: 'Destansı', price: 520, bonus: { jump: 9 }, desc: 'Hava toplarında ekstra sıçrama.' },
  { id: 'cleat_special', category: 'cleat', name: 'Özel Şut Kramponu', rarity: 'Efsanevi', price: 900, bonus: { shot: 8, energy: 12 }, desc: 'Özel şut enerjisini hızla doldurur.' },
  { id: 'ball_classic', category: 'ball', name: 'Klasik Maç Topu', rarity: 'Normal', price: 0, sprite: 'ball_classic', desc: 'Dengeli profesyonel maç topu.' },
  { id: 'ball_gold', category: 'ball', name: 'Altın Şampiyon Topu', rarity: 'Efsanevi', price: 800, sprite: 'ball_gold', desc: 'Şampiyonluk parıltısıyla döner.' },
  { id: 'ball_fire', category: 'ball', name: 'Volkanik Enerji Topu', rarity: 'Mitolojik', price: 1200, sprite: 'ball_fire', desc: 'Ateşli efektlerle rakipleri ürkütür.' }
];

export const STADIUMS = [
  { id: 'pro_grass', name: 'İstanbul Arena (Profesyonel Çim)', friction: 0.982, bounce: 0.64, speedMult: 1.0, turfKey: 'turf_pro', standsKey: 'pro_stands' },
  { id: 'street_dirt', name: 'Mahalle Toprak Sahası', friction: 0.974, bounce: 0.56, speedMult: 0.96, turfKey: 'turf_pro', standsKey: 'pro_stands' },
  { id: 'snow_peak', name: 'Erciyes Karlı Saha', friction: 0.968, bounce: 0.52, speedMult: 0.92, turfKey: 'turf_pro', standsKey: 'pro_stands' },
  { id: 'ice_arena', name: 'Buzlu Arena', friction: 0.994, bounce: 0.72, speedMult: 1.06, turfKey: 'turf_pro', standsKey: 'pro_stands' }
];

export const CAREER_STAGES = [
  { id: 1, name: 'Mahalle Turnuvası', opponent: 'japan', reward: 300 },
  { id: 2, name: 'Türkiye Seçmeleri', opponent: 'japan', reward: 400 },
  { id: 3, name: 'Milli Takım Kampı', opponent: 'japan', reward: 500 },
  { id: 4, name: 'Hazırlık Maçları', opponent: 'japan', reward: 600 },
  { id: 5, name: 'Balkan Kupası', opponent: 'japan', reward: 750 },
  { id: 6, name: 'Avrupa Elemeleri', opponent: 'japan', reward: 900 },
  { id: 7, name: 'Avrupa Şampiyonası', opponent: 'japan', reward: 1200 },
  { id: 8, name: 'Asya Turnuvası (Japonya Finali)', opponent: 'japan', reward: 1500 },
  { id: 9, name: 'Afrika Turnuvası', opponent: 'japan', reward: 1700 },
  { id: 10, name: 'Amerika Turnuvası', opponent: 'japan', reward: 2000 },
  { id: 11, name: 'Kıtalararası Kupa', opponent: 'japan', reward: 2500 },
  { id: 12, name: 'Dünya Kupası', opponent: 'japan', reward: 4000 },
  { id: 13, name: 'Şampiyonlar Turnuvası', opponent: 'japan', reward: 5000 },
  { id: 14, name: 'Efsaneler Ligi', opponent: 'japan', reward: 6500 },
  { id: 15, name: 'Sonsuz Dünya Ligi', opponent: 'japan', reward: 8000 }
];
