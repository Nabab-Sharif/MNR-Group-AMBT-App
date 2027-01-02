import { Star, X } from "lucide-react";
import { useEffect, useState, useRef } from "react";
import { playWinSound } from "@/lib/soundEffects";

interface WinCelebrationProps {
  match: any;
  onClose: () => void;
}

// Confetti particle component
const Confetti = () => {
  const [particles, setParticles] = useState<Array<{
    id: number;
    x: number;
    delay: number;
    duration: number;
    color: string;
    size: number;
    rotation: number;
  }>>([]);

  useEffect(() => {
    const colors = ['#FFD700', '#FFA500', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8'];
    const newParticles = Array.from({ length: 60 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      delay: Math.random() * 2,
      duration: 3 + Math.random() * 2,
      color: colors[Math.floor(Math.random() * colors.length)],
      size: 8 + Math.random() * 12,
      rotation: Math.random() * 360,
    }));
    setParticles(newParticles);
  }, []);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden z-50">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute animate-confetti-fall"
          style={{
            left: `${p.x}%`,
            top: '-5%',
            animationDelay: `${p.delay}s`,
            animationDuration: `${p.duration}s`,
          }}
        >
          <div
            className="animate-confetti-spin"
            style={{
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
              transform: `rotate(${p.rotation}deg)`,
              borderRadius: Math.random() > 0.5 ? '50%' : '0%',
            }}
          />
        </div>
      ))}
    </div>
  );
};

// Floating stars background
const FloatingStars = () => {
  const stars = Array.from({ length: 20 }, (_, i) => ({
    id: i,
    x: Math.random() * 100,
    y: Math.random() * 100,
    delay: Math.random() * 3,
    size: 12 + Math.random() * 20,
  }));

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {stars.map((star) => (
        <Star
          key={star.id}
          className="absolute text-yellow-400 animate-twinkle"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.size,
            height: star.size,
            animationDelay: `${star.delay}s`,
          }}
          fill="currentColor"
        />
      ))}
    </div>
  );
};

const Fireworks = () => {
  const bursts = [
    { id: "top-left", delay: "0s" },
    { id: "top-right", delay: "1s" },
    { id: "bottom-left", delay: "2s" },
    { id: "bottom-right", delay: "3s" },
  ];
  const colors = ["#FFD700", "#FF6B6B", "#4ECDC4", "#45B7D1", "#DDA0DD"];

  return (
    <div className="pointer-events-none fixed inset-0 z-30 overflow-hidden" aria-hidden="true">
      {bursts.map((burst) => (
        <div
          key={burst.id}
          className={`firework-launch firework-launch-${burst.id}`}
          style={{ animationDelay: burst.delay }}
        >
          <span
            className={`firework-rocket firework-rocket-${burst.id}`}
            style={{ animationDelay: burst.delay }}
          />
          <svg
            viewBox="0 0 100 100"
            className="firework-explosion"
            style={{ animationDelay: burst.delay }}
          >
            {Array.from({ length: 18 }, (_, index) => {
              const angle = (index / 18) * Math.PI * 2;
              const innerRadius = 16;
              const outerRadius = index % 3 === 0 ? 46 : 40;
              const innerX = 50 + Math.cos(angle) * innerRadius;
              const innerY = 50 + Math.sin(angle) * innerRadius;
              const outerX = 50 + Math.cos(angle) * outerRadius;
              const outerY = 50 + Math.sin(angle) * outerRadius;
              const color = colors[index % colors.length];

              return (
                <g key={`${burst.id}-${index}`}>
                  <line
                    x1={innerX}
                    y1={innerY}
                    x2={outerX}
                    y2={outerY}
                    stroke={color}
                    strokeWidth="3"
                    strokeLinecap="round"
                  />
                  <circle cx={outerX} cy={outerY} r="3" fill={color} />
                </g>
              );
            })}
          </svg>
        </div>
      ))}
    </div>
  );
};

