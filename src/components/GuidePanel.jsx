const GUIDE_ITEMS = [
  { name: 'Logic / Logika', color: '#d1c4e9', text: 'Membandingkan nilai (=, ≤, ≥, <, >) dan percabangan if / do / else.' },
  { name: 'Loops / Perulangan', color: '#a5d6a7', text: 'Mengulang perintah: repeat N times, repeat while, atau count with i.' },
  { name: 'Math / Matematika', color: '#2196f3', text: 'Angka, tambah/kurang/kali/bagi, round down (bulat ke bawah), dan remainder (mod).' },
  { name: 'Text / Teks & Cetak', color: '#ffca28', text: 'print / cetak untuk mencetak baris baru, write di baris sama, dan prompt untuk input.' },
  { name: 'Lists / Daftar', color: '#4db6ac', text: 'Membuat daftar nilai (create list with), mengambil elemen ke-# (get #), dan mengurutkan (sort).' },
  { name: 'Variables / Variabel', color: '#ef9a9a', text: 'Menyimpan data (set ... to ...) dan menambah nilainya (change ... by ...).' },
  { name: 'Functions / Fungsi', color: '#d7ccc8', text: 'Membuat modul reusable: pakai return untuk Function atau tanpa return untuk Procedure.' },
  { name: 'Draw / Gambar (Turtle)', color: '#00acc1', text: 'Blok gambar khas Blockly: moveForward, turnRight/Left, warna acak/RGB, dan tulis teks di kanvas.' },
  { name: 'Sprite / Karakter', color: '#ff7043', text: 'Memilih karakter (Robot, Kura-kura, Pena, Roket, Astronot, Mobil, Burung, Kapal Selam), latar panggung, pantul tepi, dan sensor posisi/target.' },
  { name: 'Sound / Suara (Music)', color: '#ec407a', text: 'Memainkan nada musik C4–E5 dan efek suara offline (cocok untuk latihan Function/Procedure).' },
];

export default function GuidePanel() {
  return (
    <div className="bs-tab-body">
      <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>
        Arti Warna Kategori Blok
      </div>
      <div className="bs-guide-list">
        {GUIDE_ITEMS.map((g) => (
          <div key={g.name} className="bs-guide-item" style={{ borderLeftColor: g.color }}>
            <b>{g.name}</b>
            <span>{g.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
