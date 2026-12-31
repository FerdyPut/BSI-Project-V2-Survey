// Menerjemahkan ucapan menjadi perintah JSON untuk dashboard.
const ATURAN = `Kamu penerjemah perintah suara (bahasa Indonesia santai) untuk dashboard survei toko.
Balas HANYA JSON: {"aksi":"toko|area|alamat|detail|reset|tidak_paham","area":null,"urutan":"tertinggi|terendah","peringkat":1,"alamat":null,"brand":null,"cbp":null,"tipe":null}
- toko: peringkat toko berdasarkan omset di suatu area. Jika area disebut atau diwarisi dari riwayat, pakai aksi ini.
- area: peringkat area berdasarkan omset (tidak ada area tertentu, atau bertanya daerah/kota mana).
- alamat: mencari nama toko dari alamat. Isi "alamat" dengan potongan alamat yang diucapkan.
- detail: menampilkan tabel produk (brand, cbp, area, tipe).
- reset: mengosongkan filter.
Pertanyaan lanjutan ("juara 2 siapa", "kalau di Solo?") mewarisi isian dari riwayat terakhir lalu ubah yang disebut saja.
area, brand, tipe harus persis salah satu dari daftar yang diberikan, atau null.`;

export default async (req) => {
  const balas = (isi, status = 200) => Response.json(isi, { status });
  if (req.method !== 'POST') return balas({ error: 'Gunakan POST' }, 405);
  const asal = req.headers.get('origin');
  if (asal && new URL(asal).host !== new URL(req.url).host) return balas({ error: 'Ditolak' }, 403);
  const key = process.env.GEMINI_API_KEY;
  if (!key) return balas({ error: 'GEMINI_API_KEY belum diisi' }, 500);
  try {
    const { teks = '', riwayat = [], area = [], brand = [], tipe = [] } = await req.json();
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite';
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: ATURAN }] },
        contents: [{ role: 'user', parts: [{ text: JSON.stringify({ daftar: { area, brand, tipe }, riwayat: riwayat.slice(-6), ucapan: String(teks).slice(0, 300) }) }] }],
        generationConfig: { responseMimeType: 'application/json' }
      })
    });
    if (!res.ok) return balas({ error: 'Gemini kode ' + res.status }, 502);
    const data = await res.json();
    return balas(JSON.parse(data.candidates[0].content.parts.map(p => p.text || '').join('')));
  } catch (e) {
    return balas({ error: 'Gagal memproses' }, 500);
  }
};
