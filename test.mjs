import assert from 'node:assert/strict';
import {
  ADIM, VARSAYILAN, UZUN_SESSIZLIK, DOKUNUS_SURE, dbFS, tabanEkle, tabanSerisi, olaylarBul, birlestir, ozet, ornekSet,
} from './core.mjs';

let sayac = 0;
const kontrol = (ad, fn) => { try { fn(); sayac++; } catch (e) { console.error('✗ ' + ad); throw e; } };
const yakin = (a, b, tol = 1e-9, ad = '') => assert.ok(Math.abs(a - b) <= tol, `${ad} ${a} ≉ ${b}`);
const kesisir = (x, k) => x.bas <= k.bas + k.sure && x.son >= k.bas;
// sabit sesli bir oda + istenen yerlere "kahkaha" basan yardımcı
const oda = (sn, eklemeler = [], taban = -40) => {
  const db = new Array(Math.round(sn * 1000 / ADIM)).fill(taban);
  for (const [bas, sure, ust] of eklemeler) for (let i = bas / ADIM; i < (bas + sure) / ADIM; i++) db[i] = taban + ust;
  return db;
};

kontrol('ses düzeyi (dBFS)', () => {
  yakin(dbFS(new Float32Array(1024).fill(1)), 0, 1e-9);
  yakin(dbFS(new Float32Array(1024).fill(0.1)), -20, 1e-6);
  const sin = Float32Array.from({ length: 4800 }, (_, i) => Math.sin(i / 48 * 2 * Math.PI));
  yakin(dbFS(sin), -3.0103, 0.01, 'sinüs');            // tam ölçekli sinüs −3 dB
  assert.ok(dbFS(new Float32Array(512)) < -170);        // sessizlik sonlu ve çok düşük
});

kontrol('olağan ses: geçmişe bakan ortanca', () => {
  const db = oda(20, [[12000, 1000, 20]]);
  const t = tabanSerisi(db);
  for (let i = 0; i < db.length; i++) yakin(t[i], -40, 1e-9, `dilim ${i}`); // kısa kahkaha ortancayı kımıldatmaz
  // gelecekteki ses geçmişin tabanını değiştirmez (canlı ölçümle aynı sonuç)
  const t2 = tabanSerisi(db.slice(0, 200));
  for (let i = 0; i < 200; i++) assert.equal(t2[i], t[i]);
  // canlı dinlerken parça parça uzatmak, baştan hesaplamakla aynı
  const s = ornekSet(5), canli = [];
  for (let n = 0; n < s.db.length; n += 37) tabanEkle(s.db.slice(0, n), canli);
  tabanEkle(s.db, canli);
  assert.deepEqual(canli, tabanSerisi(s.db));
});

kontrol('tek kahkaha: başı, sonu, gücü', () => {
  const o = olaylarBul(oda(20, [[8000, 1500, 15]]));
  assert.equal(o.length, 1);
  assert.deepEqual([o[0].bas, o[0].son, o[0].sure], [8000, 9500, 1500]);
  yakin(o[0].guc, 15, 1e-9);
});

kontrol('kısa ses, uzun gürültü ve ısınma süresi sayılmaz', () => {
  assert.equal(olaylarBul(oda(20, [[8000, 200, 20]])).length, 0, 'öksürük');
  assert.equal(olaylarBul(oda(20, [[8000, 400, 8]])).length, 0, 'eşik altı');
  assert.equal(olaylarBul(oda(20, [[2000, 1500, 20]])).length, 0, 'ısınma');
  assert.equal(olaylarBul(oda(20, [[2000, 1500, 20]]), { ...VARSAYILAN, isinma: 0 }).length, 1, 'ısınmasız');
  // oda sesi kalıcı olarak yükselirse (müzik başladı) en fazla yarım pencere "kahkaha" sanılır, sonra alışılır
  const m = olaylarBul(oda(60, [[10000, 50000, 20]]));
  assert.equal(m.length, 1, 'müzik');
  assert.equal(m[0].bas, 10000); assert.ok(m[0].sure <= VARSAYILAN.pencere / 2 + 300, `${m[0].sure}`);
});

kontrol('yakın parçalar tek kahkaha, uzak parçalar iki kahkaha', () => {
  assert.equal(olaylarBul(oda(20, [[8000, 600, 15], [8900, 600, 15]])).length, 1);   // 300 ms boşluk
  assert.equal(olaylarBul(oda(20, [[8000, 600, 15], [9600, 600, 15]])).length, 2);   // 1 sn boşluk
});

