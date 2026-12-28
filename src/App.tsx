import React, { useEffect, useState } from 'react';
import { type ThemeMode } from './components/BrandLogo';
import { CookieConsentProvider, useCookieConsent } from './components/CookieConsentManager';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { ClientPortalPage } from './pages/ClientPortalPage';
import { LandingPage } from './pages/LandingPage';
import { LegalPages } from './pages/LegalPages';

function getInitialTheme(): ThemeMode {
  try {
    const rawConsent = localStorage.getItem('onboard360_cookie_consent_v1');
    if (rawConsent) {
      const parsed = JSON.parse(rawConsent) as { preferences?: boolean };
      if (parsed.preferences) {
        const saved = localStorage.getItem('onboard360_theme');
        if (saved === 'dark' || saved === 'light' || saved === 'black') return saved;
      }
    }
  } catch {
    // ignore storage access issues
  }
  return 'light';
}

function AppRoutes({
  pathname,
  theme,
  onToggleTheme,
  onNavigate,
}: {
  pathname: string;
  theme: ThemeMode;
  onToggleTheme: (next?: ThemeMode) => void;
  onNavigate: (path: string) => void;
}) {
  const { consent } = useCookieConsent();

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark' || theme === 'black');
    document.documentElement.classList.toggle('dark-black', theme === 'black');
    try {
      if (consent.preferences) {
        localStorage.setItem('onboard360_theme', theme);
      } else {
        localStorage.removeItem('onboard360_theme');
      }
    } catch {
      // ignore storage errors
    }
  }, [theme, consent.preferences]);

  if (pathname === '/privacidade' || pathname.startsWith('/privacidade/')) {
    return <LegalPages page="privacidade" theme={theme} onToggleTheme={onToggleTheme} onNavigate={onNavigate} />;
  }
  if (pathname === '/termos' || pathname.startsWith('/termos/')) {
    return <LegalPages page="termos" theme={theme} onToggleTheme={onToggleTheme} onNavigate={onNavigate} />;
  }
  if (pathname === '/cookies' || pathname.startsWith('/cookies/')) {
    return <LegalPages page="cookies" theme={theme} onToggleTheme={onToggleTheme} onNavigate={onNavigate} />;
  }

  if (pathname.startsWith('/portal/')) {
    const token = pathname.slice('/portal/'.length).split('/')[0];
    return (
      <ClientPortalPage
        token={decodeURIComponent(token)}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onNavigate={onNavigate}
      />
    );
  }

  if (pathname.startsWith('/admin') || pathname.startsWith('/interno')) {
    return <AdminDashboardPage theme={theme} onToggleTheme={onToggleTheme} onNavigate={onNavigate} />;
  }

  return <LandingPage theme={theme} onToggleTheme={onToggleTheme} onNavigate={onNavigate} />;
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme);
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path: string) => {
    if (path !== pathname) {
      window.history.pushState({}, '', path);
      setPathname(path);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const toggleTheme = (next?: ThemeMode) => {
    if (next) {
      setTheme(next);
      return;
    }
    setTheme((prev) => (prev === 'light' ? 'dark' : prev === 'dark' ? 'black' : 'light'));
  };

  return (
    <CookieConsentProvider onNavigate={navigate}>
      <AppRoutes
        pathname={pathname}
        theme={theme}
        onToggleTheme={toggleTheme}
        onNavigate={navigate}
      />
    </CookieConsentProvider>
  );
}
