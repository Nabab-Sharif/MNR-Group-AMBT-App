import { useEffect, useState, type KeyboardEvent } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Trophy, Target, TrendingUp, Calendar, User, Building2, MapPin, Zap, Award } from "lucide-react";

interface PlayerStats {
  name: string;
  photo: string | null;
  department: string | null;
  unit: string | null;
  total_score: number;
  matches_played: number;
  matches_won: number;
  matches_lost: number;
  matchHistory: Array<{
    match_id: string;
    date: string;
    opponent_team: string;
    score: number;
    result: 'won' | 'lost' | 'pending';
    match_time: string;
  }>;
}

type HistoryFilter = "points" | "won" | "lost" | "performance" | null;

export default function PlayerProfilePage() {
  const { playerName } = useParams();
  const navigate = useNavigate();
  const [player, setPlayer] = useState<PlayerStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>(null);

  useEffect(() => {
    if (!playerName) return;

    let active = true;
    setLoading(true);
    const fetchPlayerStats = async () => {
      const decodedName = decodeURIComponent(playerName);

      // Fetch all matches where this player participated
      const { data: matches, error } = await supabase
        .from('matches')
        .select('*')
        .or(`team1_player1_name.eq.${decodedName},team1_player2_name.eq.${decodedName},team2_player1_name.eq.${decodedName},team2_player2_name.eq.${decodedName}`);

      if (error) {
        if (active) {
          console.error('Error fetching player stats:', error);
          setLoading(false);
        }
        return;
      }

      if (!matches || matches.length === 0) {
        if (active) {
          setPlayer(null);
          setLoading(false);
        }
        return;
      }

      let totalScore = 0;
      let matchesWon = 0;
      let matchesLost = 0;
      let photo: string | null = null;
      let department: string | null = null;
      let unit: string | null = null;
      const matchHistory: PlayerStats['matchHistory'] = [];

      matches.forEach(match => {
        let playerScore = 0;
        let playerTeam = '';
        let opponentTeam = '';

        if (match.team1_player1_name === decodedName) {
          playerScore = match.team1_player1_score || 0;
          photo = photo || match.team1_player1_photo;
          department = department || match.team1_player1_department;
          unit = unit || match.team1_player1_unit;
          playerTeam = match.team1_name;
          opponentTeam = match.team2_name;
        } else if (match.team1_player2_name === decodedName) {
          playerScore = match.team1_player2_score || 0;
          photo = photo || match.team1_player2_photo;
          department = department || match.team1_player2_department;
          unit = unit || match.team1_player2_unit;
          playerTeam = match.team1_name;
          opponentTeam = match.team2_name;
        } else if (match.team2_player1_name === decodedName) {
          playerScore = match.team2_player1_score || 0;
          photo = photo || match.team2_player1_photo;
          department = department || match.team2_player1_department;
          unit = unit || match.team2_player1_unit;
          playerTeam = match.team2_name;
          opponentTeam = match.team1_name;
        } else if (match.team2_player2_name === decodedName) {
          playerScore = match.team2_player2_score || 0;
          photo = photo || match.team2_player2_photo;
          department = department || match.team2_player2_department;
          unit = unit || match.team2_player2_unit;
          playerTeam = match.team2_name;
          opponentTeam = match.team1_name;
        }

        totalScore += playerScore;

        let result: 'won' | 'lost' | 'pending' = 'pending';
        if (match.status === 'completed' && match.winner) {
          if (match.winner === playerTeam) {
            matchesWon++;
            result = 'won';
          } else {
            matchesLost++;
            result = 'lost';
          }
        }

        matchHistory.push({
          match_id: match.id,
          date: match.date,
          opponent_team: opponentTeam,
          score: playerScore,
          result,
          match_time: match.match_time || '12:00'
        });
      });

      if (active) {
        setPlayer({
          name: decodedName,
          photo,
          department,
          unit,
          total_score: totalScore,
          matches_played: matches.length,
          matches_won: matchesWon,
          matches_lost: matchesLost,
          matchHistory: matchHistory.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
        });
        setLoading(false);
      }
    };

    void fetchPlayerStats();
    const channel = supabase
      .channel(`player-matches:${encodeURIComponent(playerName)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "matches" },
        () => {
          void fetchPlayerStats();
        }
      )
      .subscribe((status, error) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Player matches realtime subscription failed:", error || status);
        }
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [playerName]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <div className="text-foreground text-xl">Loading player profile...</div>
        </div>
      </div>
    );
  }

  if (!player) {
    return (
      <div className="min-h-screen bg-background text-foreground flex flex-col items-center justify-center gap-4">
        <div className="text-foreground text-xl">Player not found</div>
        <Button onClick={() => navigate(-1)} variant="outline" className="text-foreground border-border hover:bg-muted">
          Go Back
        </Button>
      </div>
    );
  }

  const winRate = player.matches_played > 0
    ? Math.round((player.matches_won / player.matches_played) * 100)
    : 0;
  const visibleMatchHistory = historyFilter === "points" || historyFilter === "performance"
    ? player.matchHistory
    : historyFilter
      ? player.matchHistory.filter((match) => match.result === historyFilter)
      : player.matchHistory;
  const historyTitle = historyFilter === "points"
    ? "Points by Opponent"
    : historyFilter === "won"
      ? "Sets Won"
      : historyFilter === "lost"
        ? "Sets Lost"
        : historyFilter === "performance"
          ? "Match Performance"
        : "Match History";
  const historyGlowClass = "from-primary to-secondary";
  const historyBackgroundClass = "from-background via-card to-background";

  const handleStatCardKeyDown = (event: KeyboardEvent<HTMLDivElement>, filter: Exclude<HistoryFilter, null>) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setHistoryFilter(filter);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      {/* Animated Background Elements */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-40 w-80 h-80 bg-primary/10 rounded-full blur-3xl animate-pulse"></div>
        <div className="absolute -bottom-40 -left-40 w-80 h-80 bg-secondary/10 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
        <div className="absolute top-1/2 right-1/4 w-96 h-96 bg-accent/5 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '2s' }}></div>
      </div>

      {/* Header - Full Width */}
      <div className="hidden bg-primary text-primary-foreground text-center py-3 sm:block sm:py-4 shadow-2xl relative z-10">
        <h1 className="font-bold text-base sm:text-lg md:text-xl lg:text-2xl tracking-wide">
          🏸 ANIS MEMORIAL BADMINTON TOURNAMENT 2026-2027 🏸
        </h1>
      </div>

      {/* Organized By Bar - Full Width */}
      <div className="hidden bg-secondary text-secondary-foreground text-center py-2 shadow-lg relative z-10 sm:block">
        <p className="text-xs md:text-sm sm:text-sm font-medium">✨ Organized by MNR Group ✨</p>
      </div>

      {/* Main Content Area - Flex Grow */}
      <div className="flex-1 pt-2 pb-6 sm:py-6">
        <div className="w-full px-4 sm:px-6 lg:px-8 relative z-20">
          {/* Back Button */}
          <Button
            onClick={() => navigate(-1)}
            variant="ghost"
            className="text-foreground mb-6 hover:bg-muted hover:text-foreground transition-all"
          >
            <ArrowLeft className="h-5 w-5 mr-2" /> Back
          </Button>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 mb-8">
          {/* Profile Header Card with 3D Effect */}
          <div className="relative lg:col-span-1">
            <div className="absolute inset-0 bg-gradient-to-r from-primary/30 via-secondary/30 to-accent/30 rounded-2xl blur-xl opacity-50 animate-pulse"></div>
          <Card className="relative bg-card/90 text-card-foreground backdrop-blur-xl border-border shadow-2xl">
            <CardContent className="p-8">
              <div className="flex flex-col items-center">
                {/* Avatar with 3D Perspective */}
                <div className="relative mb-6">
                  <div className="absolute inset-0 bg-gradient-to-br from-primary to-secondary rounded-full blur-lg opacity-40 animate-pulse"></div>
                  <div className="relative w-40 h-40 lg:w-56 lg:h-56 xl:w-64 xl:h-64 rounded-full bg-gradient-to-br from-primary to-secondary flex items-center justify-center border-4 border-border shadow-2xl overflow-hidden transform hover:scale-110 transition-transform duration-300">
                    {player.photo ? (
                      <img src={player.photo} alt={player.name} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-primary-foreground text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-bold">{player.name.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                </div>

                {/* Name with Gradient */}
                <h1 className="text-2xl sm:text-4xl md:text-5xl font-black bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent mb-3">
                  {player.name}
                </h1>

                {/* Department & Unit Info */}
                {(player.department || player.unit) && (
                  <div className="flex flex-wrap justify-center gap-4 text-muted-foreground text-xs sm:text-sm">
                    {player.department && (
                      <div className="flex items-center gap-2 bg-muted/60 px-4 py-2 rounded-full border border-border hover:border-primary/50 transition-all">
                        <Building2 className="h-5 w-5 text-primary" />
                        <span>{player.department}</span>
                      </div>
                    )}
                    {player.unit && (
                      <div className="flex items-center gap-2 bg-muted/60 px-4 py-2 rounded-full border border-border hover:border-secondary/50 transition-all">
                        <MapPin className="h-5 w-5 text-secondary" />
                        <span>{player.unit}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Stats Grid with 3D Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:col-span-2 mb-0">
          {/* Total Score Card */}
          <div
            className="group relative cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            role="button"
            tabIndex={0}
            aria-label="Show points earned against each opponent"
            aria-pressed={historyFilter === "points"}
            onClick={() => setHistoryFilter("points")}
            onKeyDown={(event) => handleStatCardKeyDown(event, "points")}
          >
            <div className="absolute inset-0 bg-primary/30 rounded-xl blur-lg opacity-60 group-hover:opacity-100 transition-opacity"></div>
            <Card className="relative bg-primary text-primary-foreground border-0 shadow-xl transform group-hover:scale-105 transition-transform duration-300">
              <CardContent className="p-6 text-center">
                <div className="flex justify-center mb-4">
                  <Target className="h-12 w-12 text-primary-foreground animate-bounce" />
                </div>
                <div className="text-4xl sm:text-5xl font-black text-primary-foreground mb-2">{player.total_score}</div>
                <div className="text-primary-foreground/80 text-xs sm:text-sm font-semibold">Total Points</div>
              </CardContent>
            </Card>
          </div>

          {/* Matches Won Card */}
          <div
            className="group relative cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-secondary"
            role="button"
            tabIndex={0}
            aria-label="Show matches won"
            aria-pressed={historyFilter === "won"}
            onClick={() => setHistoryFilter("won")}
            onKeyDown={(event) => handleStatCardKeyDown(event, "won")}
          >
            <div className="absolute inset-0 bg-secondary/30 rounded-xl blur-lg opacity-60 group-hover:opacity-100 transition-opacity"></div>
            <Card className="relative bg-secondary text-secondary-foreground border-0 shadow-xl transform group-hover:scale-105 transition-transform duration-300">
              <CardContent className="p-6 text-center">
                <div className="flex justify-center mb-4">
                  <Trophy className="h-12 w-12 text-secondary-foreground animate-bounce" style={{ animationDelay: '0.1s' }} />
                </div>
                <div className="text-4xl sm:text-5xl font-black text-secondary-foreground mb-2">{player.matches_won}</div>
                <div className="text-secondary-foreground/80 text-xs sm:text-sm font-semibold">Total Sets Won</div>
              </CardContent>
            </Card>
          </div>

          {/* Matches Lost Card */}
          <div
            className="group relative cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-destructive"
            role="button"
            tabIndex={0}
            aria-label="Show matches lost"
            aria-pressed={historyFilter === "lost"}
            onClick={() => setHistoryFilter("lost")}
            onKeyDown={(event) => handleStatCardKeyDown(event, "lost")}
          >
            <div className="absolute inset-0 bg-destructive/30 rounded-xl blur-lg opacity-60 group-hover:opacity-100 transition-opacity"></div>
            <Card className="relative bg-destructive text-destructive-foreground border-0 shadow-xl transform group-hover:scale-105 transition-transform duration-300">
              <CardContent className="p-6 text-center">
                <div className="flex justify-center mb-4">
                  <TrendingUp className="h-12 w-12 text-destructive-foreground animate-bounce" style={{ animationDelay: '0.2s' }} />
                </div>
                <div className="text-4xl sm:text-5xl font-black text-destructive-foreground mb-2">{player.matches_lost}</div>
                <div className="text-destructive-foreground/80 text-xs sm:text-sm font-semibold">Total Sets Lost</div>
              </CardContent>
            </Card>
          </div>

          {/* Win Rate Card */}
          <div
            className="group relative cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            role="button"
            tabIndex={0}
            aria-label="Show performance for each match"
            aria-pressed={historyFilter === "performance"}
            onClick={() => setHistoryFilter("performance")}
            onKeyDown={(event) => handleStatCardKeyDown(event, "performance")}
          >
            <div className="absolute inset-0 bg-accent/30 rounded-xl blur-lg opacity-60 group-hover:opacity-100 transition-opacity"></div>
            <Card className="relative bg-accent text-accent-foreground border-0 shadow-xl transform group-hover:scale-105 transition-transform duration-300">
              <CardContent className="p-6 text-center">
                <div className="flex justify-center mb-4">
                  <Award className="h-12 w-12 text-accent-foreground animate-bounce" style={{ animationDelay: '0.3s' }} />
                </div>
                <div className="text-4xl sm:text-5xl font-black text-accent-foreground mb-2">{winRate}%</div>
                <div className="text-accent-foreground/80 text-xs sm:text-sm font-semibold">Win Rate</div>
              </CardContent>
            </Card>
          </div>
        </div>
        </div>

        {/* Match History Card */}
        <div className="relative">
          <div className={`absolute inset-0 bg-gradient-to-r ${historyGlowClass} rounded-2xl blur-lg opacity-30`}></div>
          <Card className={`relative bg-gradient-to-br ${historyBackgroundClass} text-foreground backdrop-blur-xl border-border shadow-2xl`}>
            <CardContent className="p-6">
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-2xl font-bold text-transparent bg-gradient-to-r from-primary to-secondary bg-clip-text flex items-center gap-3">
                  <Calendar className="h-6 w-6 text-primary" />
                  {historyTitle}
                </h2>
                {historyFilter && (
                  <Button
                    variant="outline"
                    onClick={() => setHistoryFilter(null)}
                    className="border-border text-foreground hover:bg-muted hover:text-foreground"
                  >
                    Show all matches
                  </Button>
                )}
              </div>

              <div className="space-y-3">
                {visibleMatchHistory.map((match, index) => (
                  <div
                    key={index}
                    className="p-4 rounded-lg border border-border bg-card/70 backdrop-blur-sm transition-all hover:scale-102 hover:border-primary/50 transform"
                  >
                    <div className="flex justify-between items-center">
                      <div className="flex-1">
                        <div className="text-foreground font-bold text-lg flex items-center gap-2">
                          <Zap className="h-5 w-5" />
                          vs {match.opponent_team}
                        </div>
                        <div className="text-muted-foreground text-xs mt-1">
                          📅 {match.date} • ⏰ {match.match_time} • {match.score} points
                        </div>
                      </div>
                      <div className="text-right">
                        {historyFilter === "performance" && (
                          <div className="text-secondary text-sm font-semibold">
                            {Math.round((match.score / 16) * 100)}% performance
                          </div>
                        )}
                        <div className="text-foreground font-bold text-2xl">
                          {match.score}
                        </div>
                        <div className={`text-xs font-bold mt-1 ${match.result === 'won' ? 'text-green-300' :
                          match.result === 'lost' ? 'text-red-300' : 'text-muted-foreground'
                          }`}>
                          {match.result === 'won' ? '🏆 WON' : match.result === 'lost' ? '❌ LOST' : '⏳ PENDING'}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}

                {visibleMatchHistory.length === 0 && (
                  <div className="text-muted-foreground text-center py-8 text-lg">
                    {historyFilter ? "No matching sets found" : "No match history available"}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
          </div>
        </div>
      </div>
      
    </div>
    
  );
}
