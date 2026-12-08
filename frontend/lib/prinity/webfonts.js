/* eslint-disable */
// Prinity-ийн загварын хөдөлгүүр (prinity/src) — bizprint.mn-д хуулав. Засвар хийвэл Prinity-д ч тусгана.
// Prinity-ийн загварын фонт (Windows) → вэб фонт. Бүгд Google Fonts-ын cyrillic-ext-тэй (Ө ө Ү ү).
// [гэр бүл, жин засвар (null бол хэвээр)]
const MAP = {
  'Segoe UI Black': ['Montserrat', 900],
  'Arial Black': ['Montserrat', 900],
  'Segoe UI': ['Inter', null],
  Arial: ['Roboto', null],
  Impact: ['Oswald', 700],
  Georgia: ['Lora', null],
  Bahnschrift: ['Roboto Condensed', null],
  'Franklin Gothic Medium': ['Oswald', 500],
  Cambria: ['PT Serif', null],
  Calibri: ['PT Sans', null],
  'Trebuchet MS': ['Fira Sans', null],
  'Palatino Linotype': ['Playfair Display', null],
  Constantia: ['Merriweather', null],
  Corbel: ['Open Sans', null],
  Verdana: ['Noto Sans', null],
  Tahoma: ['Noto Sans', null],
  'Times New Roman': ['PT Serif', null],
  'Segoe Print': ['Comfortaa', 700],
  'Segoe Script': ['Comfortaa', 700],
  'Comic Sans MS': ['Comfortaa', 700],
  Gabriola: ['Playfair Display', null],
  Consolas: ['Roboto Mono', null],
  'Courier New': ['Roboto Mono', null],
};

export function webFamily(fam, wt) {
  const m = MAP[fam];
  return m ? [m[0], m[1] ?? wt] : [fam, wt];
}

export const WEB_FONTS = {
  Montserrat: '300;400;500;600;700;800;900',
  Inter: '300;400;500;600;700;800;900',
  Roboto: '300;400;500;700;900',
  Oswald: '400;500;600;700',
  Lora: '400;500;600;700',
  'Roboto Condensed': '400;500;700',
  'PT Serif': '400;700',
  'PT Sans': '400;700',
  'Fira Sans': '300;400;500;600;700;800;900',
  'Playfair Display': '400;500;600;700;800;900',
  Merriweather: '300;400;700;900',
  'Open Sans': '300;400;500;600;700;800',
  'Noto Sans': '300;400;500;600;700;800;900',
  Comfortaa: '400;500;600;700',
  'Roboto Mono': '400;500;700',
};

const CSS = 'https://fonts.googleapis.com/css2?' +
  Object.entries(WEB_FONTS).map(([f, w]) => `family=${f.replace(/ /g, '+')}:wght@${w}`).join('&') + '&display=swap';

let ready = null;
/** Бүх вэб фонтыг ачаалж дуусгана (загвар үүсгэхээс өмнө — текстийн хэмжилт зөв гарна) */
export function loadWebFonts() {
  if (typeof document === 'undefined') return Promise.resolve();
  if (ready) return ready;
  if (!document.querySelector('link[data-prinity-fonts]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = CSS;
    l.dataset.prinityFonts = '1';
    document.head.appendChild(l);
  }
  const probe = (f, w) => document.fonts.load(`${w} 40px "${f}"`, 'АӨҮаөү').catch(() => null);
  ready = new Promise((res) => {
    const link = document.querySelector('link[data-prinity-fonts]');
    const go = () => Promise.all(Object.entries(WEB_FONTS).flatMap(([f, ws]) => ws.split(';').map((w) => probe(f, w)))).then(() => res());
    if (link && link.sheet) go(); else { link?.addEventListener('load', go, { once: true }); link?.addEventListener('error', () => res(), { once: true }) }
    // сүлжээ удаан бол хүлээхгүй — системийн фонтоор үргэлжилнэ
    setTimeout(res, 4000);
  });
  return ready;
}
