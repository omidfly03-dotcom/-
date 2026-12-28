import { useEffect, useRef, useState } from 'react';
import { Check, Palette } from 'lucide-react';
import { COLOR_THEMES, type ColorThemeId } from '../utils/theme';

interface ThemeSwitcherProps {
  value: ColorThemeId;
  darkMode: boolean;
  onChange: (theme: ColorThemeId) => void;
}

export function ThemeSwitcher({ value, darkMode, onChange }: ThemeSwitcherProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const activePreset = COLOR_THEMES.find((t) => t.id === value) ?? COLOR_THEMES[0];

  useEffect(() => {
    if (!open) return;
    const onOutside = (ev: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onOutside);
    return () => window.removeEventListener('mousedown', onOutside);
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="تغییر پالت رنگی"
        aria-expanded={open}
        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors whitespace-nowrap shrink-0"
      >
        <span className="flex items-center -space-x-1 space-x-reverse">
          <span
            className="w-3 h-3 rounded-full ring-1 ring-white dark:ring-slate-900"
            style={{ backgroundColor: activePreset.swatchPrimary }}
          />
          <span
            className="w-3 h-3 rounded-full ring-1 ring-white dark:ring-slate-900"
            style={{ backgroundColor: activePreset.swatchSecondary }}
          />
        </span>
        <Palette className="w-3.5 h-3.5 opacity-80 hidden sm:inline" />
        <span className="hidden md:inline">{activePreset.label}</span>
      </button>

      {open && (
        <div
          role="menu"
          aria-label="انتخاب تم رنگی"
          className="panel-enter absolute left-0 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0e151f] shadow-2xl p-2 z-50 space-y-1"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            پالت رنگی رابط کاربری
          </div>
          {COLOR_THEMES.map((preset) => {
            const selected = preset.id === value;
            return (
              <button
                key={preset.id}
                type="button"
                role="menuitem"
                onClick={() => {
                  onChange(preset.id);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-right transition-colors ${
                  selected
                    ? 'bg-slate-100 dark:bg-slate-800/90 text-slate-900 dark:text-white'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50 text-slate-700 dark:text-slate-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-lg shrink-0 border border-black/10 dark:border-white/10 overflow-hidden grid grid-cols-2"
                    style={{ backgroundColor: darkMode ? preset.darkSwatchBg : preset.swatchBg }}
                  >
                    <span className="h-full" style={{ backgroundColor: preset.swatchPrimary }} />
                    <span className="h-full" style={{ backgroundColor: preset.swatchSecondary }} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-semibold truncate">{preset.label}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {preset.subtitle}
                    </div>
                  </div>
                </div>
                {selected && (
                  <Check
                    className="w-4 h-4 shrink-0"
                    style={{ color: preset.swatchPrimary }}
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
