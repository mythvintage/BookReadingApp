# Kitap Köşesi

Okuduğun kitabı, ilerlemeni ve okumak istediklerini takip eden; okudukça seviye atlatan kişisel kitap okuma uygulaması. Lamba ışığında bir okuma odası: ceviz bir kitaplık, kırmızı kadife bir berjer ve yan sokakta küçük bir kitapçı.

![Kitap Köşesi: Bookshelf, Ana Sayfa ve Wishlist ekranları](docs/ekranlar.png)

<sub>Ekran görüntüsündeki kapaklar test için çizilmiş örneklerdir; uygulamada kitapların orijinal kapakları internetten gelir.</sub>

## Sekmeler

| Sekme | Ne yapar |
| --- | --- |
| **Bookshelf** (sol) | Kitaplığındaki kitaplar rafta durur. Her kitabın altındaki etikette durumu yazar: **Okundu**, **Devam ediyor** (yarım kalmış, ilerlemesi olan) ya da **Okunmadı**; etikete dokunarak okundu/okunmadı işaretlersin. Devam eden kitaplarda ilerleme yüzdesi görünür; üstteki filtrelerle üç durumu ayrı ayrı listeleyebilirsin. Bir kitabı tutup arkadaki **berjere sürüklersen** kitap Ana Sayfa'ya geçer ve "okunuyor" olur; berjerdeki eski kitap ilerlemesiyle birlikte rafa döner (ilerlemesi varsa "devam ediyor" olarak). |
| **Ana Sayfa** (orta) | Berjerde şu an okunan kitap: orijinal kapağı, adı, yazarı, türü ve arka kapak özeti. **Kaldığın sayfayı** girersin; ilerleme yüzdesi sayfa sayısına göre hesaplanır. Son sayfaya gelince kitap biter, rafa "Okundu" olarak kalkar. |
| **Wishlist** (sağ) | Henüz kitaplığında olmayan, okumak istediğin kitaplar. Kitap adı ve yazarını yazarsın ya da Amazon linkini yapıştırırsın; kapağı ve bilgileri bulunur, kitap **fiyat etiketiyle** kitapçı rafına konur. **BUY**'a basınca kitap buradan kalkar ve Bookshelf'e taşınır. |

Sol üstte profilin, seviyen ve XP çubuğun durur. Profile dokununca adını/rengini/fotoğrafını değiştirebilir, istatistiklerini ve seviye yolunu görebilir, yedek alabilirsin.

**Sürükleme:** Bilgisayarda fareyle tutup sürükle. Telefonda kitaba **basılı tut**, kısa bir titreşimden sonra sürükle (hızlıca kaydırırsan liste kayar, kitap yerinden oynamaz). Sürüklemek istemezsen kitaba dokun → **Berjere koy**.

Her işlemden sonra çıkan bildirimde **Geri al** vardır.

## XP ve seviyeler

- Okunan her sayfa: **1 XP**
- Biten her kitap: **+50 XP** (her kitap için bir kez)
- Seviye 1'in sınırı **250 XP**; sonra her seviyede sınıra +50, +75, +100, +125 … eklenir:

| Seviye | Sonraki seviye için gereken XP | Toplam XP |
| --- | --- | --- |
| 1 → 2 | 250 | 250 |
| 2 → 3 | 300 | 550 |
| 3 → 4 | 375 | 925 |
| 4 → 5 | 475 | 1.400 |
| 5 → 6 | 600 | 2.000 |
| 6 → 7 | 750 | 2.750 |

XP, kitapların durumundan hesaplanır: okunan sayfayı yanlışlıkla fazla girip düzeltirsen XP de düzelir, "okundu" işaretini geri alırsan bonus geri alınır. Bir kitabı silsen bile ondan kazandığın XP korunur.

## Kayıt sistemi

- Her değişiklik **anında ve otomatik** olarak tarayıcının yerel deposuna kaydedilir (sağ üstte "Kaydedildi" yazar). Uygulamayı kapatıp açtığında her şey kaldığı yerden devam eder.
- Bir önceki sağlam kayıt ayrıca tutulur; ana kayıt bozulursa uygulama oradan geri döner.
- **Profil → Yedeği indir** ile tüm verilerini bir `.json` dosyası olarak indirirsin; **Yedekten yükle** ile geri yüklersin. Tarayıcı verilerini silmeden önce ya da başka bir cihaza/tarayıcıya geçerken bunu kullan; kayıt o cihazdaki tarayıcıya özeldir.
- Uygulama, tarayıcıdan kalıcı depolama izni de ister ki tarayıcı yer açarken verilerini silmesin.

## Kitap bilgileri ve kapaklar

