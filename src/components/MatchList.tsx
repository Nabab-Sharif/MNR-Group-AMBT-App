import { useState, useMemo } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { Edit, Trash2, Play, Download, Share2, Search, X } from "lucide-react";
import { toast } from "sonner";
import { EditMatchDialog } from "./EditMatchDialog";
import { formatTimeToTwelveHour, getLocalDateKey } from "@/lib/utils";

interface MatchListProps {
  matches: any[];
  sequenceMatches?: any[];
  onUpdate: () => void;
  onGoLive?: (match: any) => void;
}

const MatchPlayerPortrait = ({ name, photo, role }: { name: string; photo: string | null; role: string }) => (
  <div className="flex min-h-28 min-w-0 flex-col items-center justify-start gap-2 rounded-xl border border-white/15 bg-black/10 p-2 text-center">
    <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border-2 border-white/70 bg-white/20 shadow-md sm:h-12 sm:w-12">
      {photo ? (
        <img src={photo} alt={name} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-lg font-bold text-white">
          {name?.charAt(0)?.toUpperCase() || "?"}
        </div>
      )}
    </div>
    <div className="w-full min-w-0">
      <p title={name || "Player"} className="break-words text-xs font-semibold leading-tight sm:text-sm">{name || "Player"}</p>
      <p className="mt-0.5 text-[10px] text-white/75 sm:text-xs">{role}</p>
    </div>
  </div>
);

