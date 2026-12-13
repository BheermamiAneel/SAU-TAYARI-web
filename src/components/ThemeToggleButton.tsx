import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface ThemeToggleButtonProps {
  variant?: 'default' | 'inverted' | 'compact';
  className?: string;
}

export function ThemeToggleButton({
  variant = 'default',
  className = '',
}: ThemeToggleButtonProps) {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === 'dark';
  const label = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';

  const variantClasses =
    variant === 'inverted'
      ? 'text-white hover:bg-white/15 border border-white/20 bg-white/10'
      : variant === 'compact'
        ? 'text-[#252525] dark:text-[#F4EFE6] hover:bg-[#F3EBE0] dark:hover:bg-[#24262D]'
        : 'text-[#702B32] dark:text-[#F5B51F] bg-[#F7F1E7]/75 dark:bg-[#202228] border border-[#EAE2D3] dark:border-[#2E3036] hover:bg-[#F0E6D6] dark:hover:bg-[#2A2D35]';

  return (
    <button
      type="button"
      onClick={toggleTheme}
      title={label}
      aria-label={label}
      aria-pressed={isDark}
      data-testid="theme-toggle-button"
      className={`inline-flex items-center justify-center w-10 h-10 sm:w-10.5 sm:h-10.5 rounded-xl transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#702B32] dark:focus-visible:outline-[#F5B51F] ${variantClasses} ${className}`}
    >
      {isDark ? (
        <Sun className="w-[18px] h-[18px] text-[#F5B51F]" strokeWidth={2.2} />
      ) : (
        <Moon
          className={`w-[18px] h-[18px] ${
            variant === 'inverted' ? 'text-white' : 'text-[#702B32]'
          }`}
          strokeWidth={2.1}
        />
      )}
    </button>
  );
}
