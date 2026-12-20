import { ADIM, VARSAYILAN, dbFS, tabanEkle, olaylarBul, birlestir, ozet, ornekSet } from './core.mjs';

const $ = id => document.getElementById(id);
const ANAHTAR = 'kahkaha-sayaci-v1';
const CANLI_PENCERE = 30000;

// ---------- Durum ----------
const bosGosteri = () => ({ mod: null, db: [], toplam: 0, bolumler: [], adlar: [], dokunuslar: [] });
let g = bosGosteri();
let taban = [];
let ayar = { ...VARSAYILAN };
let sonuc = { olaylar: [], z: ozet([], 0) };
let kayit = null; // { baslangic, ses, analiz, akis, zamanlayici, tampon }

// ---------- Biçimler ----------
const sureYaz = ms => {
  const s = Math.max(0, Math.round(ms / 1000)), dk = Math.floor(s / 60), sa = Math.floor(dk / 60);
  return sa ? `${sa}:${String(dk % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${dk}:${String(s % 60).padStart(2, '0')}`;
};
const sn = ms => `${(ms / 1000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })} sn`;
const ondalik = (x, b = 1) => x.toLocaleString('tr-TR', { minimumFractionDigits: b, maximumFractionDigits: b });

// ---------- Saklama ----------
function kaydet() {
  try {
    localStorage.setItem(ANAHTAR, JSON.stringify({
      ayar: { esik: ayar.esik, enAz: ayar.enAz, birlesme: ayar.birlesme },
      g: { ...g, db: g.db.map(v => Math.round(v * 10)) },
    }));
  } catch { /* depolama dolu ya da kapalı: sessizce geç */ }
}
function yukle() {
  try {
    const v = JSON.parse(localStorage.getItem(ANAHTAR) || 'null');
    if (!v) return;
    Object.assign(ayar, v.ayar || {});
    if (v.g && Array.isArray(v.g.db)) { g = { ...bosGosteri(), ...v.g, db: v.g.db.map(x => x / 10) }; taban = tabanEkle(g.db, []); }
  } catch { /* bozuk kayıt: boş başla */ }
}

// ---------- Hesap ----------
function hesapla() {
  const ses = g.db.length ? olaylarBul(g.db, ayar, taban) : [];
  const olaylar = birlestir(ses, g.dokunuslar);
  sonuc = { olaylar, z: ozet(olaylar, g.toplam, g.bolumler, g.adlar) };
}

// ---------- Kayıt ----------
async function mikrofonlaBasla() {
  $('mikHata').hidden = true;
  if (!navigator.mediaDevices?.getUserMedia) return mikHata('Bu tarayıcı mikrofona izin vermiyor. "Sadece dokunarak say" ile devam edebilirsin.');
  let akis;
  try {
    // tarayıcının ses düzeltmeleri kahkahayı bastırmasın diye kapalı
    akis = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) {
    return mikHata(e && e.name === 'NotAllowedError'
      ? 'Mikrofon izni verilmedi. Adres çubuğundaki izin simgesinden açabilir ya da "Sadece dokunarak say" ile devam edebilirsin.'
      : 'Mikrofon açılamadı. Sayfayı dosyadan açtıysan bazı tarayıcılar mikrofona izin vermez; "Sadece dokunarak say" ile devam edebilirsin.');
  }
  const ses = new (window.AudioContext || window.webkitAudioContext)();
  const analiz = ses.createAnalyser();
  analiz.fftSize = 2048;
  ses.createMediaStreamSource(akis).connect(analiz);
  basla('mikrofon', { ses, analiz, akis, tampon: new Float32Array(analiz.fftSize) });
}
function mikHata(m) { $('mikHata').textContent = m; $('mikHata').hidden = false; }

function basla(mod, ek = {}) {
  g = bosGosteri(); g.mod = mod; taban = [];
  kayit = { baslangic: performance.now(), say: 0, ...ek };
  kayit.zamanlayici = setInterval(tik, ADIM);
  kayit.kayitZamanlayici = setInterval(kaydet, 10000);
  guncelle();
}

