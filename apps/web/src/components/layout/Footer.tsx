import React from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Film, Globe } from 'lucide-react';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'pcm', label: 'Pidgin' },
  { code: 'fr', label: 'Français' },
] as const;

export const Footer: React.FC = () => {
  const { t, i18n } = useTranslation();

  const handleLanguageChange = (lang: string) => {
    void i18n.changeLanguage(lang);
    if (typeof window !== 'undefined') {
      localStorage.setItem('wtwt-lang', lang);
    }
  };

  return (
    <footer className="border-t border-wtwt-border bg-wtwt-surface/50 pb-20 md:pb-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <Link to="/" className="flex items-center gap-2 text-wtwt-white font-bold">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-wtwt-accent text-wtwt-dark">
                <Film className="h-4 w-4" />
              </span>
              <span>WTWT</span>
            </Link>
            <p className="text-sm text-wtwt-muted">
              {t('tagline')}
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-wtwt-muted mb-3">
              Platform
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/catalog" className="text-wtwt-text hover:text-wtwt-accent">
                  {t('nav.catalog')}
                </Link>
              </li>
              <li>
                <Link to="/circles" className="text-wtwt-text hover:text-wtwt-accent">
                  {t('nav.circles')}
                </Link>
              </li>
              <li>
                <Link to="/watch-party" className="text-wtwt-text hover:text-wtwt-accent">
                  {t('nav.watchParty')}
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="text-wtwt-text hover:text-wtwt-accent">
                  {t('nav.pricing')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-wtwt-muted mb-3">
              Creators
            </h3>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/submit" className="text-wtwt-text hover:text-wtwt-accent">
                  {t('nav.submit')}
                </Link>
              </li>
              <li>
                <a
                  href="https://x.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-wtwt-text hover:text-wtwt-accent"
                >
                  X / Twitter
                </a>
              </li>
              <li>
                <a
                  href="https://instagram.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-wtwt-text hover:text-wtwt-accent"
                >
                  Instagram
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-wtwt-muted">
              {t('footer.language')}
            </h3>
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-wtwt-muted" />
              <select
                value={i18n.language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                aria-label={t('footer.language')}
                className="h-9 rounded-lg bg-wtwt-dark border border-wtwt-border px-2.5 text-sm text-wtwt-text focus:outline-none focus:ring-2 focus:ring-wtwt-accent"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-wtwt-border flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-wtwt-muted">
          <p>© {new Date().getFullYear()} WTWT. {t('footer.rights')}</p>
          <p>What To Watch Tonight</p>
        </div>
      </div>
    </footer>
  );
};