export const MatchList = ({ matches, sequenceMatches, onUpdate, onGoLive }: MatchListProps) => {
  const allMatchesForSequence = sequenceMatches || matches;
  const [editingMatch, setEditingMatch] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterDate, setFilterDate] = useState("");

  // Get color groups for matches created at the same time
  const getGroupColor = (match: any) => {
    const colors = [
      { bg: "#1E40AF", border: "#1E3A8A" },     // Dark Blue
      { bg: "#6D28D9", border: "#5B21B6" },     // Dark Purple
      { bg: "#BE185D", border: "#9D174D" },     // Dark Pink
      { bg: "#15803D", border: "#166534" },     // Dark Green
      { bg: "#92400E", border: "#78350F" },     // Dark Yellow/Amber
      { bg: "#164E63", border: "#0F2F3F" },     // Dark Cyan
    ];
    
    // Group matches by created_at time (same second = created together)
    const createdTime = match.created_at?.substring(0, 19);
    let positionInGroup = 0;
    
    // Count how many matches with the same created_at come before this one
    for (let i = 0; i < matches.length; i++) {
      const m = matches[i];
      if (m.created_at?.substring(0, 19) === createdTime) {
        if (m.id === match.id) break;
        positionInGroup++;
      }
    }
    
    return colors[positionInGroup % colors.length];
  };

  const getCreationBatchPosition = (match: any) => {
    const relatedMatches = allMatchesForSequence
      .filter((candidate) =>
        candidate.date === match.date &&
        candidate.group_name === match.group_name &&
        candidate.team1_name === match.team1_name &&
        candidate.team2_name === match.team2_name
      )
      .sort((a, b) => (a.match_number || 0) - (b.match_number || 0));
    const batches: any[][] = [];

    relatedMatches.forEach((candidate) => {
      const currentBatch = batches[batches.length - 1];
      const previousMatchNumber = Number(currentBatch?.[currentBatch.length - 1]?.match_number);
      if (currentBatch && Number(candidate.match_number) === previousMatchNumber + 1) {
        currentBatch.push(candidate);
      } else {
        batches.push([candidate]);
      }
    });

    const batch = batches.find((items) => items.some((candidate) => candidate.id === match.id));
    if (!batch) return { count: 0, position: 0, firstMatchNumber: 0 };

    return {
      count: batch.length,
      position: batch.findIndex((candidate) => candidate.id === match.id) + 1,
      firstMatchNumber: Number(batch[0].match_number),
    };
  };

  // Filter matches based on search and date
  const filteredMatches = useMemo(() => {
    const filtered = matches.filter((match) => {
      const searchLower = searchTerm.toLowerCase();
      
      // Search by leader name (both teams)
      const leaderMatch = 
        match.team1_leader?.toLowerCase().includes(searchLower) ||
        match.team2_leader?.toLowerCase().includes(searchLower);
      
      // Search by team name
      const teamMatch =
        match.team1_name?.toLowerCase().includes(searchLower) ||
        match.team2_name?.toLowerCase().includes(searchLower);
      
      // Search by group name
      const groupMatch = match.group_name?.toLowerCase().includes(searchLower);
      
      // Search by venue
      const venueMatch = match.venue?.toLowerCase().includes(searchLower);

      const searchMatch = !searchTerm || leaderMatch || teamMatch || groupMatch || venueMatch;
      const dateMatch = !filterDate || match.date === filterDate;

      return searchMatch && dateMatch;
    });

    const sequenceSlots = new Map<string, number[]>();
    filtered.forEach((match, index) => {
      const batch = getCreationBatchPosition(match);
      if (batch.count < 2) return;

      const batchKey = JSON.stringify([
        match.date,
        match.group_name,
        match.team1_name,
        match.team2_name,
        batch.firstMatchNumber,
      ]);
      const slots = sequenceSlots.get(batchKey) || [];
      slots.push(index);
      sequenceSlots.set(batchKey, slots);
    });

    sequenceSlots.forEach((slots) => {
      const orderedMatches = slots
        .map((index) => filtered[index])
        .sort((a, b) => Number(a.match_number) - Number(b.match_number));
      slots.forEach((index, position) => {
        filtered[index] = orderedMatches[position];
      });
    });

    return filtered;
  }, [matches, searchTerm, filterDate, allMatchesForSequence]);

  const updateMatchStatus = async (matchId: string, status: string) => {
    try {
      const today = getLocalDateKey();
      const tomorrowDate = new Date();
      tomorrowDate.setDate(tomorrowDate.getDate() + 1);
      const tomorrow = getLocalDateKey(tomorrowDate);

      let updateData: any = { status: status === 'today' || status === 'tomorrow' ? 'upcoming' : status };
      
      // Update date based on status selection
      if (status === 'today') {
        updateData.date = today;
      } else if (status === 'tomorrow') {
        updateData.date = tomorrow;
      }

      const { error } = await supabase
        .from('matches')
        .update(updateData)
        .eq('id', matchId);
      
      if (error) {
        toast.error(`Failed to update match status: ${error.message}`);
      } else {
        toast.success(`Match updated to ${status}`);
        onUpdate();
      }
    } catch (err) {
      toast.error("Failed to update match status");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Are you sure you want to delete this match?")) return;

    const { error } = await supabase.from("matches").delete().eq("id", id);
    
    if (error) {
      toast.error("Failed to delete match");
    } else {
      toast.success("Match deleted");
      onUpdate();
    }
  };

  const handleDownload = (match: any) => {
    const data = JSON.stringify(match, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `match-${match.match_number}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Match data downloaded");
  };

  const handleWhatsAppShare = (match: any) => {
    try {
      const text = `🏸 *Match #${match.match_number}*\n\n👥 *${match.team1_name}* vs *${match.team2_name}*\n\n📅 Date: ${match.date}\n⏰ Time: ${formatTimeToTwelveHour(match.match_time)}\n📍 Venue: ${match.venue}\n🏆 Group: ${match.group_name}\n\n👤 ${match.team1_name}:\n• ${match.team1_player1_name}\n• ${match.team1_player2_name}\n\n👤 ${match.team2_name}:\n• ${match.team2_player1_name}\n• ${match.team2_player2_name}\n\n${match.status === 'completed' ? `🏆 Winner: ${match.winner || 'TBD'}` : match.status === 'live' ? '🔴 LIVE NOW!' : '📌 Upcoming'}`;
      
      const encodedText = encodeURIComponent(text);
      const waUrl = `https://wa.me/?text=${encodedText}`;
      
      // Try to open WhatsApp
      const newWindow = window.open(waUrl, '_blank');
      
      if (!newWindow || newWindow.closed || typeof newWindow.closed === 'undefined') {
        toast.error("Could not open WhatsApp. Make sure WhatsApp is installed or try again.");
      } else {
        toast.success("Opening WhatsApp...");
      }
    } catch (err) {
      console.error('Error sharing on WhatsApp:', err);
      toast.error("Failed to share on WhatsApp");
    }
  };

  if (matches.length === 0) {
    return (
      <Card className="p-8 text-center">
        <p className="text-muted-foreground">No matches found</p>
      </Card>
    );
  }

  const today = getLocalDateKey();
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = getLocalDateKey(tomorrowDate);

  return (
    <div className="space-y-4">
      {/* Search and Filter Section */}
      <div className="bg-card border rounded-lg p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Search className="h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search by leader name, team name, group, or venue..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="flex-1"
          />
          {searchTerm && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSearchTerm("")}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-muted-foreground">Filter by Date:</span>
          <Input
            type="date"
            value={filterDate}
            onChange={(e) => setFilterDate(e.target.value)}
            className="max-w-xs"
          />
          {filterDate && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setFilterDate("")}
              className="h-8 w-8 p-0"
            >
              <X className="h-4 w-4" />
            </Button>
          )}
        </div>
        <div className="text-xs text-muted-foreground">
          Showing {filteredMatches.length} of {matches.length} matches
        </div>
      </div>

      {filteredMatches.length === 0 ? (
        <Card className="p-8 text-center">
          <p className="text-muted-foreground">No matches found with your filters</p>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 xl:grid-cols-3">
        {filteredMatches.map((match) => {
          const isToday = match.date === today;
          const isTomorrow = match.date === tomorrow;
          const groupColor = getGroupColor(match);
          const batchPosition = getCreationBatchPosition(match);
          const ordinalPosition = batchPosition.position;
          const showOrdinal = batchPosition.count > 1;
          const ordinalSuffix = ordinalPosition % 100 >= 11 && ordinalPosition % 100 <= 13
            ? "th"
            : ordinalPosition % 10 === 1
              ? "st"
              : ordinalPosition % 10 === 2
                ? "nd"
                : ordinalPosition % 10 === 3
                  ? "rd"
                  : "th";
          const ordinal = `${ordinalPosition}${ordinalSuffix}`;

          return (
            <Card 
              key={match.id} 
              style={{
                borderColor: groupColor.border,
              }}
              className="relative flex h-full flex-col overflow-hidden border-2 bg-gradient-to-br from-card via-card to-muted/50 p-4 shadow-lg transition-shadow hover:shadow-xl sm:p-5"
            >
            <div className="mb-5 flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div>
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  {showOrdinal && (
                    <h3 className="rounded-full border border-white/15 bg-white/10 px-2.5 py-1 text-xs font-bold tracking-wide text-foreground">
                      {ordinal} Set
                    </h3>
                  )}
                  {match.status === "live" && (
                    <span className="flex items-center gap-1 text-sm bg-red-600 text-white px-2 py-1 rounded-full animate-pulse">
                      <div className="h-2 w-2 rounded-full bg-white" />
                      LIVE
                    </span>
                  )}
                  {isToday && match.status !== 'live' && (
                    <span className="text-sm bg-green-600 text-white px-2 py-1 rounded-full">TODAY</span>
                  )}
                  {isTomorrow && (
                    <span className="text-sm bg-blue-600 text-white px-2 py-1 rounded-full">TOMORROW</span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                  <span>{match.date}</span><span aria-hidden="true">•</span>
                  <span>{match.day}</span>
                  {match.match_time && <><span aria-hidden="true">•</span><span>{formatTimeToTwelveHour(match.match_time)}</span></>}
                  {match.venue && <><span aria-hidden="true">•</span><span>{match.venue}</span></>}
                  {match.group_name && <><span aria-hidden="true">•</span><span>Group {match.group_name}</span></>}
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <Button 
                    size="sm" 
                    variant={isToday && match.status === 'upcoming' ? 'default' : 'outline'} 
                    onClick={() => updateMatchStatus(match.id, 'today')} 
                    className="text-xs"
                  >
                    Today
                  </Button>
                  <Button 
                    size="sm" 
                    variant={isTomorrow && match.status === 'upcoming' ? 'default' : 'outline'} 
                    onClick={() => updateMatchStatus(match.id, 'tomorrow')} 
                    className="text-xs"
                  >
                    Tomorrow
                  </Button>
                  <Button 
                    size="sm" 
                    variant={match.status === 'live' ? 'default' : 'outline'} 
                    onClick={() => {
                      updateMatchStatus(match.id, 'live');
                      if (onGoLive) {
                        onGoLive({ ...match, status: 'live' });
                      }
                    }} 
                    className="text-xs gap-1"
                  >
                    <Play className="h-3 w-3" />
                    Live
                  </Button>
                  {match.status === 'live' && (
                    <Button 
                      size="sm" 
                      variant="destructive" 
                      onClick={() => updateMatchStatus(match.id, 'completed')} 
                      className="text-xs"
                    >
                      Stop
                    </Button>
                  )}
                </div>
                <Button size="sm" variant="outline" onClick={() => setEditingMatch(match)} className="gap-1">
                  <Edit className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleDownload(match)} className="gap-1">
                  <Download className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleWhatsAppShare(match)} className="gap-1 text-green-600 hover:text-green-700">
                  <Share2 className="h-4 w-4" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => handleDelete(match.id)} className="gap-1 text-red-600 hover:text-red-700">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="grid flex-1 content-start gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-emerald-400/60 bg-transparent p-4 text-foreground shadow-md">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Team 1</p>
                    <h4 className="break-words text-lg font-bold leading-tight">{match.team1_name}</h4>
                    <p className="mt-1 text-xs text-muted-foreground">Captain: {match.team1_leader || "—"}</p>
                  </div>
                  <div className="shrink-0 rounded-xl border border-border bg-muted/30 px-3 py-1.5 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Score</p>
                    <p className="text-2xl font-black leading-none">{match.team1_score ?? 0}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 2xl:grid-cols-2">
                  <MatchPlayerPortrait name={match.team1_player1_name} photo={match.team1_player1_photo} role="Player 1" />
                  <MatchPlayerPortrait name={match.team1_player2_name} photo={match.team1_player2_photo} role="Player 2" />
                </div>
              </div>

              <div className="rounded-2xl border border-orange-400/60 bg-transparent p-4 text-foreground shadow-md">
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Team 2</p>
                    <h4 className="break-words text-lg font-bold leading-tight">{match.team2_name}</h4>
                    <p className="mt-1 text-xs text-muted-foreground">Captain: {match.team2_leader || "—"}</p>
                  </div>
                  <div className="shrink-0 rounded-xl border border-border bg-muted/30 px-3 py-1.5 text-center">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Score</p>
                    <p className="text-2xl font-black leading-none">{match.team2_score ?? 0}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 2xl:grid-cols-2">
                  <MatchPlayerPortrait name={match.team2_player1_name} photo={match.team2_player1_photo} role="Player 1" />
                  <MatchPlayerPortrait name={match.team2_player2_name} photo={match.team2_player2_photo} role="Player 2" />
                </div>
              </div>
            </div>

            {match.winner && (
              <div className="mt-4 bg-yellow-100 border border-yellow-300 rounded-lg p-3 text-center">
                <span className="text-yellow-800 font-bold">🏆 Winner: {match.winner}</span>
              </div>
            )}
            </Card>
          );
        })}
      </div>
      
      {editingMatch && (
        <EditMatchDialog
          open={!!editingMatch}
          onOpenChange={(open) => !open && setEditingMatch(null)}
          onSuccess={() => {
            setEditingMatch(null);
            onUpdate();
          }}
          match={editingMatch}
        />
      )}
    </div>
  );
};