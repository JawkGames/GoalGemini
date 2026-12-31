import { LANGUAGES } from './languages.js';

let currentLang = 'tr';

export const I18n = {
  setLanguage(lang) {
    if (LANGUAGES[lang]) currentLang = lang;
  },
  getLanguage() {
    return currentLang;
  },
  t(path, fallback = '') {
    const parts = path.split('.');
    let node = LANGUAGES[currentLang] || LANGUAGES.tr;
    for (const p of parts) {
      if (node && Object.prototype.hasOwnProperty.call(node, p)) {
        node = node[p];
      } else {
        return fallback || path;
      }
    }
    return node;
  }
};