export const WinCelebration = ({ match, onClose }: WinCelebrationProps) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const isTeam1Winner = match.winner === match.team1_name;
  const winningTeam = isTeam1Winner ? {
    name: match.team1_name,
    leader: match.team1_leader,
    player1: match.team1_player1_name,
    player2: match.team1_player2_name,
    player1Photo: match.team1_player1_photo,
    player2Photo: match.team1_player2_photo,
    score: match.team1_score || 15,
  } : {
    name: match.team2_name,
    leader: match.team2_leader,
    player1: match.team2_player1_name,
    player2: match.team2_player2_name,
    player1Photo: match.team2_player1_photo,
    player2Photo: match.team2_player2_photo,
    score: match.team2_score || 15,
  };

  const losingTeam = isTeam1Winner ? {
    name: match.team2_name,
    player1: match.team2_player1_name,
    player2: match.team2_player2_name,
  } : {
    name: match.team1_name,
    player1: match.team1_player1_name,
    player2: match.team1_player2_name,
  };

  const losingScore = isTeam1Winner ? (match.team2_score || 0) : (match.team1_score || 0);

  useEffect(() => {
    const winnerName = isTeam1Winner ? match.team1_name : match.team2_name;
    playWinSound(winnerName);
  }, [isTeam1Winner, match.team1_name, match.team2_name]);

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto p-1 sm:p-2 cursor-pointer"
      onClick={onClose}
      style={{ perspective: '1200px' }}
    >
      {/* Enhanced animated gradient background with fire colors */}
      <div className="absolute inset-0 bg-gradient-to-br from-red-900 via-orange-900 to-yellow-900 animate-gradient-shift" />
      
      {/* Fire-like radial glow effect */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,69,0,0.4)_0%,rgba(255,165,0,0.2)_40%,transparent_70%)] animate-pulse-slow" />
      
      {/* Additional flame glow layers */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(255,215,0,0.2)_0%,transparent_50%)] animate-pulse-glow" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_70%,rgba(255,69,0,0.15)_0%,transparent_50%)] animate-pulse-glow" style={{ animationDelay: '0.5s' }} />
      
      {/* Fireworks */}
      <Fireworks />

      {/* Confetti */}
      <Confetti />
      
      {/* Floating stars */}
      <FloatingStars />
      
      {/* Close button */}
      <button
        onClick={onClose}
        className="fixed top-2 right-2 sm:top-4 sm:right-4 z-[9999] bg-white/20 hover:bg-white/30 rounded-full p-2 transition-all"
      >
        <X className="h-6 w-6 text-white" />
      </button>
      
      {/* Main content with 3D perspective */}
      <div className="relative z-20 text-center space-y-2 sm:space-y-3 animate-celebration-entrance w-full mx-auto px-1 sm:px-2 py-2 min-h-[calc(100vh-0.5rem)] flex flex-col justify-start" ref={contentRef} style={{ transformStyle: 'preserve-3d' }}>
        {/* Tournament Header - Larger */}
        <div className="animate-fade-in text-white">
          <div className="text-base sm:text-lg md:text-xl lg:text-3xl xl:text-4xl font-black tracking-wide">ANIS MEMORIAL BADMINTON TOURNAMENT</div>
          <div className="text-xs sm:text-sm lg:text-base xl:text-lg text-white/85 mt-0.5">2026-2027 • Organized by MNR Group</div>
        </div>

        {/* Congratulations Text with fire glow effect */}
        <div className="relative">
          <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-black bg-gradient-to-r from-yellow-300 via-amber-400 to-yellow-300 bg-clip-text text-transparent animate-shimmer drop-shadow-lg animate-text-fire-glow">
            ✨ MATCH WINNER! ✨
          </h1>
          <p className="text-white/80 text-xs sm:text-sm md:text-base mt-1 animate-fade-in-delayed">
            Congratulations on an amazing victory!
          </p>
        </div>

        <div className="grid grid-cols-2 items-center gap-4 sm:gap-8 lg:grid-cols-3 lg:gap-8 w-full px-1 sm:px-2" style={{ perspective: '1000px' }}>
          <div className="order-1 text-center transform transition-all hover:scale-105" style={{ transformStyle: 'preserve-3d', transformOrigin: 'center', animation: 'rotateYLeft 6s ease-in-out infinite' }}>
            <div className="animate-player-fire-entrance">
              <div className="relative mx-auto w-fit winner-player-float">
                <div className="absolute inset-0 bg-gradient-to-r from-orange-600 to-red-600 rounded-full blur-2xl opacity-60 animate-flame-flare" style={{ width: 'calc(100% + 30px)', height: 'calc(100% + 30px)', margin: '-15px' }} />
                <div className="absolute inset-0 bg-gradient-to-r from-yellow-400 to-orange-400 rounded-full blur-xl opacity-40 animate-pulse-glow" style={{ width: 'calc(100% + 15px)', height: 'calc(100% + 15px)', margin: '-7.5px' }} />
                <div className="relative h-20 w-20 sm:h-24 sm:w-24 md:h-28 md:w-28 lg:h-72 lg:w-72 xl:h-80 xl:w-80 rounded-full flex items-center justify-center text-2xl sm:text-3xl md:text-4xl font-bold border-4 border-yellow-300 ring-4 ring-amber-300/60 ring-offset-4 ring-offset-yellow-900 mx-auto overflow-hidden shadow-2xl bg-gradient-to-br from-yellow-300 to-amber-400 transform transition-all duration-300 hover:scale-110 hover:shadow-2xl animate-fire-glow-pulse" style={{ boxShadow: '0 0 30px rgba(255, 69, 0, 0.5), 0 0 60px rgba(255, 165, 0, 0.3), inset 0 0 15px rgba(255, 215, 0, 0.2)' }}>
                  {winningTeam.player1Photo ? (
                    <img src={winningTeam.player1Photo} alt={winningTeam.player1} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-yellow-900">{winningTeam.player1.charAt(0).toUpperCase()}</span>
                  )}
                </div>
              </div>
              <p className="font-bold text-white text-xs sm:text-sm md:text-base mt-1 sm:mt-2 animate-fade-in-up">{winningTeam.player1}</p>
            </div>
          </div>

          <div className="order-3 col-span-2 lg:order-2 lg:col-span-1 flex flex-col items-center gap-2 sm:gap-3 text-center">
            <div className="space-y-1 animate-fade-in-up">
              <h2 className="text-xl sm:text-2xl md:text-3xl lg:text-4xl font-black text-white drop-shadow-lg animate-text-fire-glow">
                {winningTeam.name}
              </h2>
              <div className="flex items-center justify-center gap-1 sm:gap-2">
                <span className="text-yellow-400 text-base sm:text-lg animate-pulse">🔥</span>
                <p className="text-sm sm:text-base md:text-lg font-bold text-yellow-400 animate-text-fire-glow">
                  Group {match.group_name}
                </p>
                <span className="text-yellow-400 text-base sm:text-lg animate-pulse">🔥</span>
              </div>
            </div>

            <div className="animate-score-pop">
              <div className="inline-flex items-center gap-2 sm:gap-3 bg-gradient-to-r from-yellow-400 via-amber-400 to-yellow-400 px-3 sm:px-5 md:px-8 py-2 sm:py-3 rounded-xl sm:rounded-2xl shadow-2xl animate-fire-glow-pulse text-center" style={{ boxShadow: '0 0 30px rgba(255, 69, 0, 0.4), 0 0 60px rgba(255, 165, 0, 0.3)' }}>
                <span className="text-2xl sm:text-3xl md:text-4xl font-black text-yellow-900 animate-text-fire-glow">{winningTeam.score}</span>
                <span className="text-lg sm:text-xl md:text-2xl font-bold text-yellow-900/60">-</span>
                <span className="text-2xl sm:text-3xl md:text-4xl font-black text-yellow-900/60">{losingScore}</span>
              </div>
            </div>

            <div className="animate-fade-in-up w-full">
              <div className="bg-gradient-to-r from-red-900/60 to-pink-900/60 px-3 sm:px-4 py-1 sm:py-2 rounded-lg sm:rounded-xl border-2 border-red-500/70 shadow-lg" style={{ boxShadow: '0 0 20px rgba(220, 38, 38, 0.3)' }}>
                <p className="text-white/80 text-[10px] sm:text-xs md:text-sm font-semibold">Competing Team</p>
                <p className="text-white text-xs sm:text-sm md:text-base font-bold mt-0.5">{losingTeam.name}</p>
                <p className="text-white/70 text-[10px] sm:text-xs mt-0.5 line-clamp-2">{losingTeam.player1} & {losingTeam.player2}</p>
              </div>
            </div>

            <div className="animate-fade-in-up">
              <div className="inline-block bg-gradient-to-r from-emerald-500 to-teal-500 px-3 sm:px-4 py-1 sm:py-2 rounded-lg sm:rounded-xl shadow-xl animate-fire-glow-pulse">
                <p className="text-sm sm:text-base md:text-xl font-bold text-white flex items-center gap-1 sm:gap-2 animate-text-fire-glow justify-center">
                  🎉 MATCH WINNER! 🎉
                </p>
              </div>
            </div>
          </div>

          <div className="order-2 text-center transform transition-all hover:scale-105 lg:order-3" style={{ transformStyle: 'preserve-3d', transformOrigin: 'center', animation: 'rotateYRight 6s ease-in-out infinite' }}>
            <div className="animate-player-fire-entrance">
              <div className="relative mx-auto w-fit winner-player-float" style={{ animationDelay: '0.35s' }}>
                <div className="absolute inset-0 bg-gradient-to-r from-orange-600 to-red-600 rounded-full blur-2xl opacity-60 animate-flame-flare" style={{ width: 'calc(100% + 30px)', height: 'calc(100% + 30px)', margin: '-15px', animationDelay: '0.2s' }} />
                <div className="absolute inset-0 bg-gradient-to-r from-yellow-400 to-orange-400 rounded-full blur-xl opacity-40 animate-pulse-glow" style={{ width: 'calc(100% + 15px)', height: 'calc(100% + 15px)', margin: '-7.5px', animationDelay: '0.1s' }} />
                <div className="relative h-20 w-20 sm:h-24 sm:w-24 md:h-28 md:w-28 lg:h-72 lg:w-72 xl:h-80 xl:w-80 rounded-full flex items-center justify-center text-2xl sm:text-3xl md:text-4xl font-bold border-4 border-yellow-300 ring-4 ring-amber-300/60 ring-offset-4 ring-offset-yellow-900 mx-auto overflow-hidden shadow-2xl bg-gradient-to-br from-yellow-300 to-amber-400 transform transition-all duration-300 hover:scale-110 hover:shadow-2xl animate-fire-glow-pulse" style={{ animationDelay: '0.2s', boxShadow: '0 0 30px rgba(255, 69, 0, 0.5), 0 0 60px rgba(255, 165, 0, 0.3), inset 0 0 15px rgba(255, 215, 0, 0.2)' }}>
                  {winningTeam.player2Photo ? (
                    <img src={winningTeam.player2Photo} alt={winningTeam.player2} className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-yellow-900">{winningTeam.player2.charAt(0).toUpperCase()}</span>
                  )}
                </div>
              </div>
              <p className="font-bold text-white text-xs sm:text-sm md:text-base mt-1 sm:mt-2 animate-fade-in-up">{winningTeam.player2}</p>
            </div>
          </div>
        </div>

        {/* Close Instruction */}
        <p className="text-white/60 text-xs sm:text-sm md:text-base animate-pulse">
          Click anywhere or press X to continue
        </p>
      </div>
    </div>
  );
};
