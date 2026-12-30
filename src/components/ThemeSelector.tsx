import { useTheme, type ThemeName } from "@/contexts/ThemeContext";
import { Palette } from "lucide-react";
import { useState } from "react";

const THEME_COLORS: Record<ThemeName, { name: string; primary: string; secondary: string; gradient: string; icon: string }> = {
  ocean: {
    name: "Ocean",
    primary: "#0096FF",
    secondary: "#00D9FF",
    gradient: "from-blue-600 to-cyan-500",
    icon: "🌊",
  },
  forest: {
    name: "Forest",
    primary: "#22C55E",
    secondary: "#86EFAC",
    gradient: "from-green-600 to-lime-500",
    icon: "🌲",
  },
  sunset: {
    name: "Sunset",
    primary: "#FF6B35",
    secondary: "#FFD60A",
    gradient: "from-orange-600 to-yellow-500",
    icon: "🌅",
  },
  amethyst: {
    name: "Amethyst",
    primary: "#A855F7",
    secondary: "#D8B4FE",
    gradient: "from-purple-600 to-pink-500",
    icon: "💜",
  },
  gold: {
    name: "Gold",
    primary: "#FBBF24",
    secondary: "#FCD34D",
    gradient: "from-amber-600 to-yellow-400",
    icon: "✨",
  },
  sky: {
    name: "Sky",
    primary: "#3B82F6",
    secondary: "#E0F2FE",
    gradient: "from-sky-600 to-blue-400",
    icon: "☁️",
  },
  white: {
    name: "White",
    primary: "#3B82F6",
    secondary: "#7C3AED",
    gradient: "from-blue-500 to-purple-500",
    icon: "⚪",
  },
  dark: {
    name: "Dark",
    primary: "#4DADFF",
    secondary: "#27D1D1",
    gradient: "from-slate-900 to-slate-700",
    icon: "🌑",
  },
  midnight: {
    name: "Midnight",
    primary: "#668CFF",
    secondary: "#33C7E8",
    gradient: "from-indigo-950 to-blue-700",
    icon: "🌌",
  },
  graphite: {
    name: "Graphite",
    primary: "#33B8E8",
    secondary: "#F5A623",
    gradient: "from-zinc-900 to-slate-600",
    icon: "⚙️",
  },
  rose: {
    name: "Rose",
    primary: "#F06491",
    secondary: "#F47B5D",
    gradient: "from-rose-950 to-pink-600",
    icon: "🌹",
  },
  lavender: {
    name: "Lavender",
    primary: "#B07AF5",
    secondary: "#6F9AFF",
    gradient: "from-violet-950 to-purple-600",
    icon: "🪻",
  },
  mint: {
    name: "Mint",
    primary: "#53D6A9",
    secondary: "#39C7D9",
    gradient: "from-emerald-950 to-teal-600",
    icon: "🍃",
  },
  coral: {
    name: "Coral",
    primary: "#F06F45",
    secondary: "#EB5D83",
    gradient: "from-orange-950 to-rose-600",
    icon: "🪸",
  },
  emerald: {
    name: "Emerald",
    primary: "#21C77A",
    secondary: "#A0D943",
    gradient: "from-emerald-950 to-green-600",
    icon: "💎",
  },
  aurora: {
    name: "Aurora",
    primary: "#53D6A9",
    secondary: "#39C7D9",
    gradient: "from-teal-900 via-cyan-700 to-violet-700",
    icon: "✨",
  },
  cyber: {
    name: "Cyber",
    primary: "#E033FF",
    secondary: "#00E6D1",
    gradient: "from-fuchsia-950 via-purple-800 to-cyan-700",
    icon: "⚡",
  },
  monsoon: {
    name: "Monsoon",
    primary: "#4D9FEB",
    secondary: "#68C7A7",
    gradient: "from-slate-900 via-blue-800 to-teal-700",
    icon: "🌧️",
  },
};

export const ThemeSelector = () => {
  const { currentTheme, setTheme, themes } = useTheme();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2.5 rounded-lg bg-card hover:bg-muted transition-all duration-300 border border-border group"
        title="Change website theme"
        aria-label="Change website theme"
        aria-expanded={isOpen}
      >
        <Palette className="w-5 h-5 text-foreground group-hover:scale-110 transition-transform" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 bg-card border border-border rounded-xl shadow-2xl p-4 w-[90vw] max-w-lg max-h-[80vh] overflow-y-auto z-50 backdrop-blur-sm">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-border">
            <Palette className="w-4 h-4 text-accent" />
            <h3 className="font-semibold text-foreground">Website Theme</h3>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {themes.map((theme: ThemeName) => {
              const themeInfo = THEME_COLORS[theme];
              const isActive = currentTheme === theme;

              return (
                <button
                  key={theme}
                  aria-label={`Select ${themeInfo.name} theme`}
                  aria-pressed={isActive}
                  onClick={() => {
                    setTheme(theme);
                    setIsOpen(false);
                  }}
                  className={`group relative overflow-hidden rounded-lg p-3 transition-all duration-300 ${
                    isActive
                      ? "ring-2 ring-offset-2 ring-offset-card ring-accent scale-105"
                      : "hover:scale-105"
                  }`}
                >
                  {/* Background gradient preview */}
                  <div
                    className={`absolute inset-0 bg-gradient-to-br ${themeInfo.gradient} opacity-80 group-hover:opacity-90 transition-opacity`}
                  />

                  {/* Content */}
                  <div className="relative flex flex-col items-center gap-2">
                    <span className="text-2xl">{themeInfo.icon}</span>
                    <span className="text-xs font-semibold text-white drop-shadow">
                      {themeInfo.name}
                    </span>
                  </div>

                  {/* Active indicator */}
                  {isActive && (
                    <div className="absolute top-1 right-1 w-2 h-2 bg-white rounded-full shadow-lg" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Preview colors */}
          <div className="mt-4 pt-4 border-t border-border">
            <p className="text-xs text-muted-foreground mb-2">Current Theme</p>
            <div className="flex gap-2">
              <div
                className="w-6 h-6 rounded-lg border border-border"
                style={{
                  backgroundColor: THEME_COLORS[currentTheme].primary,
                }}
              />
              <div
                className="w-6 h-6 rounded-lg border border-border"
                style={{
                  backgroundColor: THEME_COLORS[currentTheme].secondary,
                }}
              />
              <span className="text-xs text-muted-foreground">
                {THEME_COLORS[currentTheme].name}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
