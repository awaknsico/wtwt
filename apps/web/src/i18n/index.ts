import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en.json';
import pcm from './pcm.json';
import fr from './fr.json';

const savedLang = typeof window !== 'undefined' ? localStorage.getItem('wtwt-lang') : null;

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    pcm: { translation: pcm },
    fr: { translation: fr },
  },
  lng: savedLang || 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

export default i18n;
