import React from 'react';
import { NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Home, Film, Users, User } from 'lucide-react';
import { clsx } from 'clsx';

export const MobileNav: React.FC = () => {
  const { t } = useTranslation();

  const itemClass = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'flex flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors',
      isActive ? 'text-wtwt-accent' : 'text-wtwt-muted hover:text-wtwt-text'
    );

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 border-t border-wtwt-border bg-wtwt-dark/95 backdrop-blur-md"
    >
      <NavLink to="/" end className={itemClass}>
        <Home className="h-5 w-5" />
        <span>{t('nav.home')}</span>
      </NavLink>
      <NavLink to="/catalog" className={itemClass}>
        <Film className="h-5 w-5" />
        <span>{t('nav.catalog')}</span>
      </NavLink>
      <NavLink to="/circles" className={itemClass}>
        <Users className="h-5 w-5" />
        <span>{t('nav.circles')}</span>
      </NavLink>
      <NavLink to="/profile" className={itemClass}>
        <User className="h-5 w-5" />
        <span>{t('nav.profile')}</span>
      </NavLink>
    </nav>
  );
};
