# Sahne çizimleri

`img/sahne/` altındaki resimler `sahneler.js` dosyasından üretilir. Hepsi **önden (tam karşıdan)** çizilmiştir; 3D model ya da izometrik açı yoktur. Çizim motorunun mürekkep (titrek, kalınlığı değişen bordo kontur), lekeli boya ve renk paleti düz bir tuvalde kullanılır.

| Resim | Nerede |
|---|---|
| `oda.webp` | Ana Sayfa'daki oda (berjersiz) |
| `berjer.webp` | Berjer, saydam ayrı katman (Ana Sayfa ve berjer köşesi) |
| `berjer-genis.webp` | Bookshelf berjer köşesi, telefon (geniş şerit) |
| `berjer-dikey.webp` | Bookshelf berjer köşesi, masaüstü (dikey pano) |
| `kitapci.webp` | Wishlist başlığındaki kitapçı, saydam zemin |

Berjerin her sahnedeki yeri `sahneler.js` içindeki `chair: { u, v, w }` değerlerinden hesaplanıp `css/style.css` içindeki `--ch-l`, `--ch-b`, `--ch-w` değişkenlerine yazıldı (birimden yüzdeye: `u / W`, `v / H`, `w / W`).

Yeniden üretmek için:

```bash
export SAHNE_MOTORU=/yol/cizim-projeksiyon-sahne/scripts
node art/ciz.mjs art/sahneler.js cikti/      # chair/home/dockw/dockt/shop .png + meta.json
```

PNG'ler 1400 / 1200 / 700 / 560 / 1200 piksel genişlikte WebP'ye çevrildi.