Kitaplar **Open Library** ve **Google Books**'ta aynı anda aranır; listeden doğru baskıyı seçersin. Kapak, tür, sayfa sayısı ve arka kapak özeti oradan gelir. Bulunamayan kitapları **elle** ekleyebilir, kapağını **fotoğraftan yükleyebilir** ya da bir resim bağlantısı verebilirsin. Her kitabın bilgileri "Düzenle"den değiştirilebilir.

### Amazon linkinden ekleme

Kitap adı alanına Amazon'daki kitap sayfasının linkini yapıştırman yeterli (Wishlist formu, **Kitap ekle** ve **Düzenle → İnternetten bul**). Link yapıştırılınca arama kendiliğinden başlar:

- Basılı kitaplarda Amazon'un ürün kodu (linkteki `/dp/9753638027` kısmı) kitabın **ISBN** numarasıdır. Uygulama bu numarayla **o baskıyı** Google Books ve Open Library'de bulur ve kitabı seçtirmeden doğrudan ekler: ad, yazar, sayfa sayısı, tür, özet ve Amazon'daki **kapağın aynısı**. Bildirimdeki **Geri al** ile vazgeçebilirsin.
- Kindle (e-kitap) linklerinde ISBN olmadığından kitap linkteki ada göre aranır; listenin en üstündeki sonuç Amazon'daki kapakla gelir.
- Telefondaki Amazon uygulamasının "Paylaş" ile verdiği **kısa linkler** (`amzn.eu/d/…`, `amzn.to/…`) tarayıcıdan açılamaz. Bu durumda linki tarayıcıda açıp adres çubuğundaki uzun adresi yapıştır. Paylaşım metninde kitabın adı da varsa o adla aranır.
- Amazon sayfasının kendisi okunmaz (tarayıcılar buna izin vermez); her şey linkin içinden ve ISBN'den çıkarılır. Fiyat Amazon'dan alınmaz; Wishlist'te fiyatı kendin yazarsın.
- Kitap adı alanına doğrudan bir **ISBN** (ör. `978-975-363-802-9`) yazmak da aynı şekilde çalışır.

### Özet ve tür her zaman Türkçe

Uygulamanın dili Türkçedir; yabancı dilde özet ya da tür gösterilmez.

- **Tür**, sabit bir Türkçe listeden seçilir (Roman, Bilim Kurgu, Distopya, Polisiye, Fantastik …). Open Library'nin karışık konu etiketlerinde tek bir etikete aldanılmaz; en çok geçen tür seçilir.
- **Özet** için sırayla şunlara bakılır:
  1. Bulunan özet zaten Türkçeyse o kullanılır.
  2. Google Books'ta kitabın Türkçe bir baskısı varsa onun arka kapak yazısı.
  3. **Türkçe Vikipedi**'de kitabın maddesi varsa onun giriş paragrafı (altında "Kaynak: Vikipedi" yazar).
  4. Hiçbiri yoksa İngilizce özet **MyMemory** çeviri servisiyle Türkçeye çevrilir (altında "otomatik çevrildi" yazar). Bu servis ücretsizdir ama günlük bir sınırı vardır.
  5. Türkçesi bulunamazsa özet boş kalır; "Düzenle"den kendin yazabilirsin.
- Daha önce eklenmiş ve özeti Türkçe olmayan kitaplarda özetin altında **Türkçe özet bul** düğmesi çıkar.

### Google Books anahtarı

Uygulamada herkesin kullandığı sabit bir Google Books anahtarı vardır (`js/app.js` içinde `GOOGLE_BOOKS_KEY`); kullanıcıya anahtar sorulmaz. Anahtar Google Cloud'da yalnızca `https://mythvintage.github.io/*` adresine kısıtlıdır; başka bir sitede ya da `localhost`'ta çalışmaz (o zaman arama Open Library ile devam eder). Kota yetmezse Google Cloud'da *Books API → Kotalar* bölümünden artış istenir.

### Neden Amazon sayfası okunmuyor, neden "Google'da arar gibi" aranmıyor?

Uygulama tamamen tarayıcıda çalışır, arkasında bir sunucu yoktur. Tarayıcılar güvenlik gereği bir sitenin başka bir sitenin sayfasını okumasına, o site izin vermedikçe engel olur (CORS). Amazon, D&R, Kitapyurdu gibi siteler bu izni vermez; Amazon ayrıca otomatik okumayı robot kontrolüyle engeller. Google'ın web araması da uygulamalara ücretsiz açık değildir; bulunsa bile sonuçtaki sayfalar yine okunamaz. Bu yüzden uygulama, tarayıcıdan sorgulanmaya izin veren kitap veritabanlarını kullanır: Google Books (Google'ın kitap araması), Open Library, Türkçe Vikipedi ve çeviri servisi.

## Çalıştırma

Kurulum gerektirmez; saf HTML, CSS ve JavaScript.

