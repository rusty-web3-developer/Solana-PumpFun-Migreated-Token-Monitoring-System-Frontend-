import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const ThemeContext = createContext({
  theme: 'dark',
  setTheme: () => {},
  toggleTheme: () => {},
})

// const THEME_VARS = {
//   light: {
//     '--bg': '#f9fafb',
//     '--surface': '#ffffff',
//     '--surface-elev': '#ffffff',
//     '--text': '#111827',
//     '--muted': '#6b7280',
//     '--border': '#e5e7eb',
//     '--chip-bg': '#f3f4f6',
//     '--accent': '#2563eb',
//     '--accent-border': '#3b82f6',
//   },
//   dark: {
//     '--bg': '#030712',
//     '--surface': '#111827',
//     '--surface-elev': '#1f2937',
//     '--text': '#f9fafb',
//     '--muted': '#9ca3af',
//     '--border': '#374151',
//     '--chip-bg': '#1f2937',
//     '--accent': '#3b82f6',
//     '--accent-border': '#60a5fa',
//   },
// }

function getPreferredTheme() {
  if (typeof window === 'undefined') {
    return 'dark'
  }

  const stored = window.localStorage.getItem('theme')
  if (stored === 'light' || stored === 'dark') {
    return stored
  }

  if (window.matchMedia) {
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  }

  return 'dark'
}

function applyThemeToDocument(theme) {
  if (typeof document === 'undefined') return

  const root = document.documentElement
  const body = document.body

  root.setAttribute('data-theme', theme)

  if (theme === 'dark') {
    root.classList.add('dark')
    body?.classList.add('dark')
  } else {
    root.classList.remove('dark')
    body?.classList.remove('dark')
  }

  // const variables = THEME_VARS[theme] || THEME_VARS.dark
  // for (const [name, value] of Object.entries(variables)) {
  //   root.style.setProperty(name, value)
  // }
  // root.style.colorScheme = theme
  // if (body) {
  //   body.style.colorScheme = theme
  // }
}

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(getPreferredTheme)

  useEffect(() => {
    applyThemeToDocument(theme)
    window.localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = (event) => {
      setTheme((current) => {
        const stored = window.localStorage.getItem('theme')
        if (stored === 'light' || stored === 'dark') {
          return current
        }
        return event.matches ? 'dark' : 'light'
      })
    }

    mediaQuery.addEventListener('change', handleChange)
    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key === 'theme' && (event.newValue === 'dark' || event.newValue === 'light')) {
        setTheme(event.newValue)
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const value = useMemo(() => ({
    theme,
    setTheme,
    toggleTheme: () => setTheme((current) => (current === 'dark' ? 'light' : 'dark')),
  }), [theme])

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const context = useContext(ThemeContext)
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return context
}


