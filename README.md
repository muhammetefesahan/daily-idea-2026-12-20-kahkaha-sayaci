# 😂 Kahkaha Sayacı

![Kahkaha Sayacı bilgisayarda](ekran.png)

![Kahkaha Sayacı telefonda](ekran-telefon.png)

Aklıma bu geldi: bugün Japonya'da büyük bir komedi yarışmasının elemeleri konuşuluyordu. Sahneye çıkan biri için en dürüst geri bildirim salonun ne zaman güldüğü. Ben de telefonu sahnenin kenarına koyup kahkahaları sayan bir araç yaptım. Gösteri bitince hangi bölümde dakikada kaç kahkaha geldiğini, en uzun sessizliğin nerede olduğunu ve hangi esprinin en çok güldürdüğünü gösteriyor.

## Ben nasıl kullanıyorum?

1. `index.html` dosyasına çift tıklıyorum; sayfa tarayıcıda açılıyor, sunucu gerekmiyor.
2. **Mikrofonla dinle** deyip mikrofon izni veriyorum. İlk 5 saniye sayfa salonun olağan sesini öğreniyor; sonra olağan sesin belirgin üstüne çıkan her ses kahkaha sayılıyor.
3. Gösteride yeni bir konuya geçerken **Yeni bölüm başlat**'a basıyorum. Bölümlerin adını sonradan tabloda yazıyorum.
4. Mikrofon bir kahkahayı kaçırırsa **Güldüler!** düğmesine (ya da boşluk tuşuna) basıyorum. Mikrofonun zaten bulduğu bir kahkahaya basarsam aynı kahkaha iki kez sayılmıyor.
5. Mikrofon kullanmak istemezsem **Sadece dokunarak say** ile her kahkahada düğmeye basıyorum.
6. **Durdur** deyince sonuçlar duruyor:
   - **Sonuç:** kahkaha sayısı, dakikada kahkaha, en uzun sessizlik ve gösterinin ne kadarının gülmeyle geçtiği.
   - **Gösteri çizelgesi:** bütün gösteri tek bir çizgide. Her kahkaha bir çubuk, yüksekliği gücü. 30 saniyeden uzun gülünmeyen yerler kırmızı, en güçlü kahkaha yıldızlı.
   - **Bölüm bölüm:** her bölümün süresi, kahkaha sayısı, dakikada kahkahası ve en uzun arası. En çok güldüren bölüm yeşil, en az güldüren kırmızı.
7. **Hassasiyet** kartında eşiği, en kısa kahkaha süresini ve yakın seslerin birleştirilmesini değiştirebiliyorum. Değiştirince bütün gösteri yeniden sayılıyor.
8. **Özeti kopyala** sonuçları düz yazı olarak kopyalıyor.
9. Denemek için **Örnek gösteriyi yükle** 6 dakikalık uydurma bir gösteri açıyor. Adresin sonuna `#ornek` yazınca da açılıyor.

## Ben içeride ne yaptım?

- **Tek dosya:** `index.html` her şeyin içine gömülü olduğu tek bir dosya, çift tıklayınca açılsın diye (tarayıcılar dosyadan açılan sayfada ayrı JavaScript modül dosyasını yüklemiyor). Sayfanın iskeleti `sayfa.html`'de, stiller `style.css`'te, kod `core.mjs` ve `app.mjs`'te; `node yap.mjs` bunları birleştirip `index.html`'i üretiyor. Kaynaklardan birini değiştirirsem `node yap.mjs`'i yeniden çalıştırıyorum.
- `core.mjs` bütün hesabı içeriyor, `app.mjs` sadece ekranı çiziyor ve mikrofonu dinliyor.
- **Ses düzeyi:** her 50 milisaniyede mikrofonun son örneklerinin ortalama gücünü desibele (dBFS) çeviriyorum. Ses kaydedilmiyor; elimde yalnızca saniyede 20 sayı kalıyor.
- **Olağan ses:** her an için son 10 saniyenin ortancasını alıyorum. Ortanca, sahnedeki konuşmanın düzeyine oturuyor; kısa kahkahalar onu kımıldatmıyor. Yalnızca geçmişe baktığı için canlı ölçümle gösteri sonrası hesap aynı sonucu veriyor.
- **Kahkaha:** olağan sesin 10 dB üstüne çıkan ve en az 0,3 saniye süren bölümler. Aralarında 0,4 saniyeden kısa boşluk olan parçalar tek kahkaha sayılıyor. 15 saniyeden uzun süren "kahkaha" sayılmıyor; o, salonun sesinin değişmesidir.
- **Dokunuşlar:** mikrofonun bulduğu bir kahkahanın 1,5 saniye yakınındaysa onu onaylıyor, değilse yeni bir kahkaha ekliyor. Art arda iki dokunuş iki ayrı kahkaha.
- Tuvaller ekrandaki gerçek genişliğine ve ekranın piksel yoğunluğuna göre çiziliyor; yazılar her ekranda okunur boyda kalıyor.