kontrol('örnek gösteride kahkahaların hepsi bulunuyor, uydurma yok (40 tohum)', () => {
  let gercek = 0, bulunan = 0, uydurma = 0;
  for (let t = 1; t <= 40; t++) {
    const s = ornekSet(t * 97), o = olaylarBul(s.db);
    gercek += s.kahkahalar.length;
    bulunan += s.kahkahalar.filter(k => o.some(x => kesisir(x, k))).length;
    uydurma += o.filter(x => !s.kahkahalar.some(k => kesisir(x, k))).length;
  }
  assert.ok(gercek > 1000, `${gercek}`);
  assert.equal(bulunan, gercek); assert.equal(uydurma, 0);
});

kontrol('dokunuşlar: sesle aynı kahkahaysa onaylar, değilse yeni kahkaha', () => {
  const ses = olaylarBul(oda(30, [[8000, 1500, 15]]));
  const b = birlestir(ses, [8800, 10500, 20000]);
  assert.equal(b.length, 2);
  assert.equal(b[0].onayli, true); assert.equal(b[0].kaynak, 'ses');
  assert.deepEqual([b[1].bas, b[1].sure, b[1].kaynak, b[1].guc], [20000, DOKUNUS_SURE, 'dokunus', null]);
  assert.equal(ses[0].onayli, undefined, 'girdi değişmemeli');
  // mikrofonsuz: birbirine yakın dokunuşlar ayrı ayrı sayılır
  assert.equal(birlestir([], [1000, 1300, 2000, 2100]).length, 4);
});

kontrol('özet: sayı, dakikada kahkaha, en uzun sessizlik, ölü bölge', () => {
  const ol = [0, 1, 2].map(i => ({ bas: [10000, 20000, 70000][i], son: [11000, 22000, 71000][i], sure: [1000, 2000, 1000][i], guc: [12, 18, 14][i] }));
  const z = ozet(ol, 120000);
  assert.equal(z.sayi, 3); yakin(z.dakikada, 1.5);
  yakin(z.gulmeOrani, 4000 / 120000);
  assert.deepEqual([z.enUzunSessizlik.bas, z.enUzunSessizlik.son], [71000, 120000]); // 49 sn, 22–70 arası 48 sn
  assert.equal(z.oluBolgeler.length, 2);                // 22–70 sn ve 71–120 sn
  assert.ok(z.oluBolgeler.every(x => x.sure >= UZUN_SESSIZLIK));
  assert.equal(z.enGuclu.bas, 20000);
  const bos = ozet([], 0);
  assert.deepEqual([bos.sayi, bos.dakikada, bos.gulmeOrani, bos.enGuclu], [0, 0, 0, null]);
});

kontrol('bölümler: kahkahalar başladığı bölüme yazılır, toplamlar tutar', () => {
  const s = ornekSet(), o = olaylarBul(s.db), z = ozet(o, s.toplam, s.bolumler, s.adlar);
  assert.deepEqual(z.bolumler.map(b => b.ad), s.adlar);
  assert.equal(z.bolumler.reduce((t, b) => t + b.sayi, 0), z.sayi);
  assert.equal(z.bolumler.reduce((t, b) => t + b.sure, 0), s.toplam);
  for (const b of z.bolumler) yakin(b.dakikada, b.sayi / (b.sure / 60000), 1e-9);
  // sıralanmamış ve aralık dışı bölüm başları da düzgün işlenir
  const z2 = ozet(o, s.toplam, [270000, -5, 75000, 999999, 170000]);
  assert.deepEqual(z2.bolumler.map(b => b.bas), [0, 75000, 170000, 270000]);
  assert.equal(z2.bolumler[0].ad, 'Bölüm 1');
});

kontrol('örnek gösteri beklenen tabloyu veriyor', () => {
  const s = ornekSet(), z = ozet(olaylarBul(s.db), s.toplam, s.bolumler, s.adlar);
  const enCok = z.bolumler.reduce((m, b) => (b.dakikada > m.dakikada ? b : m));
  const enAz = z.bolumler.reduce((m, b) => (b.dakikada < m.dakikada ? b : m));
  assert.equal(enCok.ad, 'Kapanış'); assert.equal(enAz.ad, 'Otobüs');
  assert.equal(z.oluBolgeler.length, 1);
  assert.ok(z.oluBolgeler[0].bas >= 170000 && z.oluBolgeler[0].son <= 270000, 'ölü bölge Otobüs bölümünde');
});

console.log(`${sayac} kontrol geçti.`);

// index.html tek dosya ve kaynaklarla güncel mi (çift tıklayınca çalışsın diye)
{
  const { uret } = await import('./yap.mjs');
  const { readFileSync } = await import('node:fs');
  const h = readFileSync(new URL('index.html', import.meta.url), 'utf8');
  if (h !== uret()) throw new Error('index.html eski: node yap.mjs çalıştır');
  if (/<script[^>]+src=/.test(h) || /href="style\.css"/.test(h)) throw new Error('index.html ayrı dosya yüklüyor');
  console.log('index.html tek dosya ve güncel.');
}
