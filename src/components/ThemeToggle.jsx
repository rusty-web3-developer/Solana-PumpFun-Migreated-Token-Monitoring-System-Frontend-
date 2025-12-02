import { useTheme } from '../context/ThemeContext'

const icons = {
  sun: (
    <svg height="20" width="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
  ),
  moon: (
    <svg height="20" width="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1111.21 3a7 7 0 109.79 9.79z"/></svg>
  ),
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme()

  return (
    <button 
      className="inline-flex items-center justify-center w-10 h-10 rounded-md border border-gray-300 hover:text-gray-900 dark:hover:text-gray-100 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors" 
      onClick={toggleTheme} 
      aria-label="Toggle theme"
      title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
    >
      {theme === 'dark' ? icons.sun : icons.moon}
    </button>
  )
}

export default ThemeToggle


