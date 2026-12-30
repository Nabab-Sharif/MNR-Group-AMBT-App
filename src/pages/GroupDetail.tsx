import { useEffect, useState, useMemo } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Search, X, FileSpreadsheet, FileText } from "lucide-react";
import GroupStandings from "@/components/GroupStandings";
import { toast } from "sonner";
import { getBestOfThreePointsByTeam } from "@/lib/utils";

interface TeamStats {
  name: string;
  totalScore: number;
  winPoints: number;
  wins: number;
  losses: number;
  winRate: string;
}

const GroupDetail = () => {
  const { groupName } = useParams();
  const navigate = useNavigate();
  const [matches, setMatches] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [leaderboardSearch, setLeaderboardSearch] = useState("");
  const [matchesSearch, setMatchesSearch] = useState("");
  const [expandedDate, setExpandedDate] = useState<string | null>(null);

  // Calculate team stats (wins, losses, win rate)
  const teamStats: Record<string, TeamStats> = {};
  
  matches.forEach((m) => {
    // Normalize team names (lowercase + trimmed)
    const team1Key = (m.team1_name || "").toLowerCase().trim();
    const team2Key = (m.team2_name || "").toLowerCase().trim();
    
    if (!teamStats[team1Key]) {
      teamStats[team1Key] = { name: m.team1_name, totalScore: 0, winPoints: 0, wins: 0, losses: 0, winRate: "0%" };
    }
    if (!teamStats[team2Key]) {
      teamStats[team2Key] = { name: m.team2_name, totalScore: 0, winPoints: 0, wins: 0, losses: 0, winRate: "0%" };
    }

    // Add scores
    teamStats[team1Key].totalScore += m.team1_score || 0;
    teamStats[team2Key].totalScore += m.team2_score || 0;

    // Track wins/losses
    if (m.status === "completed") {
      const winnerKey = (m.winner || "").toLowerCase().trim();
      if (winnerKey === team1Key) {
        teamStats[team1Key].wins += 1;
        teamStats[team2Key].losses += 1;
      } else if (winnerKey === team2Key) {
        teamStats[team2Key].wins += 1;
        teamStats[team1Key].losses += 1;
      }
    }
  });

  const pointsByTeam = getBestOfThreePointsByTeam(matches);
  Object.entries(teamStats).forEach(([teamKey, team]) => {
    team.winPoints = pointsByTeam.get(teamKey) || 0;
  });

  // Calculate win rates
  Object.values(teamStats).forEach((team) => {
    const total = team.wins + team.losses;
    const rate = total > 0 ? ((team.wins / total) * 100).toFixed(1) : "0.0";
    team.winRate = `${rate}%`;
  });

  // Sort by match points first, then by set wins and total score.
  const sortedTeams = Object.values(teamStats).sort((a, b) => {
    // Primary sort by match points (descending)
    if (b.winPoints !== a.winPoints) {
      return b.winPoints - a.winPoints;
    }
    if (b.wins !== a.wins) {
      return b.wins - a.wins;
    }
    // Secondary sort by total score (descending)
    return b.totalScore - a.totalScore;
  }); // Show all teams, not limited to 10

  const pointTableHeaders = ["Rank", "Team", "Points", "Total Score", "Total Matches", "Sets Won", "Sets Lost", "Win Rate"];
  const pointTableRows = sortedTeams.map((team, index) => [
    index + 1,
    team.name,
    team.winPoints,
    team.totalScore,
    Math.ceil((team.wins + team.losses) / 3),
    team.wins,
    team.losses,
    team.winRate,
  ]);
  const safeGroupName = (groupName || "group").replace(/[^a-z0-9-_]+/gi, "-").replace(/^-|-$/g, "");

  const handleExcelDownload = () => {
    try {
      const csvRows = [
        [`${groupName || "Group"} Point Table (All Teams)`],
        [],
        pointTableHeaders,
        ...pointTableRows,
      ];
      const csvContent = csvRows
        .map((row) =>
          row
            .map((cell) => {
              const value = String(cell ?? "");
              const safeValue = /^[\t\r ]*[=+\-@]/.test(value) ? `'${value}` : value;
              return `"${safeValue.replace(/"/g, '""')}"`;
            })
            .join(",")
        )
        .join("\r\n");
      const blob = new Blob(["\uFEFF", csvContent], { type: "text/csv;charset=utf-8" });
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `${safeGroupName}-point-table.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      toast.success("Excel-compatible point table downloaded");
    } catch (error) {
      console.error("Failed to export the point table to Excel:", error);
      toast.error("Could not download the Excel point table");
    }
  };

  const handlePdfDownload = async () => {
    try {
      const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
        import("jspdf"),
        import("jspdf-autotable"),
      ]);
      const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      autoTable(pdf, {
        startY: 96,
        head: [pointTableHeaders],
        body: pointTableRows,
        theme: "grid",
        styles: { fontSize: 10, cellPadding: 6 },
        headStyles: { fillColor: [30, 64, 175] },
        alternateRowStyles: { fillColor: [240, 244, 248] },
        margin: { top: 96, left: 36, right: 36 },
        didDrawPage: () => {
          const pageCenter = pdf.internal.pageSize.getWidth() / 2;
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(18);
          pdf.text("Anis Memorial Badminton Tournament", pageCenter, 28, { align: "center" });
          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(11);
          pdf.text("• Organized by MNR Group", pageCenter, 46, { align: "center" });
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(14);
          pdf.text(`${groupName || "Group"} - Point Table (All Teams)`, pageCenter, 70, { align: "center" });
        },
      });
      pdf.save(`${safeGroupName}-point-table.pdf`);
      toast.success("PDF point table downloaded");
    } catch (error) {
      console.error("Failed to export the point table to PDF:", error);
      toast.error("Could not download the PDF point table");
    }
  };
  
  // Filter leaderboard based on search - HOOK CALL
  const filteredLeaderboard = useMemo(() => {
    return sortedTeams.filter((team) =>
      team.name.toLowerCase().includes(leaderboardSearch.toLowerCase())
    );
  }, [sortedTeams, leaderboardSearch]);

  // Filter matches based on search AND show only completed matches - HOOK CALL
  const filteredMatches = useMemo(() => {
    return matches.filter((match) => {
      const searchLower = matchesSearch.toLowerCase();
      return (
        match.status === "completed" &&
        (match.team1_name.toLowerCase().includes(searchLower) ||
        match.team2_name.toLowerCase().includes(searchLower) ||
        (match.venue && match.venue.toLowerCase().includes(searchLower)))
      );
    });
  }, [matches, matchesSearch]);

  // Group matches by date
  const matchesByDate = useMemo(() => {
    const grouped: Record<string, any[]> = {};
    filteredMatches.forEach((match) => {
      if (!grouped[match.date]) {
        grouped[match.date] = [];
      }
      grouped[match.date].push(match);
    });
    // Sort dates in descending order
    return Object.entries(grouped).sort(([dateA], [dateB]) => dateB.localeCompare(dateA));
  }, [filteredMatches]);

  // Calculate team match sequence
  const getTeamMatchSequence = (teamName: string) => {
    const completedMatches = matches
      .filter(m => (m.team1_name === teamName || m.team2_name === teamName) && m.status === "completed")
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    
    const sequence: Record<string, string> = {};
    completedMatches.forEach((match, index) => {
      sequence[match.id] = ['1st', '2nd', '3rd'][index] || (index + 1).toString();
    });
    return sequence;
  };

  // Group/reorder matches within a single date so that matches involving the same team appear consecutively
  const groupMatchesByTeam = (dateMatches: any[]) => {
    const added = new Set<string>();
    const teamOrder: string[] = [];

    // Determine an order of teams from appearance in the day's matches
    dateMatches.forEach((m) => {
      const t1 = m.team1_name || '';
      const t2 = m.team2_name || '';
      if (t1 && !teamOrder.includes(t1)) teamOrder.push(t1);
      if (t2 && !teamOrder.includes(t2)) teamOrder.push(t2);
    });

    const result: any[] = [];
    teamOrder.forEach((team) => {
      dateMatches.forEach((m) => {
        if (added.has(m.id)) return;
        if (m.team1_name === team || m.team2_name === team) {
          result.push(m);
          added.add(m.id);
        }
      });
    });

    // Append any remaining matches not captured (defensive)
    dateMatches.forEach((m) => {
      if (!added.has(m.id)) result.push(m);
    });

    return result;
  };

  useEffect(() => {
    let active = true;
    const fetchGroupMatches = async () => {
      try {
        const { data, error } = await supabase
          .from("matches")
          .select("*")
          .eq("group_name", groupName)
          .order("date", { ascending: true });

        if (error) throw error;
        if (active) setMatches(data || []);
      } catch (err) {
        if (active) console.error("Error fetching group matches:", err);
      } finally {
        if (active) setLoading(false);
      }
    };

    if (!groupName) return;

    void fetchGroupMatches();
    const channel = supabase
      .channel(`group-matches:${encodeURIComponent(groupName)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "matches" },
        () => {
          void fetchGroupMatches();
        }
      )
      .subscribe((status, error) => {
        if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          console.error("Group matches realtime subscription failed:", error || status);
        }
      });

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [groupName]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-foreground text-2xl font-bold">Loading...</div>
      </div>
    );
  }

  // Calculate per-player aggregated stats within this group
  interface PlayerStat {
    name: string;
    photo?: string | null;
    totalPoints: number;
    matchesPlayed: number;
    wins: number;
    losses: number;
    lastPlayed?: string | null;
  }

  const playerMap: Record<string, PlayerStat> = {};

  const addOrUpdatePlayer = (name: string | null | undefined, photo: string | null | undefined, teamName: string, scoreKey: string, matchItem: any) => {
    if (!name) return;
    if (!playerMap[name]) {
      playerMap[name] = {
        name,
        photo: photo || null,
        totalPoints: 0,
        matchesPlayed: 0,
        wins: 0,
        losses: 0,
        lastPlayed: null,
      };
    }

    const p = playerMap[name];
    p.matchesPlayed += 1;

    // If match stores per-player breakdown in player_scores JSON, use it
    const ps = matchItem.player_scores || {};
    if (ps && Array.isArray(ps[scoreKey])) {
      p.totalPoints += ps[scoreKey].reduce((a: number, b: number) => a + b, 0);
    }

    if (matchItem.status === 'completed') {
      if (matchItem.winner && matchItem.winner === teamName) p.wins += 1;
      else if (matchItem.winner && matchItem.winner !== teamName) p.losses += 1;
    }

    // lastPlayed - keep most recent
    if (!p.lastPlayed || new Date(matchItem.date) > new Date(p.lastPlayed)) {
      p.lastPlayed = matchItem.date;
    }
  };

  matches.forEach((m) => {
    addOrUpdatePlayer(m.team1_player1_name, m.team1_player1_photo, m.team1_name, 'team1p1', m);
    addOrUpdatePlayer(m.team1_player2_name, m.team1_player2_photo, m.team1_name, 'team1p2', m);
    addOrUpdatePlayer(m.team2_player1_name, m.team2_player1_photo, m.team2_name, 'team2p1', m);
    addOrUpdatePlayer(m.team2_player2_name, m.team2_player2_photo, m.team2_name, 'team2p2', m);
  });

  const sortedPlayers = Object.values(playerMap).sort((a, b) => b.totalPoints - a.totalPoints);

  return (
    <div className="min-h-screen flex flex-col bg-background p-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Button
            variant="outline"
            size="icon"
            onClick={() => navigate("/")}
            className="bg-primary/10 border-primary/30 hover:bg-primary/20"
          >
            <ArrowLeft className="h-5 w-5 text-foreground" />
          </Button>
          <div>
            <h1 className="text-4xl font-extrabold text-foreground">{groupName}</h1>
            <p className="text-muted-foreground">Tournament Group Details</p>
          </div>
        </div>
        <Badge className="bg-gradient-to-r from-primary to-accent text-primary-foreground px-4 py-2 text-lg">
         Total Group Sets: {matches.length} 
        </Badge>
      </div>

      {/* Group Standings Section */}
      <GroupStandings matches={matches} groupName={groupName} />

      {/* Statistics + Scoreboard Section */}
      <div className="mb-8 grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Statistics */}
        <Card className="lg:col-span-1 p-4 sm:p-6 bg-card border-primary/20 backdrop-blur">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground mb-3 sm:mb-4">📊 Statistics</h2>
          <div className="space-y-2 sm:space-y-3">
            <div className="p-2 sm:p-3 bg-primary/10 rounded-lg border border-primary/20">
              <div className="text-muted-foreground text-xs sm:text-sm">Total Group Sets</div>
              <div className="text-2xl sm:text-4xl font-extrabold text-primary">{matches.length}</div>
            </div>
            <div className="p-2 sm:p-3 bg-primary/10 rounded-lg border border-primary/20">
              <div className="text-muted-foreground text-xs sm:text-sm">Completed</div>
              <div className="text-2xl sm:text-4xl font-extrabold text-green-400">
                {matches.filter((m) => m.status === "completed").length}
              </div>
            </div>
            <div className="p-2 sm:p-3 bg-primary/10 rounded-lg border border-primary/20">
              <div className="text-muted-foreground text-xs sm:text-sm">Live/Upcoming</div>
              <div className="text-2xl sm:text-4xl font-extrabold text-orange-400">
                {matches.filter((m) => m.status !== "completed").length}
              </div>
            </div>
          </div>
        </Card>

        {/* Scoreboard */}
        <Card className="lg:col-span-2 p-4 sm:p-6 bg-card border-primary/20 backdrop-blur">
          <div className="flex items-center justify-between mb-3 sm:mb-4 flex-wrap gap-2">
            <h2 className="text-xl sm:text-2xl font-bold text-foreground">🏆 Point Table (All Teams)</h2>
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" size="sm" onClick={handleExcelDownload} className="gap-2">
                <FileSpreadsheet className="h-4 w-4" />
                Excel (CSV)
              </Button>
              <Button variant="outline" size="sm" onClick={handlePdfDownload} className="gap-2">
                <FileText className="h-4 w-4" />
                PDF
              </Button>
              {leaderboardSearch && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setLeaderboardSearch("")}
                  className="text-muted-foreground hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </Button>
              )}
            </div>
          </div>
          
          {/* Search Input */}
          <div className="relative mb-3 sm:mb-4">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="text"
              placeholder="Search team..."
              value={leaderboardSearch}
              onChange={(e) => setLeaderboardSearch(e.target.value)}
              className="pl-10 text-sm sm:text-base bg-background border-border text-foreground placeholder:text-muted-foreground"
            />
          </div>

          <div className="space-y-3 max-h-96 overflow-y-auto">
            {filteredLeaderboard.map((team, idx) => {
              const rank = sortedTeams.findIndex(t => t.name === team.name) + 1;
              return (
              <div
                key={team.name}
                className="p-3 sm:p-4 bg-card rounded-lg border border-border hover:bg-muted transition"
              >
                <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
                  <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
                    <div className="text-lg sm:text-xl font-bold text-primary w-7 sm:w-8 text-center flex-shrink-0">
                      {rank === 1 ? "🥇" : rank === 2 ? "🥈" : rank === 3 ? "🥉" : rank}
                    </div>
                    <span className="text-foreground font-semibold text-sm sm:text-base truncate">{team.name}</span>
                  </div>
                  <span className="text-primary font-extrabold text-base sm:text-lg flex-shrink-0">{team.totalScore}</span>
                </div>
                <div className="flex flex-wrap gap-2 sm:gap-4 text-xs sm:text-sm text-muted-foreground">
                  {team.wins + team.losses > 0 && <span>📋Total Match: <span className="text-secondary font-bold">{Math.ceil((team.wins + team.losses) / 3)}</span></span>}
                  <span>🎯Total Wins Points: <span className="text-green-400 font-bold">{team.winPoints}</span></span>
                  <span>🏅 Total Win Sets: <span className="text-green-400 font-bold">{team.wins}</span></span>
                  <span>❌ Total Loss Sets: <span className="text-red-400 font-bold">{team.losses}</span></span>
                  <span>📊 {team.winRate}</span>
                </div>
              </div>
            );
            })}
            {filteredLeaderboard.length === 0 && (
              <div className="text-center py-8 text-muted-foreground text-sm sm:text-base">
                No teams found matching "{leaderboardSearch}"
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Matches List */}
      <Card className="p-4 sm:p-6 bg-card border-border backdrop-blur">
        <div className="flex items-center justify-between mb-4 sm:mb-6 flex-wrap gap-2">
          <h2 className="text-xl sm:text-2xl font-bold text-foreground">🏆 Completed Group Sets</h2>
          {matchesSearch && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMatchesSearch("")}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Search Input */}
        <div className="relative mb-3 sm:mb-4">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            type="text"
            placeholder="Search by team or venue..."
            value={matchesSearch}
            onChange={(e) => setMatchesSearch(e.target.value)}
            className="pl-10 text-sm sm:text-base bg-background border-border text-foreground placeholder:text-muted-foreground"
          />
        </div>

        {/* Date wise grouped matches */}
        <div className="space-y-4">
          {matchesByDate.length > 0 ? (
            matchesByDate.map(([date, dateMatches]) => {
              const team1Sequence = getTeamMatchSequence(dateMatches[0]?.team1_name);
              const team2Sequence = getTeamMatchSequence(dateMatches[0]?.team2_name);
              
              return (
                <div key={date}>
                  {/* Date Card Header */}
                  <button
                    onClick={() => setExpandedDate(expandedDate === date ? null : date)}
                    className="w-full p-4 bg-primary/10 border border-primary/30 rounded-lg hover:bg-primary/15 transition mb-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-2xl">📅</span>
                        <div className="text-left">
                          <div className="text-foreground font-bold text-lg">{date}</div>
                          <div className="text-muted-foreground text-sm">{dateMatches.length} set{dateMatches.length > 1 ? 'es' : ''}</div>
                        </div>
                      </div>
                      <span className="text-foreground text-2xl">
                        {expandedDate === date ? '▼' : '▶'}
                      </span>
                    </div>
                  </button>

                  {/* Expanded match details */}
                  {expandedDate === date && (
                    <div className="ml-4 pl-4 border-l-2 border-primary/50 space-y-3">
                      {/* Group matches by team so same-team matches appear consecutively */}
                      {groupMatchesByTeam(dateMatches).map((match) => {
                                    const team1Seq = getTeamMatchSequence(match.team1_name)[match.id] || '-';
                                    const team2Seq = getTeamMatchSequence(match.team2_name)[match.id] || '-';
                                    
                                    return (
                                      <div
                                        key={match.id}
                                        className="p-3 sm:p-4 bg-background rounded-lg border border-border hover:bg-muted transition"
                                      >
                                        {/* Team Names Header - Team1 VS Team2 */}
                                        <div className="flex items-center justify-between mb-4 pb-3 border-b border-border">
                                          <div className="text-foreground font-bold text-base sm:text-lg">{match.team1_name}</div>
                                          <div className="text-muted-foreground font-bold text-sm">VS</div>
                                          <div className="text-foreground font-bold text-base sm:text-lg">{match.team2_name}</div>
                                        </div>

                                        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                                          <Badge
                                            variant={
                                              match.status === "live"
                                                ? "destructive"
                                                : match.status === "completed"
                                                ? "default"
                                                : "secondary"
                                            }
                                          >
                                            {match.status.toUpperCase()}
                                          </Badge>
                                          <div className="text-muted-foreground text-sm">
                                            {match.match_time || "TBD"} • {match.venue || "TBD"}
                                          </div>
                                        </div>

                                        {/* Match Score */}
                                        <div className="grid grid-cols-3 gap-2 sm:gap-4 items-center mb-3">
                                          <div className="text-right p-3 rounded-lg bg-primary/10 border-2 border-primary/50 animate-pulse">
                                            <div className="text-foreground font-bold mb-2 text-sm sm:text-base">{match.team1_name}</div>
                                            <div className="text-primary text-2xl sm:text-3xl font-extrabold">{match.team1_score || 0}</div>
                                          </div>
                                          <div className="text-center">
                                            <div className="text-muted-foreground font-bold text-lg">VS</div>
                                          </div>
                                          <div className="text-left p-3 rounded-lg bg-secondary/10 border-2 border-secondary/50 animate-pulse">
                                            <div className="text-foreground font-bold mb-2 text-sm sm:text-base">{match.team2_name}</div>
                                            <div className="text-secondary text-2xl sm:text-3xl font-extrabold">{match.team2_score || 0}</div>
                                          </div>
                                        </div>

                                        {/* Winner */}
                                        {match.winner && (
                                          <div className="text-center text-primary font-bold text-sm">
                                            🏆 Winner: {match.winner}
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="text-center py-12 text-muted-foreground">
              No matches found
            </div>
          )}
        </div>
      </Card>

      {/* Back Button */}
      <div className="mt-8 mb-8 text-center">
        <Button
          onClick={() => navigate("/")}
          className="bg-primary hover:bg-primary/90 text-primary-foreground px-8 py-3 rounded-lg font-bold text-lg"
        >
          ← Back
        </Button>
      </div>
    </div>
  );
};

export default GroupDetail;