## Ben neyi sınadım?

Ben `node test.mjs` komutunu çalıştırdım. **10 kontrol** geçti.

- **Ses düzeyi:** tam ölçekli sabit ses 0 dB, onda biri −20 dB, tam ölçekli sinüs −3 dB çıkıyor.
- **Olağan ses:** kısa bir kahkaha ortancayı kımıldatmıyor. Canlı dinlerken parça parça hesaplamak, baştan hesaplamakla birebir aynı sonucu veriyor.
- **Tek kahkaha:** başı, sonu ve gücü doğru bulunuyor.
- **Sayılmayanlar:** öksürük kadar kısa sesler, eşiğin altındaki sesler ve ilk 5 saniyedeki sesler sayılmıyor.
- **Birleştirme:** 0,3 saniye arayla gelen iki parça tek kahkaha, 1 saniye arayla gelen iki parça iki kahkaha.
- **Örnek gösteriler:** 40 farklı uydurma gösteride toplam 1.157 kahkahanın hepsi bulundu; olmayan bir kahkaha uydurulmadı.
- **Dokunuşlar:** sesle aynı kahkahaya basınca çift sayılmıyor; mikrofonsuzken yakın dokunuşlar ayrı ayrı sayılıyor.
- **Özet ve bölümler:** sayı, dakikada kahkaha, en uzun sessizlik ve ölü bölgeler elle hesapladığım değerlerle aynı. Bölümlerin kahkahaları ve süreleri toplamı tutuyor; karışık sırada verilen bölüm başları da düzgün işleniyor.

Ben uygulamayı tarayıcıda da açtım:

- Mikrofon yerine tarayıcıda ürettiğim sahte bir ses verdim: hafif bir uğultu ve 7. ile 11. saniyede iki yüksek ses. Sayfa iki kahkaha saydı. Hemen ardından **Güldüler!**'e basınca sayı 2'de kaldı.
- Mikrofon izni reddedilince açıklayıcı bir uyarı çıkıyor, sayfa takılmıyor.
- Sadece dokunarak sayarken düğme, boşluk tuşu ve bölüm düğmesi çalışıyor. Bölüm düğmesine yanlışlıkla iki kez basınca tek bölüm açılıyor.
- Örnek gösteride eşiği 20 dB'ye çıkarınca 29 kahkahadan 9'u kalıyor; en kısa kahkahayı 1,5 saniye yapınca 16'sı kalıyor.
- Bölüm adını değiştirince tablo, çizelge ve kayıt hemen güncelleniyor.
- Dosyaya çift tıklar gibi `file://` adresiyle açıp ekran görüntüsü aldım; çalışıyor.
- 375 piksellik bir çerçevede açıp ölçtüm; hiçbir şey yana taşmıyor.

Denerken bulduklarım:

