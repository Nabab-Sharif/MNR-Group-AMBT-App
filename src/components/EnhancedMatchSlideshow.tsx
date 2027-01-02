import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { User, Trophy, ChevronLeft, ChevronRight, CalendarDays, Clock3, MapPin, UsersRound } from "lucide-react";
import { formatTimeToTwelveHour, getLocalDateKey, getMatchSetLabel } from "@/lib/utils";
import { readOfflineCache, writeOfflineCache } from "@/lib/offlineCache";
import { LiveScoreboard } from "./LiveScoreboard";
import logo from "@/assets/logo.jpg";

interface Match {
  id: string;
  match_number: number;
  setLabel?: string;
  team1_name: string;
  team2_name: string;
  team1_leader: string;
  team2_leader: string;
  team1_player1_name: string;
  team1_player2_name: string;
  team2_player1_name: string;
  team2_player2_name: string;
  team1_player1_photo: string | null;
  team1_player2_photo: string | null;
  team2_player1_photo: string | null;
  team2_player2_photo: string | null;
  team1_score: number;
  team2_score: number;
  team1_player1_scores?: number[];
  team1_player2_scores?: number[];
  team2_player1_scores?: number[];
  team2_player2_scores?: number[];
  winner: string | null;
  group_name: string;
  date: string;
  updated_at?: string;
  day: string;
  venue: string;
  match_time: string | null;
  status: string;
}

const isTodaySlideFilter = (filter: string) =>
  filter === 'today' || (filter.startsWith('today-') && !filter.includes('winners'));

