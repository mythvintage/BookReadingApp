# Sahne çizimleri

`img/sahne/` altındaki resimler bu klasördeki sahne dosyalarından üretildi (2D çizimin basit 3D bloklara izometrik kameradan yansıtıldığı "çizim projeksiyon" yöntemi).

- `oda.js` — okuma odası: Ana Sayfa (`oda.webp`) ve Bookshelf'teki berjer köşesi (`berjer-genis.webp`, `berjer-dikey.webp`)
- `dukkan.js` — Wishlist başlığındaki kitapçı (`kitapci.webp`)
- `pts.json` — berjerin, oturağın ve öndeki kolun 3D noktaları; uygulamada kitabın ve bırakma alanının yeri bunlardan hesaplanır

Bütün resimler **tek ve aynı kamera açısından** (varsayılan izometrik: 45° yatay, ~35° dikey) çizilir; yalnızca yakınlık ve odak noktası değişir. Açı değiştirilirse çizimler bozulur.

Yeniden üretmek için (çizim motoru gerekir):

```bash
export SAHNE_MOTORU=/yol/cizim-projeksiyon-sahne/scripts
node art/render.mjs art/oda.js sceneOda home.png  1600 1600 7.6 4.3,1.55,3.85 "$(cat art/pts.json)"
node art/render.mjs art/oda.js sceneOda dockw.png 1680 700  4.5 3.15,1.5,5.5  "$(cat art/pts.json)"
node art/render.mjs art/oda.js sceneOda dockt.png 840 1560  9.2 4.5,1.9,4.1   "$(cat art/pts.json)"
node art/render.mjs art/dukkan.js sceneDukkan dukkan.png 1500 1000 9.2 3.75,2.1,3.6 '{}'
```

Her komut resmin yanına çapa noktalarını (`.json`, 0–1 arası) yazar; `css/style.css` içindeki `.stage-*` değişkenleri bunlardan hesaplandı. Resimler 1400/1200/700 piksel genişlikte WebP'ye çevrildi; kitapçının düz arka planı (#27344b) saydam yapıldı.
