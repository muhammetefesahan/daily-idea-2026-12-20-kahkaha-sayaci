// Kahkaha Sayacı — hesap çekirdeği (arayüzden bağımsız, test edilebilir)
// Ses, 50 ms'lik dilimlerin ses düzeyine (dBFS) çevrilir. Odanın "olağan" sesi kayan bir pencerenin
// alt yüzdeliğiyle izlenir; bunun belirgin üstüne çıkan ve yeterince süren bölümler kahkaha sayılır.

export const ADIM = 50;                 // ms, bir ses dilimi
export const VARSAYILAN = {
  esik: 10,        // dB: olağan sesin bu kadar üstü kahkaha sayılır
  enAz: 300,       // ms: bundan kısa sesler (öksürük, bardak) sayılmaz
  birlesme: 400,   // ms: aradaki boşluk bundan kısaysa iki parça tek kahkaha
  enCok: 15000,    // ms: bundan uzun "kahkaha" aslında oda sesinin değişmesidir, sayılmaz
  pencere: 10000,  // ms: olağan sesin hesaplandığı geçmiş pencere
  yuzdelik: 0.5,   // pencerenin ortancası olağan ses sayılır (sahnedeki konuşma)
  isinma: 5000,    // ms: ilk bu kadar süre odanın sesi öğrenilir, kahkaha aranmaz
};
export const UZUN_SESSIZLIK = 30000;    // ms: bundan uzun kahkahasız aralıklar "ölü bölge"

// ---------- Ses düzeyi ----------
export function dbFS(ornekler) {
  let t = 0;
  for (let i = 0; i < ornekler.length; i++) t += ornekler[i] * ornekler[i];
  const rms = Math.sqrt(t / Math.max(1, ornekler.length));
  return 20 * Math.log10(Math.max(rms, 1e-9));
}

// Her dilim için geçmiş penceredeki ortanca (yalnızca geçmişe bakar). tabanEkle canlı dinlerken
// diziyi kaldığı yerden uzatır; tabanSerisi baştan hesaplar. İkisi aynı sonucu verir.
export function tabanEkle(db, taban, ayar = VARSAYILAN) {
  const W = Math.max(1, Math.round(ayar.pencere / ADIM)), adim = 5;
  for (let i = taban.length; i < db.length; i++) {
    if (i % adim === 0 || i < adim) {
      const p = db.slice(Math.max(0, i - W + 1), i + 1).sort((a, b) => a - b);
      taban.push(p[Math.floor((p.length - 1) * ayar.yuzdelik)]);
    } else taban.push(taban[i - 1]);
  }
  return taban;
}
export function tabanSerisi(db, ayar = VARSAYILAN) { return tabanEkle(db, [], ayar); }

// ---------- Kahkaha bulma ----------
export function olaylarBul(db, ayar = VARSAYILAN, taban = tabanSerisi(db, ayar)) {
  const parcalar = [];
  let bas = -1;
  for (let i = 0; i <= db.length; i++) {
    const ust = i < db.length && i * ADIM >= ayar.isinma && db[i] > taban[i] + ayar.esik;
    if (ust && bas < 0) bas = i;
    if (!ust && bas >= 0) { parcalar.push([bas, i]); bas = -1; }
  }
  // yakın parçaları birleştir
  const bir = [];
  for (const p of parcalar) {
    const o = bir.at(-1);
    if (o && (p[0] - o[1]) * ADIM < ayar.birlesme) o[1] = p[1]; else bir.push([...p]);
  }
  return bir.map(([a, b]) => {
    let tepe = a, guc = -Infinity;
    for (let i = a; i < b; i++) { const g = db[i] - taban[i]; if (g > guc) { guc = g; tepe = i; } }
    return { bas: a * ADIM, son: b * ADIM, sure: (b - a) * ADIM, guc, tepe: tepe * ADIM, kaynak: 'ses' };
  }).filter(o => o.sure >= ayar.enAz && o.sure <= ayar.enCok);
}

// Elle "güldüler" dokunuşları. Bir ses kahkahasına 1,5 sn'den yakın dokunuş aynı kahkaha sayılır
export const DOKUNUS_SURE = 1000;
export function birlestir(sesOlaylari, dokunuslar) {
  const sonuc = sesOlaylari.map(o => ({ ...o }));
  for (const t of [...dokunuslar].sort((a, b) => a - b)) {
    // yalnızca mikrofonun bulduğu kahkahalarla eşleştir: art arda iki dokunuş iki ayrı kahkahadır
    const yakin = sonuc.find(o => o.kaynak === 'ses' && t >= o.bas - 1500 && t <= o.son + 1500);
    if (yakin) { yakin.onayli = true; continue; }
    sonuc.push({ bas: t, son: t + DOKUNUS_SURE, sure: DOKUNUS_SURE, guc: null, tepe: t, kaynak: 'dokunus' });
  }
  return sonuc.sort((a, b) => a.bas - b.bas);
}

