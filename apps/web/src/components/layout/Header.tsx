import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Film, Menu, Search, User, LogOut, X, Tv, Upload } from 'lucide-react';
import { clsx } from 'clsx';
import { useAuth } from '@/hooks/useAuth';
import { useCatalogStore } from '@/store/catalogStore';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';

export const Header: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, isAuthenticated, logout } = useAuth();
  const { filters, setFilter } = useCatalogStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchValue, setSearchValue] = useState(filters.search ?? '');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFilter('search', searchValue.trim() || undefined);
    navigate('/catalog');
    setMobileMenuOpen(false);
  };

  const handleLogout = async () => {
    setDropdownOpen(false);
    await logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'text-sm font-medium transition-colors',
      isActive ? 'text-wtwt-accent' : 'text-wtwt-text hover:text-wtwt-white'
    );

  return (
    <header className="sticky top-0 z-40 border-b border-wtwt-border bg-wtwt-dark/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link to="/" className="flex items-center gap-2 text-wtwt-white font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-wtwt-accent text-wtwt-dark">
              <Film className="h-5 w-5" />
            </span>
            <span className="text-lg">WTWT</span>
          </Link>

          <nav className="hidden md:flex items-center gap-6" aria-label="Primary">
            <NavLink to="/" end className={navLinkClass}>
              {t('nav.home')}
            </NavLink>
            <NavLink to="/catalog" className={navLinkClass}>
              {t('nav.catalog')}
            </NavLink>
            <NavLink to="/circles" className={navLinkClass}>
              {t('nav.circles')}
            </NavLink>
            <NavLink to="/watch-party" className={navLinkClass}>
              {t('nav.watchParty')}
            </NavLink>
          </nav>
        </div>

        <form
          onSubmit={handleSearchSubmit}
          className="hidden sm:flex flex-1 max-w-sm relative"
        >
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-wtwt-muted pointer-events-none" />
          <input
            type="search"
            value={searchValue}
            onChange={(e) => setSearchValue(e.target.value)}
            placeholder={t('common.searchPlaceholder')}
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-wtwt-surface border border-wtwt-border text-sm text-wtwt-text placeholder:text-wtwt-muted focus:outline-none focus:ring-2 focus:ring-wtwt-accent"
          />
        </form>

        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen((v) => !v)}
                className="flex items-center gap-2 rounded-full p-1 hover:bg-wtwt-surface transition-colors cursor-pointer"
                aria-expanded={dropdownOpen}
                aria-label="User menu"
              >
                <Avatar src={user.avatarUrl} name={user.displayName} size="sm" />
                <span className="hidden lg:inline text-sm font-medium text-wtwt-text">
                  {user.displayName}
                </span>
              </button>

              {dropdownOpen && (
                <div className="absolute right-0 mt-2 w-52 rounded-xl bg-wtwt-surface border border-wtwt-border shadow-xl py-1.5 z-50">
                  <div className="px-3.5 py-2 border-b border-wtwt-border">
                    <p className="text-sm font-medium text-wtwt-white truncate">
                      {user.displayName}
                    </p>
                    <p className="text-xs text-wtwt-muted truncate">{user.email}</p>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-wtwt-text hover:bg-wtwt-border/40"
                  >
                    <User className="h-4 w-4 text-wtwt-muted" />
                    {t('nav.profile')}
                  </Link>
                  <Link
                    to="/submit"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-wtwt-text hover:bg-wtwt-border/40"
                  >
                    <Upload className="h-4 w-4 text-wtwt-muted" />
                    {t('nav.submit')}
                  </Link>
                  <Link
                    to="/pricing"
                    onClick={() => setDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-wtwt-text hover:bg-wtwt-border/40"
                  >
                    <Tv className="h-4 w-4 text-wtwt-muted" />
                    {t('nav.pricing')}
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-wtwt-error hover:bg-wtwt-border/40 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4" />
                    {t('nav.logout')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden md:flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                {t('nav.login')}
              </Button>
              <Button variant="primary" size="sm" onClick={() => navigate('/register')}>
                {t('nav.register')}
              </Button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-wtwt-text hover:bg-wtwt-surface cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-wtwt-border bg-wtwt-surface px-4 py-4 space-y-4">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-wtwt-muted pointer-events-none" />
            <input
              type="search"
              value={searchValue}
              onChange={(e) => setSearchValue(e.target.value)}
              placeholder={t('common.searchPlaceholder')}
              className="w-full h-10 pl-9 pr-3 rounded-lg bg-wtwt-dark border border-wtwt-border text-sm text-wtwt-text placeholder:text-wtwt-muted focus:outline-none focus:ring-2 focus:ring-wtwt-accent"
            />
          </form>

          <nav className="flex flex-col gap-2">
            <NavLink to="/" end onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
              {t('nav.home')}
            </NavLink>
            <NavLink to="/catalog" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
              {t('nav.catalog')}
            </NavLink>
            <NavLink to="/circles" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
              {t('nav.circles')}
            </NavLink>
            <NavLink to="/watch-party" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
              {t('nav.watchParty')}
            </NavLink>
            <NavLink to="/pricing" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
              {t('nav.pricing')}
            </NavLink>
            <NavLink to="/submit" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
              {t('nav.submit')}
            </NavLink>
          </nav>

          {!isAuthenticated && (
            <div className="flex gap-2 pt-2 border-t border-wtwt-border">
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/login');
                }}
              >
                {t('nav.login')}
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/register');
                }}
              >
                {t('nav.register')}
              </Button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};
