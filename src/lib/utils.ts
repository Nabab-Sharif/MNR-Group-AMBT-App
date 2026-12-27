import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

interface MatchSetSequenceRecord {
  id: string;
  date: string;
  group_name: string;
  team1_name: string;
  team2_name: string;
  match_number?: number | null;
}

interface MatchSetResultRecord extends MatchSetSequenceRecord {
  status?: string | null;
  winner?: string | null;
}

function getMatchSetBatches<T extends MatchSetSequenceRecord>(matches: readonly T[]) {
  const matchesBySeries = new Map<string, T[]>();
  matches.forEach((match) => {
    const key = JSON.stringify([
      match.date,
      match.group_name,
      match.team1_name,
      match.team2_name,
    ]);
    const relatedMatches = matchesBySeries.get(key) || [];
    relatedMatches.push(match);
    matchesBySeries.set(key, relatedMatches);
  });

  const batches: T[][] = [];
  matchesBySeries.forEach((relatedMatches) => {
    relatedMatches.sort((a, b) => (a.match_number ?? 0) - (b.match_number ?? 0));
    let batch: T[] = [];

    relatedMatches.forEach((candidate) => {
      const previousMatchNumber = batch[batch.length - 1]?.match_number;
      if (
        batch.length > 0 &&
        Number(candidate.match_number) !== Number(previousMatchNumber) + 1
      ) {
        batches.push(batch);
        batch = [];
      }
      batch.push(candidate);
    });

    if (batch.length > 0) batches.push(batch);
  });

  return batches;
}

export function getMatchSetBatchPosition(
  match: MatchSetSequenceRecord,
  matches: readonly MatchSetSequenceRecord[],
) {
  const relatedMatches = matches
    .filter((candidate) =>
      candidate.date === match.date &&
      candidate.group_name === match.group_name &&
      candidate.team1_name === match.team1_name &&
      candidate.team2_name === match.team2_name
    );
  const batches = getMatchSetBatches(relatedMatches);

  const batch = batches.find((items) => items.some((candidate) => candidate.id === match.id));
  if (!batch) return { count: 0, position: 0, firstMatchNumber: 0 };

  return {
    count: batch.length,
    position: batch.findIndex((candidate) => candidate.id === match.id) + 1,
    firstMatchNumber: Number(batch[0].match_number),
  };
}

export function getBestOfThreePointsByTeam(matches: readonly MatchSetResultRecord[]) {
  const pointsByTeam = new Map<string, number>();
  getMatchSetBatches(matches).forEach((batch) => {
    for (let index = 0; index < batch.length; index += 3) {
      const series = batch.slice(index, index + 3);
      if (series.length < 2) continue;

      const team1Key = series[0].team1_name.toLowerCase().trim();
      const team2Key = series[0].team2_name.toLowerCase().trim();
      let team1Wins = 0;
      let team2Wins = 0;

      series.forEach((match) => {
        if (match.status !== "completed") return;
        const winnerKey = (match.winner || "").toLowerCase().trim();
        if (winnerKey === team1Key) team1Wins += 1;
        if (winnerKey === team2Key) team2Wins += 1;
      });

      if (team1Wins >= 2) {
        pointsByTeam.set(team1Key, (pointsByTeam.get(team1Key) || 0) + 3);
      } else if (team2Wins >= 2) {
        pointsByTeam.set(team2Key, (pointsByTeam.get(team2Key) || 0) + 3);
      }
    }
  });

  return pointsByTeam;
}

export function getMatchSetLabel(
  match: MatchSetSequenceRecord,
  matches: readonly MatchSetSequenceRecord[],
): string | undefined {
  const { count, position } = getMatchSetBatchPosition(match, matches);
  if (count < 2) return undefined;

  const suffix = position % 100 >= 11 && position % 100 <= 13
    ? "th"
    : position % 10 === 1
      ? "st"
      : position % 10 === 2
        ? "nd"
        : position % 10 === 3
          ? "rd"
          : "th";

  return `${position}${suffix} Set`;
}

// Convert 24-hour format to 12-hour Bangladesh format (HH:MM AM/PM)
export function formatTimeToTwelveHour(timeString: string | null): string {
  if (!timeString) return '12:00 PM';
  
  try {
    const [hours, minutes] = timeString.split(':').map(Number);
    
    if (isNaN(hours) || isNaN(minutes)) return '12:00 PM';
    
    const period = hours >= 12 ? 'PM' : 'AM';
    const displayHours = hours % 12 || 12;
    
    return `${String(displayHours).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${period}`;
  } catch (err) {
    return '12:00 PM';
  }
}
