// index.html'i üretir: sayfa.html şablonuna style.css'i ve core.mjs + app.mjs'i gömer.
// Böylece index.html'e çift tıklayınca da çalışır (tarayıcılar dosyadan açılan sayfada ayrı modül dosyası yüklemez).
// Kullanım: node yap.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const oku = f => readFileSync(new URL(f, import.meta.url), 'utf8');

export function uret() {
const sablon = oku('sayfa.html');
const stil = oku('style.css');
// core.mjs'in "export" sözcüklerini, app.mjs'in core'dan "import" satırını kaldırıp ikisini tek betikte birleştir
const core = oku('core.mjs').replace(/^export (?=(const|function|let|class) )/gm, '');
const app = oku('app.mjs').replace(/^import [^;]+ from '\.\/core\.mjs';\n/m, '');
if (/^export /m.test(core) || /^import /m.test(app)) throw new Error('Birleştirme sonrası export/import kaldı');
if (!sablon.includes('/*STIL*/') || !sablon.includes('/*BETIK*/')) throw new Error('Şablonda yer tutucu yok');
// "</script" ya da "</style" geçerse gömülü blok erken kapanır
if (/<\/script/i.test(core + app) || /<\/style/i.test(stil)) throw new Error('Gömülecek içerikte kapanış etiketi var');
return sablon.replace('/*STIL*/', () => '\n' + stil).replace('/*BETIK*/', () => `\n// ---- core.mjs ----\n${core}\n// ---- app.mjs ----\n${app}`);
}

// Doğrudan çalıştırılınca dosyayı yaz (testten içe aktarılınca yazma)
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = uret();
  writeFileSync(new URL('index.html', import.meta.url), html);
  console.log(`index.html yazıldı (${html.length.toLocaleString('tr-TR')} karakter).`);
}