// ---------- Özet ----------
function sessizlikler(olaylar, bas, son) {
  const l = [];
  let t = bas;
  for (const o of olaylar) {
    if (o.bas > t) l.push({ bas: t, son: o.bas, sure: o.bas - t });
    t = Math.max(t, o.son);
  }
  if (son > t) l.push({ bas: t, son, sure: son - t });
  return l;
}
export function ozet(olaylar, toplam, bolumBaslari = [], adlar = []) {
  const dk = toplam / 60000;
  const ses = olaylar.filter(o => o.guc !== null);
  const sess = sessizlikler(olaylar, 0, toplam);
  const sinirlar = [0, ...bolumBaslari.filter(b => b > 0 && b < toplam).sort((a, b) => a - b), toplam];
  const bolumler = [];
  for (let i = 0; i < sinirlar.length - 1; i++) {
    const a = sinirlar[i], b = sinirlar[i + 1];
    const ic = olaylar.filter(o => o.bas >= a && o.bas < b);
    const s = sessizlikler(ic, a, b);
    bolumler.push({
      ad: adlar[i] || `Bölüm ${i + 1}`, bas: a, son: b, sure: b - a, sayi: ic.length,
      dakikada: (b - a) > 0 ? ic.length / ((b - a) / 60000) : 0,
      enUzunSessizlik: s.reduce((m, x) => Math.max(m, x.sure), 0),
    });
  }
  return {
    sayi: olaylar.length,
    dakikada: dk > 0 ? olaylar.length / dk : 0,
    gulmeOrani: toplam > 0 ? Math.min(1, olaylar.reduce((t, o) => t + o.sure, 0) / toplam) : 0,
    enUzunSessizlik: sess.reduce((m, x) => (x.sure > m.sure ? x : m), { bas: 0, son: 0, sure: 0 }),
    oluBolgeler: sess.filter(x => x.sure >= UZUN_SESSIZLIK),
    enGuclu: ses.reduce((m, o) => (!m || o.guc > m.guc ? o : m), null),
    bolumler,
  };
}

// ---------- Örnek set (deneme için, tohumlu rastgele) ----------
export function ornekSet(tohum = 2012) {
  let s = tohum;
  const r = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const gauss = () => { let t = 0; for (let i = 0; i < 6; i++) t += r(); return t - 3; };
  const toplam = 6 * 60000, n = toplam / ADIM;
  const db = new Array(n);
  // konuşma ve kısa nefes araları
  let konusuyor = true, kalan = 0;
  for (let i = 0; i < n; i++) {
    if (--kalan <= 0) { konusuyor = !konusuyor; kalan = konusuyor ? 20 + Math.floor(r() * 80) : 4 + Math.floor(r() * 8); }
    db[i] = (konusuyor ? -30 : -44) + gauss() * 1.6;
  }
  // bölümler: farklı tempoda kahkahalar
  const bolumler = [0, 75000, 170000, 270000];
  const adlar = ['Açılış', 'Kayınvalide', 'Otobüs', 'Kapanış'];
  const araliklar = [14000, 9000, 26000, 8000];
  const kahkahalar = [];
  for (let b = 0; b < bolumler.length; b++) {
    const son = bolumler[b + 1] ?? toplam;
    for (let t = bolumler[b] + araliklar[b] * (0.6 + r() * 0.5); t < son - 3000; t += araliklar[b] * (0.6 + r() * 0.8)) {
      const sure = 900 + r() * 2600, guc = 12 + r() * 10;
      kahkahalar.push({ bas: Math.round(t / ADIM) * ADIM, sure: Math.round(sure / ADIM) * ADIM, guc });
    }
  }
  for (const k of kahkahalar) {
    const a = k.bas / ADIM, b = a + k.sure / ADIM;
    for (let i = a; i < b && i < n; i++) {
      const f = Math.min(1, (i - a + 1) / 4, (b - i) / 6); // hızlı yükselip yavaş sönen
      db[i] = Math.max(db[i], -30 + k.guc * f + gauss());
    }
  }
  return { db, toplam, bolumler: bolumler.slice(1), adlar, kahkahalar };
}