export const EnhancedMatchSlideshow = () => {
  const [slides, setSlides] = useState<Match[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [slideFilter, setSlideFilter] = useState<string>('winners-all');
  const [winnerDate, setWinnerDate] = useState<string | null>(null);
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const [todayDataExists, setTodayDataExists] = useState(false);
  const [todayUpcomingData, setTodayUpcomingData] = useState<Match[]>([]);
  const [availableGroups, setAvailableGroups] = useState<string[]>([]);
  const [todayWinnerGroups, setTodayWinnerGroups] = useState<string[]>([]);
  const [todayAllGroups, setTodayAllGroups] = useState<string[]>([]);
  const [refreshTrigger, setRefreshTrigger] = useState(0);
  const [autoPlayEnabled, setAutoPlayEnabled] = useState(() => {
    const saved = localStorage.getItem('slideshow-autoplay-enabled');
    return saved !== null ? JSON.parse(saved) : false;
  });
  const [autoPlayInterval, setAutoPlayInterval] = useState(() => {
    const saved = localStorage.getItem('slideshow-autoplay-interval');
    return saved !== null ? parseInt(saved, 10) : 5;
  });
  const [isHovering, setIsHovering] = useState(false);
  const [dualLiveEnabled, setDualLiveEnabled] = useState(() => {
    const saved = localStorage.getItem('slideshow-dual-live-enabled');
    return saved !== null ? JSON.parse(saved) : false;
  });
  
  // Use ref to track slideFilter in subscription callback without re-creating subscription
  const slideFilterRef = useRef<string>('winners-all');
  const cachedSlideKeysRef = useRef(new Set<string>());
  const hasAnyCompletedWinner = async (): Promise<boolean | null> => {
    const { data, error } = await supabase
      .from('matches')
      .select('id')
      .eq('status', 'completed')
      .not('winner', 'is', null)
      .limit(1);

    if (error) {
      console.error('Could not check for completed winner matches.', error);
      return null;
    }

    return Boolean(data?.length);
  };
  
  useEffect(() => {
    slideFilterRef.current = slideFilter;
  }, [slideFilter]);

  // Monitor localStorage changes for auto-play settings
  useEffect(() => {
    const handleStorageChange = () => {
      const enabled = localStorage.getItem('slideshow-autoplay-enabled');
      const interval = localStorage.getItem('slideshow-autoplay-interval');
      if (enabled !== null) setAutoPlayEnabled(JSON.parse(enabled));
      if (interval !== null) setAutoPlayInterval(parseInt(interval, 10));
    };

    const dual = localStorage.getItem('slideshow-dual-live-enabled');
    if (dual !== null) setDualLiveEnabled(JSON.parse(dual));

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Fetch today's winner groups
  useEffect(() => {
    const fetchTodayWinnerGroups = async () => {
      try {
        const today = getLocalDateKey();
        const cacheKey = `today-winner-groups:${today}`;
        const cachedGroups = await readOfflineCache<string[]>(cacheKey);
        if (cachedGroups) setTodayWinnerGroups(cachedGroups);

        const { data, error } = await supabase
          .from('matches')
          .select('group_name')
          .eq('date', today)
          .eq('status', 'completed')
          .not('winner', 'is', null);

        if (error) {
          console.error("Could not refresh today's winner groups.", error);
          return;
        }
        
        if (data) {
          const uniqueGroups = Array.from(
            new Set(data.map((m: any) => m.group_name).filter(Boolean))
          ).sort() as string[];
          setTodayWinnerGroups(uniqueGroups);
          void writeOfflineCache(cacheKey, uniqueGroups);
        }
      } catch (err) {
        console.error('Error fetching today winner groups:', err);
      }
    };
    
    fetchTodayWinnerGroups();
    const interval = setInterval(fetchTodayWinnerGroups, 30000);
    return () => clearInterval(interval);
  }, []);

  // Fetch groups that still have a match to show in the Today filter
  useEffect(() => {
    const fetchTodayAllGroups = async () => {
      try {
        const today = getLocalDateKey();
        const cacheKey = `today-all-groups:${today}`;
        const cachedGroups = await readOfflineCache<string[]>(cacheKey);
        if (cachedGroups) setTodayAllGroups(cachedGroups);

        const { data, error } = await supabase
          .from('matches')
          .select('group_name')
          .eq('date', today)
          .in('status', ['upcoming', 'live']);

        if (error) {
          console.error("Could not refresh today's groups.", error);
          return;
        }
        
        if (data) {
          const uniqueGroups = Array.from(
            new Set(data.map((m: any) => m.group_name).filter(Boolean))
          ).sort() as string[];
          setTodayAllGroups(uniqueGroups);
          void writeOfflineCache(cacheKey, uniqueGroups);
        }
      } catch (err) {
        console.error('Error fetching today all groups:', err);
      }
    };
    
    fetchTodayAllGroups();
    const interval = setInterval(fetchTodayAllGroups, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent).detail as { filter?: string; group?: string; scroll?: boolean } | undefined;
      if (!detail) return;
      if (detail.filter) {
        setSlideFilter(detail.filter);
        setCurrentIndex(0);
        // Only scroll if explicitly requested
        if (detail.scroll) {
          const el = document.getElementById('enhanced-slideshow');
          if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    };

    window.addEventListener('open-slideshow', handler as EventListener);
    return () => window.removeEventListener('open-slideshow', handler as EventListener);
  }, []);

  // Check if today has any upcoming matches or any completed matches
  useEffect(() => {
    const checkTodayData = async () => {
      const today = getLocalDateKey();
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = getLocalDateKey(yesterdayDate);
      const cacheKey = `today-summary:${today}`;
      const applyTodayData = async (upcoming: Match[], completed: Match[]) => {
        const hasUpcoming = upcoming.length > 0;
        const hasCompleted = completed.length > 0;
        const hasCompletedWinner = completed.some((match) => Boolean(match.winner));
        setTodayDataExists(hasUpcoming);
        setTodayUpcomingData(upcoming);

        const activeFilter = slideFilterRef.current;
        const isTodayFilter = isTodaySlideFilter(activeFilter);
        const isCustomGroupFilter = activeFilter.startsWith('winners-') && activeFilter !== 'winners-all';
        if (isCustomGroupFilter) return;

        if (hasUpcoming) {
          const isWinnerFilter = activeFilter === 'winners' || activeFilter.startsWith('winners-') || activeFilter.startsWith('today-winners');
          if (isWinnerFilter) {
            const hasWinner = hasCompletedWinner || await hasAnyCompletedWinner();
            if (hasWinner !== false) return;
          }
          if (activeFilter !== 'today' && !activeFilter.startsWith('today-')) {
            setSlideFilter('today');
            setWinnerDate(null);
            setCurrentIndex(0);
          }
        } else if (hasCompleted && isTodayFilter) {
          setSlideFilter('winners-all');
          setWinnerDate(null);
          setCurrentIndex(0);
        } else if (isTodayFilter) {
          setSlideFilter('winners');
          setWinnerDate(yesterday);
          setCurrentIndex(0);
        }
      };

      const cachedSummary = await readOfflineCache<{ upcoming: Match[]; completed: Match[] }>(cacheKey);
      if (cachedSummary) {
        await applyTodayData(cachedSummary.upcoming, cachedSummary.completed);
      }

      const [upcomingResult, completedResult] = await Promise.all([
        supabase
          .from("matches")
          .select("*")
          .in("status", ["upcoming", "live"])
          .eq("date", today),
        supabase
          .from("matches")
          .select("*")
          .eq("status", "completed")
          .eq("date", today),
      ]);

      if (upcomingResult.error || completedResult.error) {
        console.error(
          "Could not refresh today's slideshow matches; keeping cached data if available.",
          upcomingResult.error || completedResult.error
        );
        return;
      }

      const upcoming = (upcomingResult.data || []) as Match[];
      const completed = (completedResult.data || []) as Match[];
      await applyTodayData(upcoming, completed);
      void writeOfflineCache(cacheKey, { upcoming, completed });
    };
    
    checkTodayData();
    
    const interval = setInterval(checkTodayData, 15000);
    return () => clearInterval(interval);
  }, [slideFilter, dualLiveEnabled]);

  // Auto-play effect
  useEffect(() => {
    if (!autoPlayEnabled || isHovering || slides.length === 0) return;

    const autoPlayTimer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, autoPlayInterval * 1000);

    return () => clearInterval(autoPlayTimer);
  }, [autoPlayEnabled, autoPlayInterval, slides.length, isHovering]);

  useEffect(() => {
    const fetchSlides = async () => {
      const today = getLocalDateKey();
      const tomorrowDate = new Date();
      tomorrowDate.setDate(tomorrowDate.getDate() + 1);
      const tomorrow = getLocalDateKey(tomorrowDate);
      const yesterdayDate = new Date();
      yesterdayDate.setDate(yesterdayDate.getDate() - 1);
      const yesterday = getLocalDateKey(yesterdayDate);
      const cacheKey = `slideshow:${today}:${slideFilter}:${winnerDate || "auto"}`;
      const isTodayFilter = isTodaySlideFilter(slideFilter);

      if (!cachedSlideKeysRef.current.has(cacheKey)) {
        cachedSlideKeysRef.current.add(cacheKey);
        const cachedSlides = await readOfflineCache<Match[]>(cacheKey);
        if (cachedSlides) {
          setSlides(isTodayFilter
            ? cachedSlides.filter((match) => match.status === 'upcoming' || match.status === 'live')
            : cachedSlides);
        }
      }

      // Fetch all available groups from all matches
      const { data: allMatches, error: groupsError } = await supabase
        .from("matches")
        .select("id,date,group_name,team1_name,team2_name,match_number");

      if (groupsError) {
        console.error("Could not refresh slideshow groups.", groupsError);
      }
      if (allMatches) {
        const uniqueGroups = Array.from(
          new Set(allMatches.map((m: any) => m.group_name).filter(Boolean))
        ).sort() as string[];
        setAvailableGroups(uniqueGroups);
        void writeOfflineCache("slideshow:groups", uniqueGroups);
      } else {
        const cachedGroups = await readOfflineCache<string[]>("slideshow:groups");
        if (cachedGroups) setAvailableGroups(cachedGroups);
      }

      let query = supabase
        .from("matches")
        .select("*")
        .order("match_number", { ascending: true });

      // Handle today filters
      if (slideFilter === 'today') {
        // Completed sets are shown in Winners, not in the Today schedule.
        query = query.in("status", ["upcoming", "live"]).eq("date", today);
      } else if (slideFilter.startsWith('today-') && !slideFilter.includes('winners')) {
        // Handle dynamic 'today-[GroupName]' filters like 'today-B>A'
        const groupName = slideFilter.replace('today-', '');
        query = query.in("status", ["upcoming", "live"]).eq("date", today).eq("group_name", groupName);
      } else if (slideFilter === 'winners-all') {
        // Show completed winning matches across all dates.
        query = query
          .eq('status', 'completed')
          .not('winner', 'is', null)
          .order('updated_at', { ascending: false })
          .limit(200);
      } else if (slideFilter === 'winners') {
        // Show winners for the specific date (`winnerDate`) or determine the best date:
        // - If `winnerDate` is explicitly set use it
        // - Otherwise, prefer today if there are completed matches today, else show yesterday
        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterday = getLocalDateKey(yesterdayDate);
        let dateToShow = winnerDate || null;
        if (!dateToShow) {
          const { data: completedToday } = await supabase
            .from('matches')
            .select('id')
            .eq('status', 'completed')
            .eq('date', today)
            .limit(1);

          dateToShow = completedToday && completedToday.length > 0 ? today : yesterday;
        }

        query = query
          .eq("status", "completed")
          .not("winner", "is", null)
          .eq("date", dateToShow)
          .order("updated_at", { ascending: false });
      } else if (slideFilter.startsWith('winners-')) {
        // Handle dynamic 'winners-[GroupName]' filters like 'winners-B>A'
        const groupName = slideFilter.replace('winners-', '');
        // Show winners for the selected group (specific date or today)
        const yesterdayDate = new Date();
        yesterdayDate.setDate(yesterdayDate.getDate() - 1);
        const yesterday = getLocalDateKey(yesterdayDate);
        let dateToShow = winnerDate || null;
        if (!dateToShow) {
          const { data: completedToday } = await supabase
            .from('matches')
            .select('id')
            .eq('status', 'completed')
            .eq('date', today)
            .limit(1);
          dateToShow = completedToday && completedToday.length > 0 ? today : yesterday;
        }
        query = query
          .eq("status", "completed")
          .eq("group_name", groupName)
          .not("winner", "is", null)
          .eq("date", dateToShow)
          .order("updated_at", { ascending: false });
      } else if (slideFilter === 'today-winners-a') {
        // Legacy support for A Group winners (deprecated)
        // Only today's A-group winners
        query = query.eq("status", "completed").eq("group_name", "A").eq("date", today).not("winner", "is", null);
      } else if (slideFilter === 'today-winners-b') {
        // Legacy support for B Group winners (deprecated)
        // Only today's B-group winners
        query = query.eq("status", "completed").eq("group_name", "B").eq("date", today).not("winner", "is", null);
      }

      const { data, error } = await query;
      if (error) {
        console.error("Could not refresh slideshow matches; keeping cached slides if available.", error);
        return;
      }
      
      if (data) {
        let slidesData = (data as Match[]).map((match) => ({
          ...match,
          setLabel: getMatchSetLabel(match, allMatches || []),
        }));

        // If we're showing winners, ensure slides are ordered by updated_at (most recently updated first)
        if (slideFilter === 'winners-all') {
          // For 'All Winners' show matches grouped by date with the most-recently-updated date first
          slidesData = slidesData.sort((a, b) => {
            const aTime = a.updated_at ? new Date(a.updated_at).getTime() : new Date(a.date).getTime();
            const bTime = b.updated_at ? new Date(b.updated_at).getTime() : new Date(b.date).getTime();
            return bTime - aTime;
          });

          const byDate: Record<string, Match[]> = {};
          for (const s of slidesData) {
            const d = s.date || (s.updated_at ? s.updated_at.split('T')[0] : '');
            if (!byDate[d]) byDate[d] = [];
            byDate[d].push(s);
          }

          // Order dates by the most recent updated_at inside each date (descending)
          const dateKeys = Object.keys(byDate).sort((a, b) => {
            const aMost = Math.max(...byDate[a].map(m => m.updated_at ? new Date(m.updated_at).getTime() : new Date(m.date).getTime()));
            const bMost = Math.max(...byDate[b].map(m => m.updated_at ? new Date(m.updated_at).getTime() : new Date(m.date).getTime()));
            return bMost - aMost;
          });

          const groupedByDate: Match[] = [];
          for (const dk of dateKeys) {
            // within a date, keep the most-recent-updated first
            byDate[dk].sort((a, b) => {
              const aT = a.updated_at ? new Date(a.updated_at).getTime() : new Date(a.date).getTime();
              const bT = b.updated_at ? new Date(b.updated_at).getTime() : new Date(b.date).getTime();
              return bT - aT;
            });
            groupedByDate.push(...byDate[dk]);
          }
          if (groupedByDate.length > 0) slidesData = groupedByDate;

          // Show all today's winners (no day restriction)
        } else if (slideFilter.includes('winners')) {
          slidesData = slidesData.sort((a, b) => {
            const aTime = a.updated_at ? new Date(a.updated_at).getTime() : new Date(a.date).getTime();
            const bTime = b.updated_at ? new Date(b.updated_at).getTime() : new Date(b.date).getTime();
            return bTime - aTime;
          });

          // Group slides by the winning team so all matches for a given team appear together
          const groups: Record<string, Match[]> = {};
          for (const s of slidesData) {
            if (!s.winner) continue;
            if (!groups[s.winner]) groups[s.winner] = [];
            groups[s.winner].push(s);
          }

          // Sort matches within each group by updated_at descending
          for (const k of Object.keys(groups)) {
            groups[k].sort((a, b) => {
              const aT = a.updated_at ? new Date(a.updated_at).getTime() : new Date(a.date).getTime();
              const bT = b.updated_at ? new Date(b.updated_at).getTime() : new Date(b.date).getTime();
              return bT - aT;
            });
          }

          // Order groups by the most recent match in each group (so most-recent-winning teams come first)
          const winnerOrder = Object.keys(groups).sort((a, b) => {
            const aT = groups[a][0].updated_at ? new Date(groups[a][0].updated_at).getTime() : new Date(groups[a][0].date).getTime();
            const bT = groups[b][0].updated_at ? new Date(groups[b][0].updated_at).getTime() : new Date(groups[b][0].date).getTime();
            return bT - aT;
          });

          // Flatten groups back into slidesData preserving the group sequences
          const groupedSlides: Match[] = [];
          for (const w of winnerOrder) {
            groupedSlides.push(...groups[w]);
          }

          if (groupedSlides.length > 0) slidesData = groupedSlides;
        }

        setSlides(slidesData);
        setCurrentIndex(0);
        void writeOfflineCache(cacheKey, slidesData);
      } else {
        setSlides([]);
        void writeOfflineCache<Match[]>(cacheKey, []);
      }
    };

    // When Dual Live is enabled and viewing today's slides, ensure we fetch up to 2 live/upcoming matches
    const ensureTwoLiveMatches = async () => {
      try {
        if (dualLiveEnabled && (slideFilter === 'today' || slideFilter.startsWith('today-'))) {
          // If we already have two, nothing to do
          if (todayUpcomingData.length >= 2) return;

          const today = getLocalDateKey();
          const { data: extra } = await supabase
            .from('matches')
            .select('*')
            .in('status', ['upcoming', 'live'])
            .eq('date', today)
            .order('match_number', { ascending: true })
            .limit(2);

          if (extra && extra.length > 0) {
            setTodayUpcomingData(extra as Match[]);
          }
        }
      } catch (err) {
        // ignore
      }
    };

    fetchSlides();
    ensureTwoLiveMatches();

    const channel = supabase
      .channel('enhanced-slideshow')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'matches'
        },
        async (payload: any) => {
          try {
            const today = getLocalDateKey();
            const yesterdayDate = new Date();
            yesterdayDate.setDate(yesterdayDate.getDate() - 1);
            const yesterday = getLocalDateKey(yesterdayDate);

            // Re-evaluate today's matches to decide which filter to show
            const { data: todayMatches } = await supabase
              .from('matches')
              .select('id,status,winner,group_name')
              .eq('date', today);

            if (todayMatches && todayMatches.length > 0) {
              const activeTodayMatches = todayMatches.filter((m: any) => m.status === 'upcoming' || m.status === 'live');
              const hasNonCompleted = activeTodayMatches.length > 0;
              const hasCompleted = todayMatches.some((m: any) => m.status === 'completed');
              const hasCompletedWinner = todayMatches.some((m: any) => m.status === 'completed' && Boolean(m.winner));

              setTodayDataExists(hasNonCompleted);
              setTodayAllGroups(
                Array.from(new Set(activeTodayMatches.map((m: any) => m.group_name).filter(Boolean))).sort()
              );

              if (hasNonCompleted) {
                const activeFilter = slideFilterRef.current;
                const isWinnerFilter = activeFilter === 'winners' || activeFilter.startsWith('winners-') || activeFilter.startsWith('today-winners');
                let keepWinnerFilter = isWinnerFilter && hasCompletedWinner;
                if (isWinnerFilter && !keepWinnerFilter) {
                  keepWinnerFilter = (await hasAnyCompletedWinner()) !== false;
                }
                if (!keepWinnerFilter) {
                  if (activeFilter !== 'today' && !activeFilter.startsWith('today-')) {
                    setSlideFilter('today');
                    setWinnerDate(null);
                    setCurrentIndex(0);
                  }
                }
              } else if (hasCompleted && !hasNonCompleted) {
                // All today's matches are completed -> switch to all winners
                if (slideFilterRef.current !== 'winners-all') {
                  setSlideFilter('winners-all');
                  setWinnerDate(null);
                }
                setCurrentIndex(0);
              }
            } else {
              setTodayDataExists(false);
              setTodayAllGroups([]);
              // No matches today -> show yesterday's winners by default
              if (slideFilterRef.current === 'today' || slideFilterRef.current.startsWith('today-')) {
                setSlideFilter('winners');
                setWinnerDate(yesterday);
                setCurrentIndex(0);
              }
            }
          } catch (err) {
            // ignore errors; still refresh slides below
          }

          fetchSlides();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [slideFilter, winnerDate, dualLiveEnabled, refreshTrigger]);

  // Touch handlers for swipe navigation
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    setTouchEnd(e.changedTouches[0].clientX);
    handleSwipe(touchStart, e.changedTouches[0].clientX);
  };

  const handleSwipe = (start: number | null, end: number) => {
    if (!start) return;
    const distance = start - end;
    const isLeftSwipe = distance > 50;
    const isRightSwipe = distance < -50;

    if (isLeftSwipe) {
      // Swipe left - show next slide
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    } else if (isRightSwipe) {
      // Swipe right - show previous slide
      setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
    }
  };

  const filterButtons = (
    <div className="flex flex-col md:flex-row gap-2 justify-center md:-mt-4 mb-4">
      {/* Today Filters */}
      <div className="flex gap-2 items-center justify-center flex-wrap">
        <span className="text-xs font-semibold text-muted-foreground">Today:</span>
        <select
          aria-label="Select today's slideshow group"
          value={
            slideFilter === "today" ||
            (slideFilter.startsWith("today-") && !slideFilter.includes("winners"))
              ? slideFilter
              : ""
          }
          onChange={(event) => setSlideFilter(event.target.value)}
          className="md:hidden h-9 w-[150px] rounded-md border border-primary/50 bg-background px-2 text-xs text-foreground"
        >
          <option value="" disabled>Select group</option>
          {todayDataExists && <option value="today">All Today</option>}
          {todayAllGroups.map((groupName) => (
            <option key={`today-${groupName}`} value={`today-${groupName}`}>
              {groupName}
            </option>
          ))}
        </select>
        <div className="hidden md:flex gap-2 items-center flex-wrap">
          {todayDataExists && (
            <Button
              variant={slideFilter === 'today' ? 'default' : 'outline'}
              onClick={() => setSlideFilter('today')}
              size="sm"
              className={slideFilter === 'today' ? 'bg-primary text-primary-foreground hover:bg-primary/90' : ''}
            >
              All Today
            </Button>
          )}
          {todayAllGroups.map((groupName) => (
            <Button
              key={`today-${groupName}`}
              variant={slideFilter === `today-${groupName}` ? 'default' : 'outline'}
              onClick={() => setSlideFilter(`today-${groupName}`)}
              size="sm"
              className={slideFilter === `today-${groupName}` ? 'bg-primary text-primary-foreground hover:bg-primary/90' : ''}
            >
              {groupName}
            </Button>
          ))}
        </div>
      </div>

      {/* Winners Filters */}
      <div className="flex gap-2 items-center justify-center flex-wrap">
        <span className="text-xs font-semibold text-muted-foreground">Winners:</span>
        <select
          aria-label="Select winners slideshow group"
          value={slideFilter.startsWith("winners-") ? slideFilter : ""}
          onChange={(event) => setSlideFilter(event.target.value)}
          className="md:hidden h-9 w-[150px] rounded-md border border-secondary/50 bg-background px-2 text-xs text-foreground"
        >
          <option value="" disabled>Select group</option>
          <option value="winners-all">🏆 All Winners</option>
          {todayWinnerGroups.map((groupName) => (
            <option key={`winners-${groupName}`} value={`winners-${groupName}`}>
              🏆 {groupName}
            </option>
          ))}
        </select>
        <div className="hidden md:flex gap-2 items-center flex-wrap">
          <Button
            key="winners-all"
            variant={slideFilter === 'winners-all' ? 'default' : 'outline'}
            onClick={() => setSlideFilter('winners-all')}
            size="sm"
            className={slideFilter === 'winners-all' ? 'bg-secondary text-secondary-foreground hover:bg-secondary/90' : ''}
          >
            🏆 All Winners
          </Button>
          {todayWinnerGroups.map((groupName) => (
            <Button
              key={`winners-${groupName}`}
              variant={slideFilter === `winners-${groupName}` ? 'default' : 'outline'}
              onClick={() => setSlideFilter(`winners-${groupName}`)}
              size="sm"
              className={slideFilter === `winners-${groupName}` ? 'bg-secondary text-secondary-foreground hover:bg-secondary/90' : ''}
            >
              🏆 {groupName}
            </Button>
          ))}
        </div>
      </div>
    </div>
  );

  // When showing today's live matches and dual-live is enabled, render two live scoreboards
  if (slideFilter === 'today' && dualLiveEnabled) {
    const liveMatches = todayUpcomingData.slice(0, 2);

    return (
      <div id="enhanced-slideshow" className="w-full">
        {filterButtons}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {liveMatches.length === 0 && (
            <div className="col-span-1 text-center py-10">No live matches available</div>
          )}
          {liveMatches.map((m) => (
            <div key={m.id} className="w-full min-h-[320px] sm:min-h-[420px]">
              <div className="w-full h-full">
                <LiveScoreboard match={m} />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (slides.length === 0) {
    const getFilterLabel = () => {
      if (slideFilter === 'today') return "today's matches";
      if (slideFilter.startsWith('today-') && !slideFilter.includes('winners')) {
        const groupName = slideFilter.replace('today-', '');
        return `today's ${groupName} group matches`;
      }
      if (slideFilter === 'winners') return 'winner';
      if (slideFilter.startsWith('winners-')) {
        const groupName = slideFilter.replace('winners-', '');
        return `${groupName} group winner`;
      }
      if (slideFilter === 'today-winners-a') return 'A Group winner';
      if (slideFilter === 'today-winners-b') return 'B Group winner';
      return slideFilter;
    };

    return (
      <div className="text-center py-10 space-y-4">
        {filterButtons}
        <h2 className="text-2xl font-bold mb-4">Welcome to Anis Memorial Tournament</h2>
        <p className="text-muted-foreground">Organized by MNR Group</p>
        <p className="text-sm text-muted-foreground mt-4">
          No {getFilterLabel()} matches found
        </p>
      </div>
    );
  }

  const currentSlide = slides[currentIndex];
  const currentWinCount = currentSlide?.winner ? slides.filter(s => s.winner === currentSlide.winner).length : 0;
  const isTodaySlide = slideFilter === 'today' || (slideFilter.startsWith('today-') && !slideFilter.includes('winners'));
  const isWinnerSlide = slideFilter === 'winners' || slideFilter.startsWith('winners-') || slideFilter.startsWith('today-winners');

  const PlayerCard = ({ photo, name }: { photo: string | null; name: string }) => (
    <div className="rounded-2xl aspect-square flex flex-col items-center justify-center shadow-xl overflow-hidden relative border border-border bg-card/60 player-card-3d">
      {/* Circular photo fills entire card */}
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="w-3/4 h-3/4 rounded-full overflow-hidden flex items-center justify-center">
          {photo ? (
            <img src={photo} alt={name} loading="lazy" decoding="async" className="w-full h-full object-cover rounded-full" />
          ) : (
            <div className="w-full h-full bg-muted flex items-center justify-center rounded-full">
              <User className="h-8 w-8 sm:h-12 sm:w-12 text-muted-foreground/70" />
            </div>
          )}
        </div>
      </div>
      {/* Name label at bottom with gradient overlay */}
      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-background/95 to-transparent p-2 sm:p-3">
        <div className="text-foreground text-xs sm:text-sm font-bold text-center truncate">
          {name}
        </div>
      </div>
    </div>
  );

  const renderPlayerScore = (playerScores: number[] | undefined, playerName: string, playerPhoto: string | null, total: number) => {
    if (!playerScores || playerScores.length === 0) {
      return (
        <div className="text-center space-y-2">
          <div className="flex justify-center">
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-primary/50 bg-primary/10 flex items-center justify-center">
              {playerPhoto ? (
                <img src={playerPhoto} alt={playerName} loading="lazy" decoding="async" className="w-full h-full object-cover" />
              ) : (
                <User className="h-6 w-6 sm:h-8 sm:w-8 text-primary/70" />
              )}
            </div>
          </div>
          <div className="text-xs sm:text-sm font-bold text-foreground">{playerName}</div>
          <div className="text-2xl sm:text-3xl font-bold text-primary">{total}</div>
        </div>
      );
    }

    const row1 = playerScores.slice(0, 8);
    const row2 = playerScores.slice(8, 16);

    return (
      <div className="text-center space-y-2">
        <div className="flex justify-center">
          <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-full overflow-hidden border-2 border-secondary/50 bg-secondary/10 flex items-center justify-center shadow-lg shadow-secondary/20">
            {playerPhoto ? (
              <img src={playerPhoto} alt={playerName} loading="lazy" decoding="async" className="w-full h-full object-cover" />
            ) : (
              <User className="h-6 w-6 sm:h-8 sm:w-8 text-secondary/70" />
            )}
          </div>
        </div>
        <div className="text-xs sm:text-sm font-bold text-foreground">{playerName}</div>
        <div className="flex gap-0.5 justify-center flex-wrap">
          {row1.map((score, index) => (
            <div
              key={index}
              className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full text-[8px] sm:text-xs font-bold flex items-center justify-center border ${
                score === 1
                  ? 'bg-primary border-primary text-primary-foreground'
                  : 'bg-background/70 border-border text-muted-foreground'
              }`}
            >
              {score}
            </div>
          ))}
        </div>
        <div className="flex gap-0.5 justify-center flex-wrap">
          {row2.map((score, index) => (
            <div
              key={index + 8}
              className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full text-[8px] sm:text-xs font-bold flex items-center justify-center border ${
                score === 1
                  ? 'bg-primary border-primary text-primary-foreground'
                  : 'bg-background/70 border-border text-muted-foreground'
              }`}
            >
              {score}
            </div>
          ))}
        </div>
        <div className="text-lg sm:text-2xl font-bold mt-1 text-primary">{total}</div>
      </div>
    );
  };

  if (isTodaySlide) {
    const renderPosterPortrait = (name: string, photo: string | null, playerIndex: number, tone: 'cyan' | 'pink') => {
      const horizontalPosition = tone === 'cyan'
        ? playerIndex === 0 ? 'lg:-translate-x-[5%]' : 'lg:-translate-x-[23%]'
        : playerIndex === 0 ? 'lg:translate-x-[23%]' : 'lg:translate-x-[5%]';

      return (
        <div
          key={`${name}-${playerIndex}`}
          className={`min-w-0 lg:absolute lg:left-0 lg:top-1/2 lg:w-[72%] lg:max-w-[320px] lg:-translate-y-1/2 ${
            horizontalPosition
          } ${
            playerIndex === 1
              ? 'lg:left-auto lg:right-0 lg:z-20'
              : 'lg:z-10'
          }`}
        >
          <div className={`mx-auto aspect-square w-full max-w-[320px] overflow-hidden rounded-full border-[3px] bg-background/70 shadow-xl ${
            tone === 'cyan'
              ? 'border-primary/80 shadow-primary/30'
              : 'border-secondary/80 shadow-secondary/30'
          }`}>
            {photo ? (
              <img src={photo} alt={name} loading="lazy" decoding="async" className="h-full w-full object-cover object-top" />
            ) : (
              <div className="flex h-full w-full items-center justify-center">
                <User className="h-10 w-10 text-muted-foreground sm:h-14 sm:w-14" />
              </div>
            )}
          </div>
          <div className="mt-1 rounded-full bg-background/85 px-1 py-1 text-center text-[10px] font-bold text-foreground backdrop-blur-sm sm:text-xs lg:text-sm">
            <span className="block truncate">{name}</span>
          </div>
        </div>
      );
    };

    const posterTeams = [
      {
        name: currentSlide.team1_name,
        tone: 'cyan' as const,
        players: [
          { name: currentSlide.team1_player1_name, photo: currentSlide.team1_player1_photo },
          { name: currentSlide.team1_player2_name, photo: currentSlide.team1_player2_photo },
        ],
      },
      {
        name: currentSlide.team2_name,
        tone: 'pink' as const,
        players: [
          { name: currentSlide.team2_player1_name, photo: currentSlide.team2_player1_photo },
          { name: currentSlide.team2_player2_name, photo: currentSlide.team2_player2_photo },
        ],
      },
    ];

    const renderPosterTeamScore = (team: typeof posterTeams[number], teamNumber: number) => (
      <div className="min-w-0 text-center">
        <div className={`whitespace-normal break-words text-sm font-black leading-tight sm:text-lg lg:text-xl ${
          team.tone === 'cyan' ? 'text-primary' : 'text-secondary'
        }`}>{team.name}</div>
        <div className="mb-3 text-[10px] text-muted-foreground sm:text-xs lg:text-sm">Team {teamNumber}</div>
      </div>
    );

    return (
      <div id="enhanced-slideshow" className="w-full">
        {filterButtons}
        <div
          key={currentSlide.id}
          className="relative isolate overflow-hidden rounded-2xl border border-border bg-card text-foreground shadow-2xl"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onMouseEnter={() => setIsHovering(true)}
          onMouseLeave={() => setIsHovering(false)}
        >
          <div className="pointer-events-none absolute inset-0 z-0" style={{ background: 'radial-gradient(ellipse at 8% 50%, hsl(var(--primary) / 0.28), transparent 38%), radial-gradient(ellipse at 92% 50%, hsl(var(--secondary) / 0.24), transparent 40%), linear-gradient(110deg, hsl(var(--background)), hsl(var(--card)), hsl(var(--background)))' }} />
          <div
            className="pointer-events-none absolute inset-0 z-0 opacity-10"
            style={{
              backgroundImage:
                'linear-gradient(120deg, transparent 45%, hsl(var(--foreground) / 0.4) 46%, transparent 47%), linear-gradient(60deg, transparent 65%, hsl(var(--foreground) / 0.25) 66%, transparent 67%)',
            }}
          />

          <div className="relative z-10 px-3 pb-4 pt-5 sm:px-6 sm:pb-6 sm:pt-7 lg:px-8">
            <header className="mb-5 text-center sm:mb-7">
              <div className="text-2xl font-black italic leading-none tracking-tight text-foreground drop-shadow-[0_3px_8px_hsl(var(--primary)/0.6)] sm:text-4xl md:text-5xl">
                BADMINTON
              </div>
              <div className="mt-1 text-xl font-black italic leading-none text-primary drop-shadow-[0_3px_8px_hsl(var(--primary)/0.6)] sm:text-3xl md:text-4xl">
                MATCH <span className="text-secondary">TODAY</span>
              </div>
              <div className="mx-auto mt-3 flex max-w-xs items-center gap-3 text-[10px] font-bold tracking-[0.35em] text-foreground/80 sm:text-xs lg:text-sm">
                <span className="h-px flex-1 bg-border" />
                GROUP STAGE
                <span className="h-px flex-1 bg-border" />
              </div>
            </header>

            <div className="grid grid-cols-2 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] sm:gap-1 md:gap-2 lg:grid-cols-[minmax(0,2fr)_minmax(320px,0.9fr)_minmax(0,2fr)] lg:gap-1">
              <div className="order-2 grid grid-cols-2 items-center gap-1 sm:order-1 sm:gap-2 lg:relative lg:block lg:h-[340px]">
                {posterTeams[0].players.map((player, index) => renderPosterPortrait(player.name, player.photo, index, 'cyan'))}
              </div>

              <div className="order-1 col-span-2 rounded-xl border border-border bg-background/85 p-3 shadow-xl backdrop-blur-md sm:order-2 sm:col-span-1 sm:p-3 lg:w-[max(100%,400px)] lg:justify-self-center lg:p-5 xl:w-[max(100%,440px)]">
                <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-4">
                  {renderPosterTeamScore(posterTeams[0], 1)}
                  <div className="text-xl font-black italic text-accent drop-shadow-[0_0_8px_hsl(var(--accent)/0.8)] sm:text-3xl">
                    VS
                  </div>
                  {renderPosterTeamScore(posterTeams[1], 2)}
                </div>
              </div>

              <div className="order-3 grid grid-cols-2 items-center gap-1 sm:gap-2 lg:relative lg:block lg:h-[340px]">
                {posterTeams[1].players.map((player, index) => renderPosterPortrait(player.name, player.photo, index, 'pink'))}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-border bg-background/70 p-3 sm:mt-5 sm:grid-cols-4 sm:gap-0 sm:p-4">
              {[
                { label: 'DATE', value: currentSlide.date, Icon: CalendarDays },
                { label: 'TIME', value: formatTimeToTwelveHour(currentSlide.match_time), Icon: Clock3 },
                { label: 'VENUE', value: currentSlide.venue || 'TBA', Icon: MapPin },
                { label: 'GROUP', value: currentSlide.group_name || '—', Icon: UsersRound },
              ].map(({ label, value, Icon }, index) => (
                <div key={label} className={`flex min-w-0 items-center gap-2 px-1 sm:px-3 ${
                  index > 0 ? 'sm:border-l sm:border-border' : ''
                }`}>
                  <Icon className="h-5 w-5 shrink-0 text-primary sm:h-7 sm:w-7" />
                  <div className="min-w-0">
                    <div className="text-[9px] font-bold tracking-wide text-secondary sm:text-[10px] lg:text-xs">{label}</div>
                    <div className="truncate text-[10px] font-bold text-foreground sm:text-xs lg:text-sm">{value}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 py-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous slide"
            onClick={() => setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-1.5">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                aria-label={`Go to match ${index + 1}`}
                onClick={() => setCurrentIndex(index)}
                className={`h-2 rounded-full transition-all ${
                  index === currentIndex ? 'w-7 bg-primary' : 'w-2 bg-muted-foreground/40 hover:bg-muted-foreground/70'
                }`}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next slide"
            onClick={() => setCurrentIndex((prev) => (prev + 1) % slides.length)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  if (isWinnerSlide) {
    const winnerTeams = [
      {
        name: currentSlide.team1_name,
        leader: currentSlide.team1_leader,
        score: currentSlide.team1_score || 0,
        winner: currentSlide.winner === currentSlide.team1_name,
        players: [
          { name: currentSlide.team1_player1_name, photo: currentSlide.team1_player1_photo, scores: currentSlide.team1_player1_scores },
          { name: currentSlide.team1_player2_name, photo: currentSlide.team1_player2_photo, scores: currentSlide.team1_player2_scores },
        ],
      },
      {
        name: currentSlide.team2_name,
        leader: currentSlide.team2_leader,
        score: currentSlide.team2_score || 0,
        winner: currentSlide.winner === currentSlide.team2_name,
        players: [
          { name: currentSlide.team2_player1_name, photo: currentSlide.team2_player1_photo, scores: currentSlide.team2_player1_scores },
          { name: currentSlide.team2_player2_name, photo: currentSlide.team2_player2_photo, scores: currentSlide.team2_player2_scores },
        ],
      },
    ];

    const renderWinnerTeam = (team: typeof winnerTeams[number], teamNumber: number) => {
      const isPrimaryTeam = teamNumber === 1;
      const playerCircleClass = isPrimaryTeam
        ? 'border-primary/60 bg-primary/15 text-primary'
        : 'border-secondary/60 bg-secondary/15 text-secondary';
      const playerCardClass = isPrimaryTeam
        ? 'border-primary/40 bg-primary/10'
        : 'border-secondary/40 bg-secondary/10';
      const scoreCircleClass = isPrimaryTeam
        ? 'border-primary/50 bg-primary/20 text-foreground'
        : 'border-secondary/50 bg-secondary/20 text-foreground';
      const teamSurfaceStyle = {
        background: isPrimaryTeam
          ? 'linear-gradient(135deg, hsl(var(--primary) / 0.36), hsl(var(--card)) 58%, hsl(var(--primary) / 0.2))'
          : 'linear-gradient(135deg, hsl(var(--secondary) / 0.36), hsl(var(--card)) 58%, hsl(var(--secondary) / 0.2))',
      };

      return (
        <section
          style={teamSurfaceStyle}
          className={`min-w-0 rounded-xl p-2.5 text-foreground shadow-xl sm:p-3 ${
            team.winner ? 'ring-2 ring-emerald-400 shadow-emerald-500/30' : ''
          }`}
        >
          <header className={`rounded-lg border px-2 py-2 text-center ${
            team.winner
              ? 'border-emerald-400/70 bg-emerald-500/15'
              : 'border-border/60 bg-background/25'
          }`}>
            <div className="flex items-center justify-center gap-2">
              <h2 className="truncate text-lg font-black text-foreground sm:text-xl">{team.name}</h2>
              {team.winner && (
                <span className="shrink-0 rounded-full bg-emerald-500 px-3 py-1 text-sm font-black tracking-wider text-white shadow-sm sm:text-base">
                  WIN
                </span>
              )}
            </div>
            <p className="truncate text-sm text-foreground/80">{team.leader || team.name} (Leader)</p>
          </header>

          <div className="mt-2 flex min-h-8 flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-lg border border-border/40 bg-background/20 px-2 py-1.5 text-xs text-foreground sm:text-sm">
            {teamNumber === 1 ? (
              <>
                <span>📅 {currentSlide.date}</span>
                <span>│</span>
                <span>⏰ {formatTimeToTwelveHour(currentSlide.match_time)}</span>
                <span>│</span>
                <span>♥ {currentSlide.day}</span>
              </>
            ) : (
              <>
                <span>📍 Venue: {currentSlide.venue || 'TBA'}</span>
                {currentSlide.group_name && <span>│ Group {currentSlide.group_name}</span>}
              </>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-1.5 sm:gap-2">
            {team.players.map((player, index) => {
              const scores = Array.from({ length: 16 }, (_, scoreIndex) => player.scores?.[scoreIndex] ?? 0);
              const playerTotal = player.scores?.reduce((total, score) => total + score, 0) || 0;
              const performance = Math.min(Math.round((playerTotal / 30) * 100), 100);

              return (
                <article key={`${player.name}-${index}`} className={`min-w-0 rounded-xl border p-2 text-center shadow-sm sm:p-2.5 ${playerCardClass}`}>
                  <div className={`mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-full border-[3px] shadow-md sm:h-20 sm:w-20 xl:h-28 xl:w-28 ${playerCircleClass}`}>
                    {player.photo ? (
                      <img src={player.photo} alt={player.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                    ) : (
                      <User className="h-6 w-6 sm:h-8 sm:w-8" />
                    )}
                  </div>
                  <h3 className="mt-1 truncate text-sm font-black text-foreground sm:text-base">{player.name}</h3>
                  <p className="truncate text-xs text-foreground/80 sm:text-sm">
                    {index === 0 ? '1st' : '2nd'} Men Perf: {performance}%
                  </p>
                  <div className="mt-2 grid grid-cols-8 justify-items-center gap-0.5 xl:gap-1">
                    {scores.map((score, scoreIndex) => (
                      <span key={scoreIndex} className={`flex h-4 w-4 items-center justify-center rounded-full border text-[10px] font-bold sm:h-5 sm:w-5 sm:text-[11px] xl:h-6 xl:w-6 xl:text-xs ${scoreCircleClass}`}>
                        {score}
                      </span>
                    ))}
                  </div>
                  <div className={`mx-auto mt-2 w-fit rounded-full px-2.5 py-1 text-xs font-black shadow sm:text-sm ${
                    isPrimaryTeam ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'
                  }`}>
                    Score: {playerTotal}
                  </div>
                </article>
              );
            })}
          </div>

          <div className={`mt-3 rounded-lg px-3 py-1.5 text-center ${
            isPrimaryTeam ? 'bg-primary text-primary-foreground' : 'bg-secondary text-secondary-foreground'
          }`}>
            <span className="block text-sm font-bold sm:text-base">Total</span>
            <span className="text-2xl font-black sm:text-3xl">{team.score}</span>
          </div>
          <div className="mt-1.5 rounded-lg border border-border/40 bg-background/25 px-3 py-1.5 text-center text-sm font-bold text-foreground sm:text-base">
            Result: {team.winner ? 'Winner' : currentSlide.winner ? 'Lost' : 'Completed'}
          </div>
        </section>
      );
    };

    return (
      <div id="enhanced-slideshow" className="w-full">
        {filterButtons}
        <div
          key={currentSlide.id}
          className="relative overflow-hidden rounded-2xl border border-border bg-background p-2 shadow-2xl sm:p-3 lg:p-2"
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onMouseEnter={() => setIsHovering(true)}
          onMouseLeave={() => setIsHovering(false)}
        >
          <div className="relative z-10 grid items-stretch gap-2 lg:grid-cols-[minmax(0,1fr)_12rem_minmax(0,1fr)] lg:gap-5">
            {renderWinnerTeam(winnerTeams[0], 1)}
            <div className="flex flex-col items-center justify-center gap-2 py-1 lg:py-0">
              {currentSlide.setLabel && (
                <span className="rounded-full border border-primary/50 bg-primary/15 px-3 py-1 text-xs font-black tracking-wide text-foreground sm:text-sm lg:text-base">
                  {currentSlide.setLabel}
                </span>
              )}
              <div className="flex items-center justify-center gap-2">
                <div className="flex h-14 min-w-14 items-center justify-center rounded-lg bg-primary px-2 text-3xl font-black text-primary-foreground shadow-lg sm:h-16 sm:min-w-16 sm:text-4xl">
                  {currentSlide.team1_score || 0}
                </div>
                <span className="rounded-full bg-accent px-2 py-1 text-sm font-black text-accent-foreground sm:text-base">
                  VS
                </span>
                <div className="flex h-14 min-w-14 items-center justify-center rounded-lg bg-secondary px-2 text-3xl font-black text-secondary-foreground shadow-lg sm:h-16 sm:min-w-16 sm:text-4xl">
                  {currentSlide.team2_score || 0}
                </div>
              </div>
            </div>
            {renderWinnerTeam(winnerTeams[1], 2)}
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 py-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Previous slide"
            onClick={() => setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length)}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <div className="flex items-center gap-1.5">
            {slides.map((slide, index) => (
              <button
                key={slide.id}
                aria-label={`Go to match ${index + 1}`}
                onClick={() => setCurrentIndex(index)}
                className={`h-2 rounded-full transition-all ${
                  index === currentIndex ? 'w-7 bg-primary' : 'w-2 bg-muted-foreground/40 hover:bg-muted-foreground/70'
                }`}
              />
            ))}
          </div>
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Next slide"
            onClick={() => setCurrentIndex((prev) => (prev + 1) % slides.length)}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div id="enhanced-slideshow" className="w-full">
      {filterButtons}
      
      {/* Match slide with theme-aware colors and 3D effects */}
      <div 
        key={currentSlide?.id ?? 'slide'}
        className="relative overflow-hidden rounded-3xl -mx-4 w-[calc(100%+2rem)] cursor-grab active:cursor-grabbing border border-border bg-card text-foreground slide-3d-depth slide-3d-card slide-3d-float slide-glow-3d slide-beveled-3d corner-highlight-3d prismatic-3d glow-ring-3d slide-card-glass layer-slide-in-1"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        {/* Decorative Blobs with 3D Depth */}
        <div className="blob blob-3d layer-slide-in-2" style={{ right: '-6rem', top: '-6rem', width: '28rem', height: '28rem', background: 'radial-gradient(circle at 25% 30%, hsl(var(--primary) / 0.30), transparent 40%)' }} />
        <div className="blob blob-3d layer-slide-in-3" style={{ left: '-6rem', bottom: '-6rem', width: '22rem', height: '22rem', background: 'radial-gradient(circle at 70% 70%, hsl(var(--secondary) / 0.24), transparent 40%)', animationDelay: '2s' }} />

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-6 p-3 sm:p-4 md:p-8 lg:p-4 min-h-[380px] sm:min-h-[460px] md:min-h-[560px] lg:min-h-[420px]">
          {/* Left Side - Match Info & Scoreboard */}
          <div className="space-y-3 sm:space-y-4 md:space-y-6 lg:space-y-3 flex flex-col justify-center lg:col-span-2">
            {/* Team Names with Score - Scoreboard Style */}
            <div className="space-y-2 sm:space-y-3 lg:space-y-1 rounded-xl p-4 sm:p-6 lg:p-3 border border-border bg-background/50">
              <div className="flex items-center justify-between gap-2 sm:gap-3">
                <div className="flex-1">
                  <div className="text-lg sm:text-2xl md:text-3xl font-black truncate text-foreground">
                    {currentSlide.team1_name}
                    {currentSlide.winner === currentSlide.team1_name && (
                      <span className="ml-3 inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-green-600 text-white">WIN</span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm mt-1 text-muted-foreground">Team 1</div>
                </div>
                <div className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black px-2 sm:px-4 py-1 sm:py-2 rounded-lg text-primary bg-primary/10 text-layer-3d score-3d-reveal metallic-3d">
                  {currentSlide.team1_score || 0}
                </div>
              </div>

              {/* Team 1 Performance Bar */}
              {(slideFilter === 'winners' || slideFilter === 'today-winners-a' || slideFilter === 'today-winners-b') && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Performance</span>
                    <span className="font-bold text-primary">{Math.round(((currentSlide.team1_score || 0) / 30) * 100)}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden border border-border bg-muted">
                    <div 
                      className="h-full transition-all duration-500 bg-primary"
                      style={{ width: `${Math.min(((currentSlide.team1_score || 0) / 30) * 100, 100)}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="text-center py-2 sm:py-3 lg:py-1">
                <span className="text-sm sm:text-base font-bold px-3 py-1 rounded-full text-muted-foreground bg-muted">VS</span>
              </div>

              <div className="flex items-center justify-between gap-2 sm:gap-3">
                <div className="flex-1">
                  <div className="text-lg sm:text-2xl md:text-3xl font-black truncate text-foreground">
                    {currentSlide.team2_name}
                    {currentSlide.winner === currentSlide.team2_name && (
                      <span className="ml-3 inline-block text-xs font-semibold px-2 py-0.5 rounded-full bg-green-600 text-white">WIN</span>
                    )}
                  </div>
                  <div className="text-xs sm:text-sm mt-1 text-muted-foreground">Team 2</div>
                </div>
                <div className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-black px-2 sm:px-4 py-1 sm:py-2 rounded-lg text-secondary bg-secondary/10 text-layer-3d score-3d-reveal metallic-3d">
                  {currentSlide.team2_score || 0}
                </div>
              </div>

              {/* Team 2 Performance Bar */}
              {(slideFilter === 'winners' || slideFilter === 'today-winners-a' || slideFilter === 'today-winners-b') && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Performance</span>
                    <span className="font-bold text-secondary">{Math.round(((currentSlide.team2_score || 0) / 30) * 100)}%</span>
                  </div>
                  <div className="w-full h-2 rounded-full overflow-hidden border border-border bg-muted">
                    <div 
                      className="h-full transition-all duration-500 bg-secondary"
                      style={{ width: `${Math.min(((currentSlide.team2_score || 0) / 30) * 100, 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Winner Banner - Only show on winners slide */}
            {currentSlide.winner && (slideFilter === 'winners' || slideFilter === 'today-winners-a' || slideFilter === 'today-winners-b') && (
              <div className="relative overflow-hidden rounded-xl p-0.5 shadow-2xl bg-gradient-to-r from-primary to-accent layer-slide-in-4">
                <div className="rounded-lg px-4 sm:px-6 py-4 sm:py-5 lg:py-3 text-center relative bg-card text-card-foreground slide-beveled-3d metallic-3d">
                  {/* Animated background particles */}
                  <div className="absolute inset-0 overflow-hidden rounded-lg">
                    <div className="absolute -top-1/2 -right-1/2 w-96 h-96 rounded-full blur-3xl animate-pulse" style={{ background: 'hsl(var(--accent) / 0.12)' }}></div>
                    <div className="absolute -bottom-1/2 -left-1/2 w-96 h-96 rounded-full blur-3xl animate-pulse" style={{ background: 'hsl(var(--primary) / 0.12)', animationDelay: '1s' }}></div>
                  </div>
                  
                  <div className="relative z-10 space-y-3">
                    <div className="flex justify-center items-center gap-3 mb-2 relative">
                      <div className="flex items-center gap-1">
                        <span className="text-3xl animate-bounce">🏆</span>
                        <span className="text-2xl animate-bounce" style={{ animationDelay: '0.1s' }}>✨</span>
                        <span className="text-2xl animate-bounce" style={{ animationDelay: '0.2s' }}>🎉</span>
                      </div>

                      {currentWinCount > 1 && (
                        <div className="slide-badge bg-accent text-accent-foreground border border-accent/50">
                          {currentWinCount} wins today
                        </div>
                      )}
                    </div>

                    <div className="font-black text-2xl sm:text-4xl bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent text-3d-pop">
                      {currentSlide.winner}
                    </div>
                    <div className="font-bold text-xs sm:text-sm tracking-widest uppercase text-primary text-3d-pop" style={{ animationDelay: '0.3s' }}>
                      ⚡ Win • {currentSlide.date} ⚡
                    </div>

                    {/* Confetti */}
                    <div className="confetti" aria-hidden>
                      {['#F87171','#FB923C','#FDE68A','#34D399','#60A5FA','#A78BFA','#FB7185','#F59E0B'].map((c, i) => (
                        <span key={i} style={{ left: `${6 + i * 11}%`, background: c, top: `${-8 + (i % 3) * 6}%` }} />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Team Total Summary - Removed, already shown at top */}

            {/* Match Details */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 sm:gap-3">
              <div className="rounded-lg sm:rounded-xl p-2 sm:p-3 border border-border bg-background/50">
                <div className="text-xs text-muted-foreground">📅 DATE</div>
                <div className="font-bold text-xs sm:text-sm text-foreground">{currentSlide.date}</div>
              </div>
              <div className="rounded-lg sm:rounded-xl p-2 sm:p-3 border border-border bg-background/50">
                <div className="text-xs text-muted-foreground">⏰ TIME</div>
                <div className="font-bold text-xs sm:text-sm text-foreground">{formatTimeToTwelveHour(currentSlide.match_time)}</div>
              </div>
              <div className="rounded-lg sm:rounded-xl p-2 sm:p-3 border border-border bg-background/50">
                <div className="text-xs text-muted-foreground">📍 VENUE</div>
                <div className="font-bold text-xs sm:text-sm text-foreground">{currentSlide.venue}</div>
              </div>
              <div className="rounded-lg sm:rounded-xl p-2 sm:p-3 border border-border bg-background/50">
                <div className="text-xs text-muted-foreground">🏆 GROUP</div>
                <div className="font-bold text-xs sm:text-sm text-foreground">{currentSlide.group_name}</div>
              </div>
            </div>
          </div>

          {/* Right Side - Player Scores & Photos (always visible) */}
          <div className="relative rounded-xl p-4 sm:p-6 lg:p-3 border border-border overflow-hidden bg-card/60 lg:col-span-1">
            {/* Decorative gradient background */}
            <div className="absolute inset-0 rounded-xl pointer-events-none" style={{ background: 'linear-gradient(135deg, hsl(var(--primary) / 0.08), transparent)' }} />
            
            <div className="relative z-10 grid grid-cols-2 gap-4 sm:gap-5 md:gap-6 lg:gap-y-2 h-full place-content-center">
              {/* Team 1 Players */}
              <div className="col-span-2 text-center mb-2">
                <div className="text-sm font-bold rounded-full px-3 py-1 inline-block border text-primary bg-primary/10 border-primary/30">
                  {currentSlide.team1_name}
                  {currentSlide.winner === currentSlide.team1_name && (
                    <span className="ml-2 inline-block win-badge text-[12px] sm:text-sm font-semibold px-3 py-1.5 rounded-full bg-emerald-500 text-white">WIN</span>
                  )}
                </div>
              </div>
              
              {renderPlayerScore(
                currentSlide.team1_player1_scores,
                currentSlide.team1_player1_name,
                currentSlide.team1_player1_photo,
                currentSlide.team1_player1_scores?.reduce((a, b) => a + b, 0) || 0
              )}
              {renderPlayerScore(
                currentSlide.team1_player2_scores,
                currentSlide.team1_player2_name,
                currentSlide.team1_player2_photo,
                currentSlide.team1_player2_scores?.reduce((a, b) => a + b, 0) || 0
              )}
              
              {/* Divider */}
              <div className="col-span-2 h-px bg-gradient-to-r from-transparent via-border to-transparent my-2"></div>
              
              {/* Team 2 Players */}
              <div className="col-span-2 text-center mb-2">
                <div className="text-sm font-bold rounded-full px-3 py-1 inline-block border text-secondary bg-secondary/10 border-secondary/30">
                  {currentSlide.team2_name}
                  {currentSlide.winner === currentSlide.team2_name && (
                    <span className="ml-2 inline-block win-badge text-[12px] sm:text-sm font-semibold px-3 py-1.5 rounded-full bg-emerald-500 text-white">WIN</span>
                  )}
                </div>
              </div>
              
              {renderPlayerScore(
                currentSlide.team2_player1_scores,
                currentSlide.team2_player1_name,
                currentSlide.team2_player1_photo,
                currentSlide.team2_player1_scores?.reduce((a, b) => a + b, 0) || 0
              )}
              {renderPlayerScore(
                currentSlide.team2_player2_scores,
                currentSlide.team2_player2_name,
                currentSlide.team2_player2_photo,
                currentSlide.team2_player2_scores?.reduce((a, b) => a + b, 0) || 0
              )}
            </div>

            {/* Player photo row for extra visual */}
            <div className="mt-4 grid grid-cols-4 gap-3">
              <PlayerCard photo={currentSlide.team1_player1_photo} name={currentSlide.team1_player1_name} />
              <PlayerCard photo={currentSlide.team1_player2_photo} name={currentSlide.team1_player2_name} />
              <PlayerCard photo={currentSlide.team2_player1_photo} name={currentSlide.team2_player1_name} />
              <PlayerCard photo={currentSlide.team2_player2_photo} name={currentSlide.team2_player2_name} />
            </div>
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Previous slide"
            onClick={() => setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length)}
            className="absolute left-0 top-1/2 z-20 h-8 w-8 sm:h-10 sm:w-10 -translate-y-1/2 rounded-full border border-border bg-card/80 text-foreground backdrop-blur-sm hover:bg-muted"
          >
            <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Next slide"
            onClick={() => setCurrentIndex((prev) => (prev + 1) % slides.length)}
            className="absolute right-0 top-1/2 z-20 h-8 w-8 sm:h-10 sm:w-10 -translate-y-1/2 rounded-full border border-border bg-card/80 text-foreground backdrop-blur-sm hover:bg-muted"
          >
            <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5" />
          </Button>
        </div>

        {/* Navigation & Indicators */}
        <div className="flex items-center justify-center gap-3 sm:gap-4 md:gap-6 py-3 sm:py-4 md:py-6 lg:py-4 border-t border-border flex-wrap">
          <div className="flex gap-1 sm:gap-2 flex-wrap justify-center">
            {slides.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentIndex(idx)}
                className={`rounded-full transition-all ${
                  idx === currentIndex 
                    ? 'w-6 sm:w-8 h-2 sm:h-2.5 bg-primary'
                    : 'w-2 h-2 sm:h-2.5 bg-muted-foreground/40 hover:bg-muted-foreground/70'
                }`}
              />
            ))}
          </div>

        </div>
      </div>
    </div>
  );
};