function tik() {
  if (!kayit) return;
  const gecen = performance.now() - kayit.baslangic;
  if (kayit.analiz) {
    kayit.analiz.getFloatTimeDomainData(kayit.tampon);
    const d = dbFS(kayit.tampon);
    // sekme arka plandayken zamanlayıcı yavaşlar: kaçan dilimleri son ölçümle doldur ki zaman ekseni kaymasın
    const hedef = Math.floor(gecen / ADIM);
    while (g.db.length < hedef) g.db.push(d);
    tabanEkle(g.db, taban, ayar);
    g.toplam = g.db.length * ADIM;
  } else g.toplam = gecen;
  if (++kayit.say % 20 === 0) { hesapla(); sonuclariCiz(); }
  canliGuncelle();
}

function durdur() {
  if (!kayit) return;
  clearInterval(kayit.zamanlayici); clearInterval(kayit.kayitZamanlayici);
  kayit.akis?.getTracks().forEach(t => t.stop());
  kayit.ses?.close();
  kayit = null;
  kaydet(); guncelle();
}

function simdi() { return kayit ? (kayit.analiz ? g.db.length * ADIM : performance.now() - kayit.baslangic) : 0; }

function guldu() {
  if (!kayit) return;
  g.dokunuslar.push(Math.round(simdi()));
  const d = $('guldu'); d.classList.add('parla'); setTimeout(() => d.classList.remove('parla'), 180);
  hesapla(); guncelle();
}
function yeniBolum() {
  if (!kayit) return;
  const t = Math.round(simdi());
  if (t - (g.bolumler.at(-1) || 0) < 2000) return; // yanlışlıkla iki kez basma
  g.bolumler.push(t);
  hesapla(); guncelle();
}

// ---------- Çizim ----------
// tuvali ekrandaki genişliğine ve ekranın piksel yoğunluğuna göre boyutlar; yazılar hep okunur boyda kalır
function tuvalHazirla(c, yukseklik) {
  const dpr = window.devicePixelRatio || 1, w = Math.round(c.clientWidth || c.width);
  if (c.width !== Math.round(w * dpr) || c.height !== Math.round(yukseklik * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(yukseklik * dpr); }
  const ctx = c.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, yukseklik);
  return [ctx, w, yukseklik];
}
// dB değerini dikey konuma çevirir (−70 … −10 dB)
const yDb = (d, h) => h - 14 - (Math.min(-10, Math.max(-70, d)) + 70) / 60 * (h - 28);

