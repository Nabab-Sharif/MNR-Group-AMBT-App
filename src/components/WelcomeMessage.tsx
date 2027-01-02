import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Fireworks } from "@/components/Fireworks";
import { formatTimeToTwelveHour } from "@/lib/utils";
import { useEffect, useRef } from "react";

interface WelcomeMessageProps {
  match: any;
  onClose: () => void;
}

export const WelcomeMessage = ({ match, onClose }: WelcomeMessageProps) => {
  const messageRef = useRef<HTMLDivElement>(null);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    });
  };

  return (
    <div
      className="welcome-message-overlay fixed inset-0 z-50 overflow-y-auto bg-gradient-to-br from-purple-950 via-slate-900 to-purple-950 flex items-start sm:items-center justify-center p-3 py-8 sm:p-4 animate-fade-in"
      onClick={onClose}
    >
      <Fireworks
        className="z-20"
        leftColor="#2dd4bf"
        rightColor="#fb923c"
        welcomeColor="#ec4899"
        bestLuckColor="#fbbf24"
        additionalBursts
      />

      {/* Close Button */}
      <Button
        onClick={onClose}
        size="icon"
        variant="ghost"
        className="absolute top-4 right-4 z-30 text-white/70"
      >
        <X className="h-6 w-6" />
      </Button>
      
      <div className="relative z-10 text-center space-y-4 sm:space-y-6 lg:space-y-3 animate-scale-in w-full" onClick={(e) => e.stopPropagation()} ref={messageRef}>
        {/* Welcome Title */}
        <div>
          <h1 className="text-5xl sm:text-7xl lg:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-rose-500 animate-shimmer">
            🎉 Welcome! 🎉
          </h1>
          <h2 className="text-2xl sm:text-4xl lg:text-2xl font-bold text-yellow-400 mt-2">
            Anis Memorial Badminton Tournament
          </h2>
          <p className="text-white/80 text-base sm:text-lg lg:text-sm mt-1">
            Organized by MNR Group
          </p>
        </div>

        {/* Match Card */}
        <div className="bg-slate-800/80 backdrop-blur-sm p-3 sm:p-6 lg:p-4 rounded-2xl border border-white/10 shadow-2xl animate-slide-up">
          {/* Group Name & Info */}
          <div className="text-center mb-4 lg:mb-2 animate-fade-in-up" style={{ animationDelay: '0.1s' }}>
            <div className="flex flex-wrap items-center justify-center gap-2 mb-3">
              <span className="inline-block bg-gradient-to-r from-cyan-500 to-blue-500 px-6 py-2 lg:px-4 lg:py-1 rounded-full text-white font-bold text-lg lg:text-base">
                Group {match.group_name}
              </span>
              {match.setLabel && (
                <span className="inline-block bg-gradient-to-r from-violet-500 to-purple-600 px-5 py-2 lg:px-4 lg:py-1 rounded-full text-white font-bold text-lg lg:text-base">
                  {match.setLabel}
                </span>
              )}
            </div>
          </div>

          {/* Match Info */}
          <div className="flex items-center justify-center gap-4 text-white/80 text-base sm:text-lg lg:text-sm mb-6 lg:mb-3 flex-wrap animate-fade-in-up" style={{ animationDelay: '0.2s' }}>
            <span className="flex items-center gap-1">
              📅 {formatDate(match.date)}
            </span>
            <span className="flex items-center gap-1">
              🏆 {formatTimeToTwelveHour(match.match_time)}
            </span>
            <span className="flex items-center gap-1">
              📍 {match.venue}
            </span>
          </div>

          {/* Teams Container */}
          <div className="flex flex-col xl:flex-row items-stretch xl:items-center justify-center gap-3 xl:gap-4 animate-fade-in-up" style={{ animationDelay: '0.3s' }}>
            {/* Team 1 */}
            <div className="flex-1 min-w-0 bg-gradient-to-br from-teal-600/50 to-cyan-700/50 rounded-xl p-3 sm:p-4 lg:p-3 border border-teal-500/30 animate-slide-in-left" style={{ animationDelay: '0.4s' }}>
              <h4 className="text-white font-bold text-2xl sm:text-3xl lg:text-2xl mb-1 animate-fade-in-up" style={{ animationDelay: '0.5s' }}>{match.team1_name}</h4>
              <p className="text-white/80 text-base lg:text-sm mb-4 lg:mb-2 animate-fade-in-up" style={{ animationDelay: '0.55s' }}>
                {match.team1_leader} <span className="text-yellow-400">(Leader)</span>
              </p>
              
              {/* Players */}
              <div className="flex justify-center gap-3 sm:gap-4 lg:gap-4 px-1 sm:px-3 xl:px-0">
                <div className="text-center animate-slide-in-left" style={{ animationDelay: '0.6s' }}>
                  <div className="w-28 h-28 sm:w-36 sm:h-36 lg:w-60 lg:h-60 xl:w-64 xl:h-64 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center text-white text-4xl sm:text-5xl font-bold mx-auto mb-3 lg:mb-2 shadow-lg overflow-hidden animate-scale-in" style={{ animationDelay: '0.65s' }}>
                    {match.team1_player1_photo ? (
                      <img src={match.team1_player1_photo} alt={match.team1_player1_name} className="w-full h-full object-cover" />
                    ) : (
                      match.team1_player1_name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <p className="text-white text-sm sm:text-base font-medium animate-fade-in-up" style={{ animationDelay: '0.7s' }}>{match.team1_player1_name}</p>
                  <p className="text-white/60 text-xs sm:text-sm">1st Men</p>
                </div>
                <div className="text-center animate-slide-in-left" style={{ animationDelay: '0.7s' }}>
                  <div className="w-28 h-28 sm:w-36 sm:h-36 lg:w-60 lg:h-60 xl:w-64 xl:h-64 rounded-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center text-white text-4xl sm:text-5xl font-bold mx-auto mb-3 lg:mb-2 shadow-lg overflow-hidden animate-scale-in" style={{ animationDelay: '0.75s' }}>
                    {match.team1_player2_photo ? (
                      <img src={match.team1_player2_photo} alt={match.team1_player2_name} className="w-full h-full object-cover" />
                    ) : (
                      match.team1_player2_name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <p className="text-white text-sm sm:text-base font-medium animate-fade-in-up" style={{ animationDelay: '0.75s' }}>{match.team1_player2_name}</p>
                  <p className="text-white/60 text-xs sm:text-sm">2nd Men</p>
                </div>
              </div>
            </div>

            {/* VS Badge */}
            <div className="self-center bg-gradient-to-r from-red-500 to-orange-500 text-white font-black text-xl sm:text-2xl px-4 sm:px-6 py-2 sm:py-3 rounded-xl shadow-lg transform transition-all duration-300 animate-bounce" style={{ animationDelay: '0.5s' }}>
              VS
            </div>

            {/* Team 2 */}
            <div className="flex-1 min-w-0 bg-gradient-to-br from-orange-600/50 to-amber-700/50 rounded-xl p-3 sm:p-4 lg:p-3 border border-orange-500/30 animate-slide-in-right" style={{ animationDelay: '0.4s' }}>
              <h4 className="text-white font-bold text-2xl sm:text-3xl lg:text-2xl mb-1 animate-fade-in-up" style={{ animationDelay: '0.5s' }}>{match.team2_name}</h4>
              <p className="text-white/80 text-base lg:text-sm mb-4 lg:mb-2 animate-fade-in-up" style={{ animationDelay: '0.55s' }}>
                {match.team2_leader} <span className="text-yellow-400">(Leader)</span>
              </p>
              
              {/* Players */}
              <div className="flex justify-center gap-3 sm:gap-4 lg:gap-4 px-1 sm:px-3 xl:px-0">
                <div className="text-center animate-slide-in-right" style={{ animationDelay: '0.6s' }}>
                  <div className="w-28 h-28 sm:w-36 sm:h-36 lg:w-60 lg:h-60 xl:w-64 xl:h-64 rounded-full bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center text-white text-4xl sm:text-5xl font-bold mx-auto mb-3 lg:mb-2 shadow-lg overflow-hidden animate-scale-in" style={{ animationDelay: '0.65s' }}>
                    {match.team2_player1_photo ? (
                      <img src={match.team2_player1_photo} alt={match.team2_player1_name} className="w-full h-full object-cover" />
                    ) : (
                      match.team2_player1_name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <p className="text-white text-sm sm:text-base font-medium animate-fade-in-up" style={{ animationDelay: '0.7s' }}>{match.team2_player1_name}</p>
                  <p className="text-white/60 text-xs sm:text-sm">1st Men</p>
                </div>
                <div className="text-center animate-slide-in-right" style={{ animationDelay: '0.7s' }}>
                  <div className="w-28 h-28 sm:w-36 sm:h-36 lg:w-60 lg:h-60 xl:w-64 xl:h-64 rounded-full bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center text-white text-4xl sm:text-5xl font-bold mx-auto mb-3 lg:mb-2 shadow-lg overflow-hidden animate-scale-in" style={{ animationDelay: '0.75s' }}>
                    {match.team2_player2_photo ? (
                      <img src={match.team2_player2_photo} alt={match.team2_player2_name} className="w-full h-full object-cover" />
                    ) : (
                      match.team2_player2_name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <p className="text-white text-sm sm:text-base font-medium animate-fade-in-up" style={{ animationDelay: '0.75s' }}>{match.team2_player2_name}</p>
                  <p className="text-white/60 text-xs sm:text-sm">2nd Men</p>
                </div>
              </div>
            </div>
          </div>

          {/* Live Banner */}
          <div className="mt-6 lg:mt-3 animate-fade-in-up" style={{ animationDelay: '0.6s' }}>
            <div className="inline-flex items-center gap-2 bg-gradient-to-r from-red-600/80 to-rose-600/80 text-white px-6 py-2 rounded-full animate-pulse">
              <span className="w-3 h-3 bg-red-400 rounded-full animate-pulse" />
              <span className="font-bold tracking-wide">MATCH IS NOW LIVE</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <p className="mx-auto inline-flex w-fit items-center rounded-full border border-amber-300/50 bg-amber-400/10 px-5 py-2 text-base font-bold text-amber-200 shadow-md shadow-amber-500/20 animate-fade-in-up sm:text-lg" style={{ animationDelay: '0.7s' }}>
          🎉 Best of Luck to Both Teams! 🎉
        </p>
      </div>
    </div>
  );
};
