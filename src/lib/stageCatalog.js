export const SPRITE_CATALOG = [
  {
    id: 'robot',
    labelId: 'Robot Koder',
    labelEn: 'Robot',
    category: 'stem',
    desc: 'Karakter serbaguna untuk algoritma & koordinat',
    img: './stage-assets/sprites/robot.png',
  },
  {
    id: 'turtle',
    labelId: 'Kura-kura',
    labelEn: 'Turtle',
    category: 'geom',
    desc: 'Klasik untuk menggambar sudut & poligon',
    img: './stage-assets/sprites/turtle.png',
  },
  {
    id: 'pencil',
    labelId: 'Pena Gambar',
    labelEn: 'Pencil',
    category: 'geom',
    desc: 'Presisi untuk menggambar bangun datar & grafik',
    img: './stage-assets/sprites/pencil.png',
  },
  {
    id: 'rocket',
    labelId: 'Roket',
    labelEn: 'Rocket',
    category: 'stem',
    desc: 'Eksplorasi lintasan spiral & antariksa',
    img: './stage-assets/sprites/rocket.png',
  },
  {
    id: 'astronaut',
    labelId: 'Astronot',
    labelEn: 'Astronaut',
    category: 'stem',
    desc: 'Penjelajah ruang angkasa & cerita interaktif',
    img: './stage-assets/sprites/astronaut.png',
  },
  {
    id: 'rover',
    labelId: 'Mobil Riset',
    labelEn: 'Rover',
    category: 'stem',
    desc: 'Simulasi belok kanan/kiri dan jarak tempuh',
    img: './stage-assets/sprites/rover.png',
  },
  {
    id: 'bird',
    labelId: 'Burung',
    labelEn: 'Bird',
    category: 'nature',
    desc: 'Cocok untuk uji percabangan & sensor arah',
    img: './stage-assets/sprites/bird.png',
  },
  {
    id: 'submarine',
    labelId: 'Kapal Selam',
    labelEn: 'Submarine',
    category: 'nature',
    desc: 'Navigasi koordinat Y positif dan negatif',
    img: './stage-assets/sprites/submarine.png',
  },
];

export const BACKDROP_CATALOG = [
  {
    id: 'grid',
    labelId: 'Grid X-Y Berangka',
    labelEn: 'Grid X-Y',
    category: 'coord',
    kind: 'vector',
    desc: 'Sumbu Kartesius lengkap dengan angka koordinat',
  },
  {
    id: 'graph',
    labelId: 'Kertas Milimeter',
    labelEn: 'Graph 20px',
    category: 'coord',
    kind: 'vector',
    desc: 'Grid rapat 20px untuk gambar geometri presisi',
  },
  {
    id: 'plain',
    labelId: 'Polos Putih',
    labelEn: 'Plain White',
    category: 'coord',
    kind: 'vector',
    desc: 'Kanvas putih bersih untuk menggambar bebas',
  },
  {
    id: 'target',
    labelId: 'Sasaran Target',
    labelEn: 'Target Stage',
    category: 'coord',
    kind: 'vector',
    desc: 'Dilengkapi titik sasaran merah untuk uji sensor',
  },
  {
    id: 'space',
    labelId: 'Antariksa',
    labelEn: 'Space',
    category: 'scene',
    kind: 'image',
    img: './stage-assets/backdrops/space.webp',
    desc: 'Nebula, bintang, dan planet di luar angkasa',
  },
  {
    id: 'ocean',
    labelId: 'Bawah Laut',
    labelEn: 'Underwater',
    category: 'scene',
    kind: 'image',
    img: './stage-assets/backdrops/ocean.webp',
    desc: 'Air jernih dengan terumbu karang di dasar laut',
  },
  {
    id: 'sky_park',
    labelId: 'Langit & Taman',
    labelEn: 'Sky & Park',
    category: 'scene',
    kind: 'image',
    img: './stage-assets/backdrops/sky_park.webp',
    desc: 'Langit biru cerah dan padang rumput hijau',
  },
  {
    id: 'city',
    labelId: 'Peta Kota',
    labelEn: 'City Map',
    category: 'scene',
    kind: 'image',
    img: './stage-assets/backdrops/city.webp',
    desc: 'Persimpangan jalan & taman kota untuk navigasi',
  },
];

export function getSpriteMeta(id) {
  return SPRITE_CATALOG.find((s) => s.id === id) || SPRITE_CATALOG[0];
}

export function getBackdropMeta(id) {
  return BACKDROP_CATALOG.find((b) => b.id === id) || BACKDROP_CATALOG[0];
}