- **Açılışta uydurma kahkaha:** ilk denemede, sessizlikle başlayan bir gösteride konuşma başlar başlamaz kahkaha sayılıyordu; çünkü sayfa o ana kadar yalnızca sessizliği duymuştu. İlk 5 saniyeyi salonu tanımaya ayırdım.
- **Olağan sesi yanlış seçmişim:** önce son 10 saniyenin en sessiz beşte birini olağan ses saymıştım. O zaman konuşmanın kendisi de olağan sesin çok üstünde kalıyor ve nefes aralarının ardından gelen her cümle kahkaha sanılıyordu. Ortancaya geçince 40 örnek gösteride hiç uydurma kahkaha kalmadı.
- **Art arda dokunuşlar birleşiyordu:** mikrofonsuz sayarken 1,3 saniye arayla iki kez basınca tek kahkaha sayılıyordu. Dokunuşları artık yalnızca mikrofonun bulduğu kahkahalarla eşleştiriyorum ve bunu test ettim.
- **Kendi testimde yanlış hesap:** en uzun sessizliği 48 saniyelik ara sanmışım; gösterinin sonundaki 49 saniyelik ara daha uzundu. Kod doğruydu, testi düzelttim.
- **Okunmayan çizelge:** çizelgenin yazıları küçük ekranda minicik kalıyordu. Tuvalleri ekrandaki gerçek boyutlarına göre çizdim.
- **Dağınık ayarlar ve taşan tablo:** Hassasiyet kartının kaydırıcıları stil eksikliğinden dağınıktı, bölüm tablosu telefonda 6 piksel taşıyordu; ikisini de düzelttim.

Benim sınırlarım var:

- Kahkahayı sesin şiddetinden anlıyorum; alkış, ıslık ya da yüksek sesle bağıran bir seyirci de kahkaha sayılabilir.
- Salonun sesi kalıcı olarak yükselirse (müzik başladı, mikrofon yaklaştı) sayfa 5 saniye kadar bunu kahkaha sanabiliyor, sonra alışıyor.
- Telefon sahne hoparlörüne çok yakınsa gösterinin kendi sesi kahkahayı bastırır; telefonu seyircinin olduğu tarafa koymak gerekiyor.
- Sekme arka plana geçerse tarayıcı ölçümü yavaşlatıyor; o aradaki dilimleri son ölçümle dolduruyorum, bu yüzden ekranı açık tutmak gerekiyor.
- Örnek gösteri uydurma bir ses düzeyi dizisi; gerçek bir salonda denemedim.

## Ben bunları nereden öğrendim?

- Ses gücünü desibele çevirmek: ortalama kare kök (RMS) ve tam ölçeğe göre desibel (dBFS).
- Değişen bir arka planı izlemek için kayan pencerede ortanca: sinyal işlemede gürültü tabanı tahmini.
- Eşik, en kısa süre ve yakın olayları birleştirme: konuşma/ses etkinliği bulmada kullanılan basit yöntemler.
- Mikrofon için Web Audio API'nin `AnalyserNode`'u; tarayıcının yankı ve gürültü bastırmasını kapatmak için `getUserMedia` seçenekleri.

## Ben bugünün kaynaklarına nasıl baktım?

Ben 20 Aralık 2026 saat 12.26 Türkiye vaktinde [Trends24 dünya listesine](https://trends24.in/) baktım. İlk sırada Japonca "#M1敗者復活戦" vardı; Japonya'nın büyük komedi yarışmasının eleme turu. İlk 50'nin çoğu komedi ikililerinin adlarıydı. Benim fikrim buradan çıktı. Bu liste üçüncü taraf bir anlık görünümdür; bütün günün kesin en çok konuşulan konusu demem.

Ben aynı anda [GitHub Trending günlük listesine](https://github.com/trending?since=daily) baktım. Gördüğüm 14 repo arasında ilk sıradaki repo "bugün 351 yıldız" almıştı. Projeme zorla eklemedim. Bu liste bütün GitHub'ın kesin sıralaması değildir.

Ben [Reddit r/popular Top/Today listesine](https://www.reddit.com/r/popular/top/?t=day) de bakmak istedim ama ulaşamadım. 12.26'da denedim; Reddit isteğimi 403 hatasıyla geri çevirdi. Bu yüzden bugün Reddit'in ilk sırasını yazamıyorum.

Ben bu projeyi MIT lisansı ile paylaşıyorum.
