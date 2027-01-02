import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft } from "lucide-react";
import { getBestOfThreePointsByTeam } from "@/lib/utils";

interface TeamPlayer {
  name: string;
  photo?: string | null;
}

interface TeamDetailData {
  teamName: string;
  wins: number;
  losses: number;
  scoreTotal: number;
  winRate: string;
  winPoints: number;
  loseScore: number;
  averageWinScore: number;
  players: TeamPlayer[];
  leaderPlayer?: TeamPlayer;
}

const TeamDetail = () => {
  const { groupName, teamName } = useParams();
  const navigate = useNavigate();
  const [matches, setMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [teamData, setTeamData] = useState<TeamDetailData | null>(null);
  const [expandedStats, setExpandedStats] = useState<string | null>(null);

  // Decode URL params
  const decodedTeamName = teamName ? decodeURIComponent(teamName) : "";
  const decodedGroupName = groupName ? decodeURIComponent(groupName) : "";

  // Calculate team stats
  const calculateTeamStats = (allMatches: any[]) => {
    // Normalize team name for matching (case-insensitive, trimmed)
    const normalizedTeamName = decodedTeamName.toLowerCase().trim();
    
    const teamMatches = allMatches.filter((m) => {
      const team1Normalized = (m.team1_name || "").toLowerCase().trim();
      const team2Normalized = (m.team2_name || "").toLowerCase().trim();
      return team1Normalized === normalizedTeamName || team2Normalized === normalizedTeamName;
    });

    let wins = 0;
    let losses = 0;
    let scoreTotal = 0;
    let winScores: number[] = [];
    let loseScores: number[] = [];
    const playersMap = new Map<string, TeamPlayer>();
    let leaderPlayer: TeamPlayer | undefined;

    teamMatches.forEach((match) => {
      const team1Normalized = (match.team1_name || "").toLowerCase().trim();
      const isTeam1 = team1Normalized === normalizedTeamName;
      const teamScore = isTeam1 ? match.team1_score : match.team2_score;

      scoreTotal += teamScore || 0;

      if (match.status === "completed") {
        const winnerNormalized = (match.winner || "").toLowerCase().trim();
        if (winnerNormalized === normalizedTeamName) {
          wins++;
          winScores.push(teamScore || 0);
        } else {
          losses++;
          loseScores.push(teamScore || 0);
        }
      }

      // Extract players using individual field names (like GroupStandings does)
      if (isTeam1) {
        if (match.team1_player1_name) {
          playersMap.set(match.team1_player1_name, {
            name: match.team1_player1_name,
            photo: match.team1_player1_photo || null,
          });
          if (!leaderPlayer) {
            leaderPlayer = {
              name: match.team1_player1_name,
              photo: match.team1_player1_photo || null,
            };
          }
        }
        if (match.team1_player2_name) {
          playersMap.set(match.team1_player2_name, {
            name: match.team1_player2_name,
            photo: match.team1_player2_photo || null,
          });
          if (!leaderPlayer) {
            leaderPlayer = {
              name: match.team1_player2_name,
              photo: match.team1_player2_photo || null,
            };
          }
        }
      } else {
        if (match.team2_player1_name) {
          playersMap.set(match.team2_player1_name, {
            name: match.team2_player1_name,
            photo: match.team2_player1_photo || null,
          });
          if (!leaderPlayer) {
            leaderPlayer = {
              name: match.team2_player1_name,
              photo: match.team2_player1_photo || null,
            };
          }
        }
        if (match.team2_player2_name) {
          playersMap.set(match.team2_player2_name, {
            name: match.team2_player2_name,
            photo: match.team2_player2_photo || null,
          });
          if (!leaderPlayer) {
            leaderPlayer = {
              name: match.team2_player2_name,
              photo: match.team2_player2_photo || null,
            };
          }
        }
      }
    });

    const total = wins + losses;
    const winRate = total > 0 ? ((wins / total) * 100).toFixed(1) + "%" : "0%";
    const averageWinScore = winScores.length > 0
      ? Math.round(winScores.reduce((a, b) => a + b, 0) / winScores.length * 10) / 10
      : 0;

    return {
      teamName: decodedTeamName,
      wins,
      losses,
      scoreTotal,
      winRate,
      winPoints: getBestOfThreePointsByTeam(teamMatches).get(normalizedTeamName) || 0,
      loseScore: loseScores.length > 0
        ? Math.round(loseScores.reduce((a, b) => a + b, 0) / loseScores.length * 10) / 10
        : 0,
      averageWinScore,
      players: Array.from(playersMap.values()),
      leaderPlayer,
    };
  };

  useEffect(() => {
    let active = true;
    const fetchData = async () => {
      try {
        const { data, error } = await supabase
          .from("matches")
          .select("*")
          .eq("group_name", decodedGroupName)
          .order("date", { ascending: false });

        if (error) throw error;

        console.log('Fetched matches:', data);
        if (!active) return;
        setMatches(data || []);
        const stats = calculateTeamStats(data || []);
        console.log('Calculated stats:', stats);
        setTeamData(stats);
      } catch (err) {
        if (active) console.error("Error fetching team data:", err);
      } finally {
        if (active) setLoading(false);
      }
    };

    if (!decodedGroupName) return;

    void fetchData();
    const channel = supabase
      .channel(`team-matches:${encodeURIComponent(decodedGroupName)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "matches" },
        () => {
          void fetchData();
        }
      )
      .subscribe((status, error) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Team matches realtime subscription failed:", error || status);
        }
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [decodedGroupName]);

  const teamMatches = useMemo(
    () => {
      const normalizedTeamName = decodedTeamName.toLowerCase().trim();
      return matches.filter((m) => {
        const team1Normalized = (m.team1_name || "").toLowerCase().trim();
        const team2Normalized = (m.team2_name || "").toLowerCase().trim();
        return team1Normalized === normalizedTeamName || team2Normalized === normalizedTeamName;
      });
    },
    [matches, decodedTeamName]
  );

  const winMatches = useMemo(
    () => {
      const normalizedTeamName = decodedTeamName.toLowerCase().trim();
      return teamMatches.filter((m) => {
        const winnerNormalized = (m.winner || "").toLowerCase().trim();
        return winnerNormalized === normalizedTeamName && m.status === "completed";
      });
    },
    [teamMatches, decodedTeamName]
  );

  const lossMatches = useMemo(
    () => {
      const normalizedTeamName = decodedTeamName.toLowerCase().trim();
      return teamMatches.filter((m) => {
        const winnerNormalized = (m.winner || "").toLowerCase().trim();
        return (
          winnerNormalized !== normalizedTeamName &&
          m.status === "completed"
        );
      });
    },
    [teamMatches, decodedTeamName]
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background text-foreground">
        <div className="text-foreground text-xl">Loading...</div>
      </div>
    );
  }

  if (!teamData) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background text-foreground">
        <div className="text-foreground text-xl">Team not found</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background pt-2 pb-4 text-foreground animate-fade-in sm:pt-6 sm:pb-6">
      {/* Header with Back Button */}
      <div className="mb-8 flex items-center gap-2 sm:gap-3 animate-slide-down">
        <Button
          variant="ghost"
          onClick={() => navigate(`/group/${encodeURIComponent(decodedGroupName)}`)}
          aria-label="Back to Group"
          title="Back to Group"
          className="h-9 w-9 shrink-0 rounded-full border border-primary/50 bg-primary/15 p-0 text-primary shadow-sm transition-colors hover:bg-primary hover:text-primary-foreground hover:shadow-md sm:h-10 sm:w-auto sm:rounded-md sm:px-4"
        >
          <ArrowLeft className="h-4 w-4 sm:mr-2" />
          <span className="hidden sm:inline">Back to Group</span>
        </Button>
        <h1 className="min-w-0 text-2xl sm:text-4xl font-bold text-foreground">{teamData.teamName}</h1>
      </div>

      {/* Team Players Section - FIRST */}
      <Card className="bg-card border-border text-card-foreground mb-8 p-6 animate-slide-up">
        <h2 className="text-lg sm:text-2xl font-bold text-foreground mb-6 flex items-center gap-2">
          <span>👥</span> Team Players ({teamData.players.length})
        </h2>
        {teamData.players.length > 0 ? (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
            {teamData.players.map((player, idx) => (
              <div
                key={player.name}
                onClick={() => navigate(`/player/${encodeURIComponent(player.name)}`)}
                className={`group cursor-pointer flex flex-col items-center p-4 rounded-lg hover:scale-110 hover:-translate-y-2 hover:shadow-lg transition-all duration-300 active:scale-95 ${
                  idx === 0
                    ? 'bg-primary/15 border-2 border-primary/50 hover:bg-primary/25 hover:border-primary hover:shadow-primary/20'
                    : 'bg-secondary/10 border border-secondary/30 hover:bg-secondary/20 hover:border-secondary/60 hover:shadow-secondary/20'
                }`}
                style={{
                  animation: `fadeInUp 0.5s ease-out ${idx * 0.1}s both`,
                }}
              >
                <Avatar className={`mb-3 shadow-lg group-hover:ring-4 transition-all ${
                  idx === 0
                    ? 'w-28 h-28 sm:w-32 sm:h-32 lg:w-44 lg:h-44 xl:w-48 xl:h-48 border-4 border-primary/60 group-hover:ring-primary'
                    : 'w-28 h-28 sm:w-32 sm:h-32 lg:w-44 lg:h-44 xl:w-48 xl:h-48 border-4 border-secondary/60 group-hover:ring-secondary'
                }`}>
                  <AvatarImage src={player.photo || ""} alt={player.name} />
                  <AvatarFallback className={`font-bold text-3xl sm:text-4xl lg:text-6xl ${idx === 0 ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'}`}>
                    {player.name.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                {idx === 0 && <p className="text-primary text-xs font-bold mb-1">👑 Leader</p>}
                <p className="font-bold text-foreground text-center text-sm line-clamp-2 group-hover:text-primary transition-colors">
                  {player.name}
                </p>
                <p className="text-muted-foreground text-xs mt-1">Click to view</p>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground text-center py-8">No players found for this team.</p>
        )}
      </Card>

     

      {/* Detailed Stats - All Clickable */}
      <Card className="bg-card border-border text-card-foreground mb-8 p-3 sm:p-6 animate-slide-up">
        <h2 className="text-lg sm:text-xl font-bold text-foreground mb-4">📊 Score Overview</h2>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {/* Total Wins - Clickable */}
          <div 
            onClick={() => setExpandedStats(expandedStats === 'totalwins' ? null : 'totalwins')}
            className="p-3 sm:p-4 bg-primary/10 rounded-lg border border-primary/30 hover:bg-primary/20 cursor-pointer transition-all hover:shadow-lg hover:shadow-primary/20">
            <div className="text-muted-foreground text-xs sm:text-sm font-semibold">🎯 Total Wins Points</div>
            <div className="text-xl sm:text-2xl font-bold text-primary">{teamData.winPoints}</div>
            {expandedStats === 'totalwins' && (
              <div className="mt-3 pt-3 border-t border-primary/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Set Wins</span>
                  <span className="text-green-300 font-bold">{teamData.wins}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Set Losses</span>
                  <span className="text-red-300 font-bold">{teamData.losses}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Sets</span>
                  <span className="text-secondary font-bold">{teamData.wins + teamData.losses}</span>
                </div>
              </div>
            )}
          </div>

          {/* Current Set */}
          {teamData.wins + teamData.losses > 0 && (
            <div 
              className="p-3 sm:p-4 bg-secondary/10 rounded-lg border border-secondary/30 hover:bg-secondary/20 transition-all">
              <div className="text-muted-foreground text-xs sm:text-sm font-semibold">📋 Total Matches</div>
              <div className="text-xl sm:text-2xl font-bold text-secondary">{Math.ceil((teamData.wins + teamData.losses) / 3)}</div>
              <div className="mt-3 pt-3 border-t border-secondary/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Sets</span>
                  <span className="text-primary font-bold">{teamData.wins + teamData.losses}</span>
                </div>
              </div>
            </div>
          )}

          {/* Avg Win Score - Clickable */}
          <div 
            onClick={() => setExpandedStats(expandedStats === 'avgwin' ? null : 'avgwin')}
            className="p-3 sm:p-4 bg-accent/10 rounded-lg border border-accent/30 hover:bg-accent/20 cursor-pointer transition-all hover:shadow-lg hover:shadow-accent/20">
            <div className="text-muted-foreground text-xs sm:text-sm font-semibold">📊 Avg Win Score</div>
            <div className="text-xl sm:text-2xl font-bold text-accent">{teamData.averageWinScore}</div>
            {expandedStats === 'avgwin' && (
              <div className="mt-3 pt-3 border-t border-accent/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Wins Sets</span>
                  <span className="text-green-300 font-bold">{teamData.wins}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Score</span>
                  <span className="text-primary font-bold">{teamData.scoreTotal}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Win Rate</span>
                  <span className="text-secondary font-bold">{teamData.winRate}</span>
                </div>
              </div>
            )}
          </div>

          {/* Avg Loss Score - Clickable */}
          <div 
            onClick={() => setExpandedStats(expandedStats === 'avgloss' ? null : 'avgloss')}
            className="p-3 sm:p-4 bg-secondary/10 rounded-lg border border-secondary/30 hover:bg-secondary/20 cursor-pointer transition-all hover:shadow-lg hover:shadow-secondary/20">
            <div className="text-muted-foreground text-xs sm:text-sm font-semibold">📉 Avg Loss Score</div>
            <div className="text-xl sm:text-2xl font-bold text-secondary">{teamData.loseScore}</div>
            {expandedStats === 'avgloss' && (
              <div className="mt-3 pt-3 border-t border-secondary/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Losses Sets</span>
                  <span className="text-red-300 font-bold">{teamData.losses}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Win Rate</span>
                  <span className="text-accent font-bold">{teamData.winRate}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Sets</span>
                  <span className="text-primary font-bold">{teamData.wins + teamData.losses}</span>
                </div>
              </div>
            )}
          </div>

          {/* Total Matches - Clickable */}
          <div 
            onClick={() => setExpandedStats(expandedStats === 'matches' ? null : 'matches')}
            className="p-3 sm:p-4 bg-primary/10 rounded-lg border border-primary/30 hover:bg-primary/20 cursor-pointer transition-all hover:shadow-lg hover:shadow-primary/20">
            <div className="text-muted-foreground text-xs sm:text-sm font-semibold">🎯 Total Sets</div>
            <div className="text-xl sm:text-2xl font-bold text-primary">{teamData.wins + teamData.losses}</div>
            {expandedStats === 'matches' && (
              <div className="mt-3 pt-3 border-t border-primary/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Wins Sets</span>
                  <span className="text-green-300 font-bold">{teamData.wins}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Losses Sets</span>
                  <span className="text-red-300 font-bold">{teamData.losses}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Win Rate</span>
                  <span className="text-secondary font-bold">{teamData.winRate}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>

 {/* Team Overview Stats */}
      <Card className="bg-card border-border mb-8 p-3 sm:p-6 animate-slide-up">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {/* Wins - Clickable */}
          <div 
            onClick={() => setExpandedStats(expandedStats === 'wins' ? null : 'wins')}
            className="p-3 sm:p-4 bg-primary/10 rounded-lg border border-primary/30 hover:bg-primary/20 cursor-pointer transition-all hover:shadow-lg hover:shadow-primary/20">
            <div className="text-muted-foreground text-xs sm:text-sm font-semibold">🏆Total Wins Sets</div>
            <div className="text-2xl sm:text-3xl font-bold text-primary">{teamData.wins}</div>
            {expandedStats === 'wins' && (
              <div className="mt-3 pt-3 border-t border-primary/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Wins Sets</span>
                  <span className="text-green-300 font-bold">{teamData.wins}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Losses Sets</span>
                  <span className="text-red-300 font-bold">{teamData.losses}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Win Rate</span>
                  <span className="text-accent font-bold">{teamData.winRate}</span>
                </div>
              </div>
            )}
          </div>

          {/* Losses - Clickable */}
          <div 
            onClick={() => setExpandedStats(expandedStats === 'losses' ? null : 'losses')}
            className="p-3 sm:p-4 bg-destructive/10 rounded-lg border border-destructive/30 hover:bg-destructive/20 cursor-pointer transition-all hover:shadow-lg hover:shadow-destructive/20">
            <div className="text-muted-foreground text-xs sm:text-sm font-semibold">❌ Total Loss Sets</div>
            <div className="text-2xl sm:text-3xl font-bold text-destructive">{teamData.losses}</div>
            {expandedStats === 'losses' && (
              <div className="mt-3 pt-3 border-t border-destructive/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Losses Sets</span>
                  <span className="text-red-300 font-bold">{teamData.losses}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Wins</span>
                  <span className="text-green-300 font-bold">{teamData.wins}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avg Loss Score</span>
                  <span className="text-secondary font-bold">{teamData.loseScore}</span>
                </div>
              </div>
            )}
          </div>

          {/* Win Rate - Clickable */}
          <div 
            onClick={() => setExpandedStats(expandedStats === 'winrate' ? null : 'winrate')}
            className="p-3 sm:p-4 bg-secondary/10 rounded-lg border border-secondary/30 hover:bg-secondary/20 cursor-pointer transition-all hover:shadow-lg hover:shadow-secondary/20">
            <div className="text-muted-foreground text-xs sm:text-sm font-semibold">📊 WIN RATE</div>
            <div className="text-2xl sm:text-3xl font-bold text-secondary">{teamData.winRate}</div>
            {expandedStats === 'winrate' && (
              <div className="mt-3 pt-3 border-t border-secondary/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Wins Sets</span>
                  <span className="text-green-300 font-bold">{teamData.wins}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Losses Sets</span>
                  <span className="text-red-300 font-bold">{teamData.losses}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Sets</span>
                  <span className="text-primary font-bold">{teamData.wins + teamData.losses}</span>
                </div>
              </div>
            )}
          </div>

          {/* Total Score */}
          <div 
            onClick={() => setExpandedStats(expandedStats === 'score' ? null : 'score')}
            className="p-3 sm:p-4 bg-accent/10 rounded-lg border border-accent/30 hover:bg-accent/20 cursor-pointer transition-all hover:shadow-lg hover:shadow-accent/20">
            <div className="text-muted-foreground text-xs sm:text-sm font-semibold">💰 TOTAL SCORE</div>
            <div className="text-2xl sm:text-3xl font-bold text-accent">{teamData.scoreTotal}</div>
            {expandedStats === 'score' && (
              <div className="mt-3 pt-3 border-t border-accent/40 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avg Win Score</span>
                  <span className="text-primary font-bold">{teamData.averageWinScore}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avg Loss Score</span>
                  <span className="text-secondary font-bold">{teamData.loseScore}</span>
                </div>
              </div>
            )}
          </div>
        </div>
      </Card>

      {/* Tabs for Details */}
      <Card className="bg-card border-border p-6 animate-slide-up">
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid h-auto w-full grid-cols-2 gap-1 bg-muted/50 mb-6 sm:grid-cols-4">
            <TabsTrigger value="overview" className="px-1 text-xs text-foreground sm:px-3 sm:text-sm">
              Overview
            </TabsTrigger>
            <TabsTrigger value="wins" className="px-1 text-xs text-foreground sm:px-3 sm:text-sm">
              Set Wins ({winMatches.length})
            </TabsTrigger>
            <TabsTrigger value="losses" className="px-1 text-xs text-foreground sm:px-3 sm:text-sm">
              Set Losses ({lossMatches.length})
            </TabsTrigger>
            <TabsTrigger value="players" className="px-1 text-xs text-foreground sm:px-3 sm:text-sm">
              Players ({teamData.players.length})
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview">
            <div className="space-y-4">
              <h3 className="text-base sm:text-lg font-bold text-foreground">Team Summary</h3>
              <p className="text-sm sm:text-base text-muted-foreground">
                {decodedTeamName} has played {teamData.wins + teamData.losses} sets with a win rate of{" "}
                <span className="text-primary font-bold">{teamData.winRate}</span>.
              </p>
              <p className="text-sm sm:text-base text-muted-foreground">
                The team has won <span className="text-green-400 font-bold">{teamData.wins}</span> sets and lost{" "}
                <span className="text-red-400 font-bold">{teamData.losses}</span> sets.
              </p>
              <p className="text-sm sm:text-base text-muted-foreground">
                Average winning score: <span className="text-secondary font-bold">{teamData.averageWinScore}</span>
              </p>
            </div>
          </TabsContent>

          {/* Wins Tab */}
          <TabsContent value="wins">
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-foreground mb-4">🏆 Winning Sets ({winMatches.length})</h3>
              {winMatches.length > 0 ? (
                winMatches.map((match) => (
                  <div key={match.id} className="p-4 bg-card/70 border border-primary/30 rounded-lg">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-foreground font-semibold">
                        {match.team1_name} vs {match.team2_name}
                      </span>
                      <Badge className="bg-green-500/50 text-white">WIN</Badge>
                    </div>
                    <div className="text-muted-foreground text-sm">
                      Score: <span className="text-green-300 font-bold">{match.team1_name === decodedTeamName ? match.team1_score : match.team2_score}</span> -{" "}
                      <span className="text-red-300 font-bold">{match.team1_name === decodedTeamName ? match.team2_score : match.team1_score}</span>
                    </div>
                    <div className="text-muted-foreground text-xs mt-1">{match.date && new Date(match.date).toLocaleDateString()}</div>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground">No winning matches yet.</p>
              )}
            </div>
          </TabsContent>

          {/* Losses Tab */}
          <TabsContent value="losses">
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-foreground mb-4">❌ Losing Sets ({lossMatches.length})</h3>
              {lossMatches.length > 0 ? (
                lossMatches.map((match) => (
                  <div key={match.id} className="p-4 bg-card/70 border border-destructive/30 rounded-lg">
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-foreground font-semibold">
                        {match.team1_name} vs {match.team2_name}
                      </span>
                      <Badge className="bg-red-500/50 text-white">LOSS</Badge>
                    </div>
                    <div className="text-muted-foreground text-sm">
                      Score: <span className="text-red-300 font-bold">{match.team1_name === decodedTeamName ? match.team1_score : match.team2_score}</span> -{" "}
                      <span className="text-green-300 font-bold">{match.team1_name === decodedTeamName ? match.team2_score : match.team1_score}</span>
                    </div>
                    <div className="text-muted-foreground text-xs mt-1">{match.date && new Date(match.date).toLocaleDateString()}</div>
                  </div>
                ))
              ) : (
                <p className="text-muted-foreground">No losing matches yet.</p>
              )}
            </div>
          </TabsContent>

          {/* Players Tab */}
          <TabsContent value="players">
            <div className="space-y-3">
              <h3 className="text-lg font-bold text-foreground mb-4">👥 Team Players ({teamData.players.length})</h3>
              {teamData.players.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {teamData.players.map((player) => (
                    <div
                      key={player.name}
                      onClick={() => navigate(`/player/${encodeURIComponent(player.name)}`)}
                      className="p-4 bg-secondary/10 border border-secondary/30 rounded-lg hover:bg-secondary/20 cursor-pointer transition-all"
                    >
                      <Avatar className="w-12 h-12 mb-2 border-2 border-secondary/60">
                        <AvatarImage src={player.photo || ""} alt={player.name} />
                        <AvatarFallback className="bg-secondary text-secondary-foreground font-bold">
                          {player.name.charAt(0)}
                        </AvatarFallback>
                      </Avatar>
                      <p className="text-foreground font-semibold">{player.name}</p>
                      <p className="text-muted-foreground text-xs">Click to view profile</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-muted-foreground">No players found.</p>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </Card>
    </div>
  );
};

export default TeamDetail;
