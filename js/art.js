/*
 * Kitap Köşesi — çizimler (SVG). Berjer, lambader, sehpa ve arayüz ikonları.
 * Hepsi sabit metindir; kullanıcı verisi içermez.
 */
(function (root) {
  'use strict';
  let uid = 0;

  /** Kadife, kanatlı (wingback) berjer — önden görünüm. */
  function armchair() {
    const u = 'ac' + (++uid);
    return `
<svg class="armchair-svg" viewBox="0 0 240 236" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="${u}v" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#c2473d"/><stop offset=".55" stop-color="#a1322b"/><stop offset="1" stop-color="#7a221f"/>
    </linearGradient>
    <linearGradient id="${u}s" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#6d1d1a"/><stop offset=".5" stop-color="#a5352d"/><stop offset="1" stop-color="#6d1d1a"/>
    </linearGradient>
    <radialGradient id="${u}i" cx=".5" cy=".25" r=".85">
      <stop offset="0" stop-color="#b53e35"/><stop offset=".7" stop-color="#8e2a25"/><stop offset="1" stop-color="#6a1c19"/>
    </radialGradient>
    <linearGradient id="${u}c" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d0564a"/><stop offset=".35" stop-color="#b13c33"/><stop offset="1" stop-color="#84261f"/>
    </linearGradient>
    <linearGradient id="${u}l" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#2c170b"/><stop offset=".5" stop-color="#5a3519"/><stop offset="1" stop-color="#2c170b"/>
    </linearGradient>
  </defs>
  <ellipse cx="120" cy="226" rx="104" ry="9" fill="rgba(0,0,0,.38)"/>
  <!-- ayaklar -->
  <path d="M46 200 L52 226 H62 L64 200 Z" fill="url(#${u}l)"/>
  <path d="M194 200 L188 226 H178 L176 200 Z" fill="url(#${u}l)"/>
  <!-- sırt ve kanatlar -->
  <path d="M44 146 C28 128 24 104 28 84 C32 64 48 52 66 50 C70 32 92 14 120 14 C148 14 170 32 174 50 C192 52 208 64 212 84 C216 104 212 128 196 146 Z" fill="url(#${u}v)"/>
  <path d="M66 52 C50 56 36 68 34 86 C32 106 38 126 50 140 L80 148 C76 110 76 64 90 46 Z" fill="#6f1e1b" opacity=".55"/>
  <path d="M174 52 C190 56 204 68 206 86 C208 106 202 126 190 140 L160 148 C164 110 164 64 150 46 Z" fill="#6f1e1b" opacity=".55"/>
  <!-- iç sırt -->
  <path d="M80 152 C74 112 74 64 90 46 C100 35 110 31 120 31 C130 31 140 35 150 46 C166 64 166 112 160 152 Z" fill="url(#${u}i)"/>
  <!-- kapitone -->
  <g stroke="#5c1714" stroke-width=".8" opacity=".55" fill="none">
    <path d="M108 52 L96 76 L108 100 L96 124 M132 52 L144 76 L132 100 L144 124 M108 52 L120 76 L108 100 L120 124 L108 148 M132 52 L120 76 L132 100 L120 124 L132 148 M96 76 L84 100 M144 76 L156 100 M96 124 L88 146 M144 124 L152 146"/>
  </g>
  <g fill="#4a1210">
    <circle cx="108" cy="52" r="2.4"/><circle cx="132" cy="52" r="2.4"/>
    <circle cx="96" cy="76" r="2.4"/><circle cx="120" cy="76" r="2.4"/><circle cx="144" cy="76" r="2.4"/>
    <circle cx="108" cy="100" r="2.4"/><circle cx="132" cy="100" r="2.4"/><circle cx="84" cy="100" r="2.2"/><circle cx="156" cy="100" r="2.2"/>
    <circle cx="96" cy="124" r="2.4"/><circle cx="120" cy="124" r="2.4"/><circle cx="144" cy="124" r="2.4"/>
  </g>
  <g fill="#e07a6e" opacity=".55">
    <circle cx="107.4" cy="51.3" r=".9"/><circle cx="131.4" cy="51.3" r=".9"/><circle cx="95.4" cy="75.3" r=".9"/><circle cx="119.4" cy="75.3" r=".9"/><circle cx="143.4" cy="75.3" r=".9"/>
  </g>
  <!-- oturak minderi -->
  <path d="M62 160 C62 146 178 146 178 160 L182 186 C182 192 58 192 58 186 Z" fill="url(#${u}c)"/>
  <path d="M66 156 C80 149 160 149 174 156" stroke="#e8857a" stroke-width="2" fill="none" opacity=".45" stroke-linecap="round"/>
  <!-- etek -->
  <rect x="34" y="180" width="172" height="26" rx="7" fill="url(#${u}s)"/>
  <path d="M40 184 H200" stroke="#5b1714" stroke-width="1.5" opacity=".6"/>
  <!-- kolçaklar -->
  <path d="M26 146 C26 126 38 118 49 118 C61 118 70 128 70 146 L70 204 L32 204 C28 186 26 166 26 146 Z" fill="url(#${u}v)"/>
  <path d="M214 146 C214 126 202 118 191 118 C179 118 170 128 170 146 L170 204 L208 204 C212 186 214 166 214 146 Z" fill="url(#${u}v)"/>
  <circle cx="48" cy="139" r="12" fill="none" stroke="#6a1c19" stroke-width="2.2" opacity=".7"/>
  <path d="M48 133 a6 6 0 1 1 -5 9" fill="none" stroke="#6a1c19" stroke-width="1.8" opacity=".7"/>
  <circle cx="192" cy="139" r="12" fill="none" stroke="#6a1c19" stroke-width="2.2" opacity=".7"/>
  <path d="M192 133 a6 6 0 1 0 5 9" fill="none" stroke="#6a1c19" stroke-width="1.8" opacity=".7"/>
  <path d="M34 130 C38 122 46 120 52 121" stroke="#e8857a" stroke-width="2" fill="none" opacity=".4" stroke-linecap="round"/>
  <path d="M206 130 C202 122 194 120 188 121" stroke="#e8857a" stroke-width="2" fill="none" opacity=".4" stroke-linecap="round"/>
</svg>`;
  }

  /** Lambader (ayaklı lamba). */
  function floorLamp() {
    const u = 'lp' + (++uid);
    return `
<svg class="lamp-svg" viewBox="0 0 90 260" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="${u}s" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#d9b77a"/><stop offset=".5" stop-color="#fbe7b6"/><stop offset="1" stop-color="#c99f5c"/>
    </linearGradient>
    <linearGradient id="${u}p" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#6b4a1f"/><stop offset=".5" stop-color="#c79a4b"/><stop offset="1" stop-color="#6b4a1f"/>
    </linearGradient>
  </defs>
  <ellipse cx="45" cy="252" rx="30" ry="6" fill="rgba(0,0,0,.35)"/>
  <rect x="42.5" y="52" width="5" height="196" rx="2" fill="url(#${u}p)"/>
  <ellipse cx="45" cy="248" rx="22" ry="5" fill="#3a2610"/>
  <path d="M27 247 Q45 236 63 247" fill="#5a3b17"/>
  <path d="M22 58 L32 8 H58 L68 58 Z" fill="url(#${u}s)"/>
  <path d="M22 58 L68 58" stroke="#b8894a" stroke-width="2"/>
  <path d="M32 8 H58" stroke="#b8894a" stroke-width="2"/>
  <ellipse cx="45" cy="59" rx="22" ry="3" fill="#fff3cf" opacity=".9"/>
</svg>`;
  }

  /** Sehpa ve dumanı tüten fincan. */
  function sideTable() {
    return `
<svg class="table-svg" viewBox="0 0 100 130" aria-hidden="true" focusable="false">
  <ellipse cx="50" cy="124" rx="30" ry="4" fill="rgba(0,0,0,.35)"/>
  <rect x="46" y="54" width="8" height="66" fill="#5a3519"/>
  <path d="M30 122 L50 110 L70 122" stroke="#4a2c14" stroke-width="5" fill="none" stroke-linecap="round"/>
  <ellipse cx="50" cy="52" rx="40" ry="9" fill="#7a4b2a"/>
  <ellipse cx="50" cy="49" rx="40" ry="9" fill="#9c6638"/>
  <g class="steam" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55">
    <path d="M46 26 C42 20 50 16 46 8"/><path d="M54 28 C50 22 58 18 54 10"/>
  </g>
  <path d="M38 32 H62 L59 47 C58 50 42 50 41 47 Z" fill="#f4ede0"/>
  <path d="M62 35 C70 35 70 43 60 44" stroke="#f4ede0" stroke-width="3" fill="none"/>
  <ellipse cx="50" cy="32.5" rx="12" ry="2.2" fill="#6b3f1d"/>
  <path d="M40 40 H60" stroke="#c0573e" stroke-width="2"/>
</svg>`;
  }

  const P = {
    shelf: '<path d="M4 20h16"/><path d="M5 20V5h3v15"/><path d="M9 20V7h3v13"/><path d="M13.2 7.6l2.9-.8 3.4 12.6-2.9.8z"/>',
    chair: '<path d="M7 11V6a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v5"/><path d="M5 11a2 2 0 0 1 2 2v2h10v-2a2 2 0 1 1 4 0v4H3v-4a2 2 0 0 1 2-2z"/><path d="M6 17v3M18 17v3"/>',
    store: '<path d="M4 9l1.5-5h13L20 9"/><path d="M4 9a2.7 2.7 0 0 0 5.3 0 2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 5.3 0"/><path d="M5.5 11v9h13v-9"/><path d="M10 20v-5h4v5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
    cart: '<path d="M3 4h2l2.4 11h10.2L20 8H6.2"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',
    cloud: '<path d="M7 18a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17 8.5 4.5 4.5 0 0 1 17.5 18z"/><path d="M9.5 13.5l2 2 3.5-3.5"/>',
    cloudOff: '<path d="M7 18a4 4 0 0 1-.6-8A5.5 5.5 0 0 1 17 8.5 4.5 4.5 0 0 1 17.5 18z"/><path d="M12 10.5v3.5M12 16.2v.1"/>',
    download: '<path d="M12 4v11"/><path d="M7 10l5 5 5-5"/><path d="M5 20h14"/>',
    upload: '<path d="M12 20V9"/><path d="M7 14l5-5 5 5"/><path d="M5 4h14"/>',
    book: '<path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5c-3-.5-6 0-8 1.5z"/><path d="M12 6v14.5"/>',
    undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>',
    image: '<rect x="4" y="4" width="16" height="16" rx="2"/><circle cx="9" cy="9" r="1.6"/><path d="M20 15l-5-5-9 10"/>',
    star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9 6.8 19.6l1-5.8-4.3-4.1 5.9-.8z"/>',
    flag: '<path d="M5 21V4"/><path d="M5 4h11l-2 4 2 4H5"/>',
    reset: '<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.4"/>',
  };

  function icon(name, cls) {
    return `<svg class="icon ${cls || ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${P[name] || ''}</svg>`;
  }

  root.Art = { armchair, floorLamp, sideTable, icon };
})(typeof self !== 'undefined' ? self : this);
