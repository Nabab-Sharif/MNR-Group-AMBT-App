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
    )
    .sort((a, b) => (a.match_number ?? 0) - (b.match_number ?? 0));
  const batches: MatchSetSequenceRecord[][] = [];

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
