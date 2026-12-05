/**
 * Area bundle: **surface** — the order page as one of the kitchen's places on
 * the web. One of the kitchen's own pages at `/pages/<address>` while it is
 * read (`page.*`), and the customer surface's gate (`gate.*`). The diner's
 * register, as the rest of the order page (`du` in German, `vous` in French,
 * plural `vy` in Czech).
 *
 * `en-US` is the source of truth. The other seven are drafts until a native
 * speaker has read them (`../review-status.json`).
 */
const EN = {
  "page.loading": "Loading the page",
};

export const surface = {
  "en-US": EN,
  "de-DE": {
    "page.loading": "Die Seite wird geladen",
  },
  "fr-FR": {
    "page.loading": "Chargement de la page",
  },
  "da-DK": {
    "page.loading": "Siden indlæses",
  },
  "cs-CZ": {
    "page.loading": "Načítá se stránka",
  },
  "ar-EG": {
    "page.loading": "جارٍ تحميل الصفحة",
  },
  "zh-CN": {
    "page.loading": "正在加载页面",
  },
  "zh-TW": {
    "page.loading": "正在載入頁面",
  },
};