**En kolayı: GitHub Pages.** Depoda *Settings → Pages* bölümünden yayın kaynağı olarak bu dalı ve kök klasörü (`/`) seç. Verilen adresi telefonunda aç ve tarayıcı menüsünden **Ana ekrana ekle** de; uygulama gibi açılır ve internet yokken de çalışır (kitap araması hariç).

**Kendi bilgisayarında:**

```bash
python3 -m http.server 8080
# sonra tarayıcıda: http://localhost:8080
```

`index.html` dosyasını doğrudan çift tıklayarak da açabilirsin; bu durumda çevrimdışı çalışma ve "ana ekrana ekle" devre dışı kalır, gerisi çalışır.

## Android uygulaması (APK)

`android/` klasöründe uygulamanın Android kabuğu var: yayındaki siteyi (`https://mythvintage.github.io/BookReadingApp/`) tam ekran açan küçük bir uygulama. Böylece:

- Site güncellendikçe uygulama da kendiliğinden güncellenir; yeni APK gerekmez (yalnızca Android tarafı değişirse gerekir).
- Google Books anahtarı çalışır (anahtar bu adrese kısıtlı).
- İlk açılıştan sonra internetsiz de açılır. Kayıtlar telefonda, uygulamanın kendi deposunda tutulur (tarayıcıdaki kayıttan ayrıdır; taşımak için Profil → Yedeği indir / Yedekten yükle).
- "Yedeği indir" dosyayı telefonun **İndirilenler** klasörüne kaydeder.

Kurulum: APK'yı telefondan https://mythvintage.github.io/BookReadingApp/indir/KitapKosesi.apk adresinden indir; açınca Android "bilinmeyen kaynaklardan yükleme" izni ister; o izni verip yükle.

Derleme (Android SDK ve JDK 17 gerekir):

```bash
cd android
echo "sdk.dir=/android/sdk/yolu" > local.properties
# imza bilgileri: keystore.properties (storeFile, storePassword, keyAlias, keyPassword) — depoya eklenmez
gradle assembleRelease      # çıktı: app/build/outputs/apk/release/app-release.apk
```

Güncelleme APK'larının telefona üstüne kurulabilmesi için hep **aynı imza anahtarıyla** imzalanması gerekir; anahtar dosyasını kaybetme. Yeni sürümde `app/build.gradle` içindeki `versionCode`'u bir artır.

## iOS uygulaması (IPA)

`ios/` klasöründe Swift ile yazılmış iOS kabuğu var (Android'deki gibi yayındaki siteyi tam ekran açar; yedek dosyası paylaş menüsüyle "Dosyalar'a Kaydet" ile verilir). Xcode projesi `ios/project.yml` dosyasından [XcodeGen](https://github.com/yonaskolb/XcodeGen) ile üretilir.

`ios/` değiştiğinde GitHub Actions (`.github/workflows/ios.yml`) macOS makinesinde **imzasız** IPA derler ve `indir/KitapKosesi.ipa` olarak siteye koyar: https://mythvintage.github.io/BookReadingApp/indir/KitapKosesi.ipa

İmzasız IPA iPhone'a doğrudan kurulmaz; Apple Kimliği ile imzalayan bir araçla (Sideloadly, AltStore) kurulur. Ücretsiz Apple Kimliğiyle imza 7 gün geçerlidir; ücretli Apple Developer hesabıyla (yıllık 99 $) 1 yıl, TestFlight ya da App Store yoluyla da dağıtılabilir.

Mac'te derlemek için: `brew install xcodegen && cd ios && xcodegen generate && open KitapKosesi.xcodeproj`, sonra Xcode'da *Signing & Capabilities* bölümünden kendi takımını seçip iPhone'a çalıştır.

## Proje yapısı

```
index.html            sayfa iskeleti (üç sekme, profil, sekme çubuğu)
css/style.css         görünüm: oda, kitaplık, berjer, kitapçı
js/core.js            kurallar: kitap taşıma, okuma ilerlemesi, XP/seviye, kayıt doğrulama
js/store.js           otomatik kayıt, yedek kopya, geri al
js/bookApi.js         kitap araması (Google Books, Open Library), Amazon linki / ISBN, Türkçe özet ve tür
js/drag.js            fare ve dokunmatik sürükle-bırak
js/art.js             berjer, lamba, sehpa çizimleri ve ikonlar (SVG)
js/app.js             arayüz
sw.js                 çevrimdışı çalışma
android/              Android uygulaması (WebView kabuğu)
ios/                  iOS uygulaması (Swift, WKWebView kabuğu)
tests/                kural, kayıt ve arama testleri
```

## Testler

```bash
npm test
```

Node.js 22 önerilir; ek paket gerekmez.
