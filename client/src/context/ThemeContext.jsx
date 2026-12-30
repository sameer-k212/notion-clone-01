import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const { user, updateUserPrefs } = useAuth();
  const [theme, setTheme] = useState(() => localStorage.getItem('noted_theme') || 'light');

  useEffect(() => {
    if (user?.theme === 'dark' || user?.theme === 'light') {
      setTheme(user.theme);
    }
  }, [user?.theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('noted_theme', theme);
  }, [theme]);

  const toggleTheme = useCallback(async () => {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    if (user) {
      try {
        await updateUserPrefs({ theme: next });
      } catch {
        // non-fatal
      }
    }
  }, [theme, user, updateUserPrefs]);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