function canliCiz() {
  const c = $('canli'), [ctx, W, H] = tuvalHazirla(c, 180);
  const son = kayit ? simdi() : g.toplam, bas = son - CANLI_PENCERE, x = t => (t - bas) / CANLI_PENCERE * W;
  // ızgara
  ctx.fillStyle = '#c9b9a0'; ctx.font = '11px Rubik, sans-serif';
  for (const d of [-60, -40, -20]) {
    ctx.strokeStyle = '#1f1214'; ctx.beginPath(); ctx.moveTo(0, yDb(d, H)); ctx.lineTo(W, yDb(d, H)); ctx.stroke();
    ctx.fillText(`${d} dB`, 6, yDb(d, H) - 3);
  }
  // kahkahalar
  for (const o of sonuc.olaylar) {
    if (o.son < bas) continue;
    ctx.fillStyle = o.kaynak === 'dokunus' ? 'rgba(95,215,255,.22)' : 'rgba(255,207,58,.22)';
    ctx.fillRect(x(o.bas), 0, Math.max(3, x(o.son) - x(o.bas)), H);
  }
  if (g.db.length) {
    const i0 = Math.max(0, Math.floor(bas / ADIM));
    const cizgi = (f, renk, kesik) => {
      ctx.strokeStyle = renk; ctx.lineWidth = 2; ctx.setLineDash(kesik ? [6, 5] : []); ctx.beginPath();
      for (let i = i0; i < g.db.length; i++) { const px = x(i * ADIM), py = yDb(f(i), H); i === i0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
      ctx.stroke(); ctx.setLineDash([]);
    };
    cizgi(i => taban[i], '#c9b9a0', true);
    cizgi(i => taban[i] + ayar.esik, '#c8322b', true);
    cizgi(i => g.db[i], '#ffcf3a', false);
    if (kayit && son < ayar.isinma) { ctx.fillStyle = '#fff1d2'; ctx.font = '600 14px Rubik, sans-serif'; ctx.fillText('Salonun sesini öğreniyorum…', 14, 24); }
  } else {
    ctx.fillStyle = '#c9b9a0'; ctx.font = '600 14px Rubik, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(kayit ? 'Mikrofon kapalı: kahkahaları düğmeyle say.' : 'Dinlemeye başlayınca ses düzeyi burada akar.', W / 2, H / 2);
    ctx.textAlign = 'left';
    for (const t of g.dokunuslar) if (t > bas) { ctx.fillStyle = '#5fd7ff'; ctx.fillRect(x(t) - 2, H - 40, 4, 30); }
  }
}

function cizelgeCiz() {
  const c = $('cizelge'), [ctx, W, H] = tuvalHazirla(c, 240);
  const ust = 26, alt = H - 22, z = sonuc.z, T = g.toplam;
  if (!T) {
    ctx.fillStyle = '#c9b9a0'; ctx.font = '600 15px Rubik, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('Henüz gösteri yok. Dinlemeye başla ya da örnek gösteriyi yükle.', W / 2, H / 2); ctx.textAlign = 'left';
    return;
  }
  const x = t => t / T * W;
  // ölü bölgeler
  ctx.fillStyle = 'rgba(200,50,43,.28)';
  for (const s of z.oluBolgeler) ctx.fillRect(x(s.bas), ust, x(s.son) - x(s.bas), alt - ust);
  // ses düzeyi: piksel başına en yüksek değer
  if (g.db.length) {
    ctx.fillStyle = 'rgba(201,185,160,.16)';
    const n = g.db.length;
    for (let px = 0; px < W; px++) {
      const a = Math.floor(px / W * n), b = Math.max(a + 1, Math.floor((px + 1) / W * n));
      let m = -Infinity; for (let i = a; i < b && i < n; i++) m = Math.max(m, g.db[i]);
      const y = yDb(m, H - 8); ctx.fillRect(px, Math.max(ust, y), 1, alt - Math.max(ust, y));
    }
  }
  // kahkahalar: yükseklik = güç
  const enGuc = Math.max(20, ...sonuc.olaylar.map(o => o.guc || 0));
  for (const o of sonuc.olaylar) {
    const h = o.guc === null ? (alt - ust) * 0.55 : (alt - ust) * (0.25 + 0.75 * o.guc / enGuc);
    ctx.fillStyle = o.kaynak === 'dokunus' ? '#5fd7ff' : '#ffcf3a';
    ctx.fillRect(x(o.bas), alt - h, Math.max(2, x(o.son) - x(o.bas)), h);
  }
  // en güçlü kahkaha
  if (z.enGuclu) {
    const px = x(z.enGuclu.bas), h = (alt - ust) * (0.25 + 0.75 * z.enGuclu.guc / enGuc);
    ctx.fillStyle = '#fff1d2'; ctx.font = '600 12px Rubik, sans-serif';
    ctx.textAlign = px > W - 90 ? 'right' : 'left';
    ctx.fillText('★ en güçlü', px + (px > W - 90 ? -4 : 6), Math.max(ust + 12, alt - h + 10)); ctx.textAlign = 'left';
  }
  // bölüm sınırları ve adları
  ctx.font = '600 12px Rubik, sans-serif';
  z.bolumler.forEach((b, i) => {
    const px = x(b.bas);
    if (i) { ctx.strokeStyle = '#fff1d2'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(px, 4); ctx.lineTo(px, alt); ctx.stroke(); ctx.setLineDash([]); }
    ctx.fillStyle = '#ffcf3a';
    const gen = x(b.son) - px - 8;
    let ad = b.ad; while (ad.length > 1 && ctx.measureText(ad).width > gen) ad = ad.slice(0, -2) + '…';
    if (gen > 14) ctx.fillText(ad, px + 5, 15);
  });
  // zaman ekseni
  ctx.fillStyle = '#c9b9a0'; ctx.font = '11px Rubik, sans-serif';
  const adimDk = [1, 2, 5, 10, 15, 30, 60].find(a => T / 60000 / a <= 8) || 120;
  for (let t = 0; t <= T; t += adimDk * 60000) {
    ctx.textAlign = t === 0 ? 'left' : t > T - 30000 ? 'right' : 'center';
    ctx.fillText(sureYaz(t), t === 0 ? 2 : x(t), H - 6);
  }
  ctx.textAlign = 'left';
}

// ---------- Ekran ----------
function sonuclariCiz() {
  const z = sonuc.z, var_ = g.toplam > 0;
  $('kSayi').textContent = var_ ? z.sayi : '–';
  $('kDakika').textContent = var_ ? ondalik(z.dakikada) : '–';
  $('kSessiz').textContent = var_ ? sureYaz(z.enUzunSessizlik.sure) : '–';
  $('kOran').textContent = var_ ? `%${ondalik(z.gulmeOrani * 100)}` : '–';
  $('canliSayi').textContent = z.sayi;
  $('ozetCumle').innerHTML = ozetCumle();
  bolumTablosu();
  cizelgeCiz();
}

function ozetCumle() {
  const z = sonuc.z;
  if (!g.toplam) return 'Gösteri başlayınca sonuçlar burada belirir.';
  const p = [];
  p.push(`Gösteri <b>${sureYaz(g.toplam)}</b> sürdü; ortalama <b>${sn(z.sayi ? g.toplam / z.sayi : g.toplam)}</b> arayla bir kahkaha geldi.`);
  if (z.enUzunSessizlik.sure > 0 && z.sayi) p.push(`En uzun sessizlik <b>${sureYaz(z.enUzunSessizlik.bas)}</b> ile <b>${sureYaz(z.enUzunSessizlik.son)}</b> arası.`);
  if (z.oluBolgeler.length) p.push(`30 saniyeden uzun gülünmeyen <b>${z.oluBolgeler.length}</b> yer var; çizelgede kırmızı.`);
  if (z.enGuclu) p.push(`En güçlü kahkaha <b>${sureYaz(z.enGuclu.bas)}</b> anında, olağan sesin <b>${ondalik(z.enGuclu.guc)} dB</b> üstünde.`);
  const elle = sonuc.olaylar.filter(o => o.kaynak === 'dokunus').length;
  if (elle && g.db.length) p.push(`<b>${elle}</b> kahkahayı mikrofon kaçırdı, sen saydın.`);
  return p.join(' ');
}

function bolumTablosu() {
  const b = sonuc.z.bolumler, tb = $('bolumler');
  if (!g.toplam) { tb.innerHTML = '<tr><td colspan="5" class="not">Henüz bölüm yok. Dinlerken "Yeni bölüm başlat" ile gösteriyi parçalara ayırabilirsin.</td></tr>'; return; }
  const enCok = Math.max(...b.map(x => x.dakikada));
  const iyi = b.length > 1 ? b.indexOf(b.reduce((m, x) => (x.dakikada > m.dakikada ? x : m))) : -1;
  const kotu = b.length > 1 ? b.indexOf(b.reduce((m, x) => (x.dakikada < m.dakikada ? x : m))) : -1;
  // odaktaki ad kutusunu yeniden çizmeyelim (yazarken imleç kaçmasın)
  const odak = document.activeElement?.dataset?.bolum;
  if (odak !== undefined && tb.children.length === b.length) {
    b.forEach((x, i) => { const r = tb.children[i]; r.className = i === iyi ? 'en-iyi' : i === kotu ? 'en-kotu' : ''; r.children[1].textContent = sureYaz(x.sure); r.children[2].textContent = x.sayi; r.children[3].innerHTML = dakikaHucre(x, enCok); r.children[4].textContent = sureYaz(x.enUzunSessizlik); });
    return;
  }
  tb.innerHTML = '';
  b.forEach((x, i) => {
    const r = document.createElement('tr');
    r.className = i === iyi ? 'en-iyi' : i === kotu ? 'en-kotu' : '';
    const ad = document.createElement('input');
    ad.value = x.ad; ad.dataset.bolum = i; ad.setAttribute('aria-label', `${i + 1}. bölümün adı`);
    ad.addEventListener('input', () => { g.adlar[i] = ad.value.trim(); hesapla(); cizelgeCiz(); $('ozetCumle').innerHTML = ozetCumle(); kaydet(); });
    const td = document.createElement('td'); td.append(ad); r.append(td);
    r.insertAdjacentHTML('beforeend', `<td>${sureYaz(x.sure)}</td><td>${x.sayi}</td><td>${dakikaHucre(x, enCok)}</td><td class="gizle-dar">${sureYaz(x.enUzunSessizlik)}</td>`);
    tb.append(r);
  });
}
const dakikaHucre = (x, enCok) => `<span class="cubuk" style="width:${enCok > 0 ? Math.round(x.dakikada / enCok * 60) : 0}px"></span>${ondalik(x.dakikada)}`;

function canliGuncelle() {
  $('sure').textContent = sureYaz(simdi() || g.toplam);
  canliCiz();
}

function guncelle() {
  const k = !!kayit;
  $('baslatDugmeleri').hidden = k; $('kayitDugmeleri').hidden = !k;
  $('guldu').disabled = !k;
  const d = $('durum');
  d.textContent = k ? (kayit.analiz ? '● Dinliyor' : '● Sayıyor') : g.toplam ? 'Durdu' : 'Hazır';
  d.classList.toggle('canli', k);
  $('canliNot').hidden = g.mod === 'dokunus';
  ayarYaz();
  sonuclariCiz(); canliGuncelle();
}

function ayarYaz() {
  $('esik').value = ayar.esik; $('esikYaz').textContent = `${ayar.esik} dB`;
  $('enAz').value = ayar.enAz; $('enAzYaz').textContent = sn(ayar.enAz);
  $('birlesme').value = ayar.birlesme; $('birlesmeYaz').textContent = ayar.birlesme ? sn(ayar.birlesme) : 'kapalı';
}

function ozetMetni() {
  const z = sonuc.z, satir = [`Kahkaha Sayacı: ${sureYaz(g.toplam)} gösteri`,
    `${z.sayi} kahkaha · dakikada ${ondalik(z.dakikada)} · en uzun sessizlik ${sureYaz(z.enUzunSessizlik.sure)} · gülmeyle geçen %${ondalik(z.gulmeOrani * 100)}`, ''];
  for (const b of z.bolumler) satir.push(`${b.ad}: ${sureYaz(b.sure)}, ${b.sayi} kahkaha, dakikada ${ondalik(b.dakikada)}`);
  return satir.join('\n');
}

// ---------- Olaylar ----------
$('mikBaslat').addEventListener('click', mikrofonlaBasla);
$('elBaslat').addEventListener('click', () => { $('mikHata').hidden = true; basla('dokunus'); });
$('durdur').addEventListener('click', durdur);
$('guldu').addEventListener('click', guldu);
$('bolum').addEventListener('click', yeniBolum);
function ornegiYukle() {
  const s = ornekSet();
  g = { mod: 'ornek', db: s.db, toplam: s.toplam, bolumler: s.bolumler, adlar: s.adlar, dokunuslar: [] };
  taban = tabanEkle(g.db, []);
  hesapla(); kaydet(); guncelle();
}
$('ornek').addEventListener('click', ornegiYukle);
$('sil').addEventListener('click', () => {
  if (g.toplam && !confirm('Bu gösterinin bütün sayıları silinsin mi?')) return;
  durdur(); g = bosGosteri(); taban = []; localStorage.removeItem(ANAHTAR); hesapla(); guncelle();
});
for (const id of ['esik', 'enAz', 'birlesme']) {
  $(id).addEventListener('input', () => { ayar[id] = Number($(id).value); hesapla(); kaydet(); guncelle(); });
}
$('kopyala').addEventListener('click', async () => {
  const m = ozetMetni(), n = $('kopyaNot');
  try { await navigator.clipboard.writeText(m); n.textContent = 'Özet kopyalandı.'; }
  catch {
    const t = document.createElement('textarea'); t.value = m; document.body.append(t); t.select();
    n.textContent = document.execCommand('copy') ? 'Özet kopyalandı.' : 'Kopyalanamadı; tarayıcı izin vermedi.'; t.remove();
  }
  n.hidden = false; setTimeout(() => { n.hidden = true; }, 2500);
});
document.addEventListener('keydown', e => {
  if (e.code !== 'Space' || !kayit || /INPUT|TEXTAREA|BUTTON/.test(document.activeElement?.tagName)) return;
  e.preventDefault(); guldu();
});
window.addEventListener('resize', () => { cizelgeCiz(); canliCiz(); });
window.addEventListener('beforeunload', () => { if (kayit) kaydet(); });

yukle();
hesapla();
guncelle();
// adres #ornek ile biterse örnek gösteri açılır (paylaşmak ve denemek için)
if (location.hash === '#ornek') { ornegiYukle(); history.replaceState(null, '', location.pathname + location.search); }
