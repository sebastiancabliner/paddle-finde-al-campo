"use client";

import confetti from "canvas-confetti";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Gauge,
  LayoutGrid,
  MessageSquare,
  Sparkles,
  Trophy,
  UserRound,
  UsersRound,
  X
} from "lucide-react";
import { addDays, format, getDay, isSameMonth, parseISO, startOfMonth } from "date-fns";
import { es } from "date-fns/locale";
import { clsx } from "clsx";
import Image from "next/image";
import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Button } from "@/components/ui/button";
import {
  AvailabilityRecord,
  AvailabilityStatus,
  Friend,
  FRIENDS,
  FriendId,
  STATUS_META
} from "@/lib/types";

const CURRENT_YEAR = new Date().getFullYear();
const MONTHS = Array.from({ length: 7 }, (_, index) => new Date(CURRENT_YEAR, 5 + index, 1));
const LOCAL_STORAGE_KEY = "paddle-finde-al-campo-state";
const ACTIVE_FRIEND_KEY = "paddle-finde-al-campo-friend";

type AvailabilityMap = Record<string, Record<FriendId, AvailabilityRecord>>;
type WeekendScore = {
  start: string;
  end: string;
  label: string;
  compactLabel: string;
  yes: number;
  maybe: number;
  no: number;
  missing: number;
  score: number;
  people: Record<AvailabilityStatus, Friend[]>;
  comments: string[];
};

const statusPalette: Record<AvailabilityStatus, string> = {
  yes: "border-emerald-300/30 bg-emerald-400/12 text-emerald-100 shadow-[0_0_26px_rgba(52,211,153,0.14)]",
  maybe: "border-amber-300/30 bg-amber-300/12 text-amber-100 shadow-[0_0_26px_rgba(251,191,36,0.12)]",
  no: "border-rose-300/30 bg-rose-400/12 text-rose-100 shadow-[0_0_26px_rgba(251,113,133,0.12)]"
};

const emptyPeople = (): Record<AvailabilityStatus, Friend[]> => ({
  yes: [],
  maybe: [],
  no: []
});

const toDateKey = (date: Date) => format(date, "yyyy-MM-dd");

const loadLocal = (): AvailabilityMap => {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AvailabilityMap) : {};
  } catch {
    return {};
  }
};

const saveLocal = (records: AvailabilityMap) => {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(records));
  }
};

const sortRecords = (records: AvailabilityRecord[]) =>
  records.reduce<AvailabilityMap>((acc, record) => {
    acc[record.date] = acc[record.date] ?? {};
    acc[record.date][record.friend] = record;
    return acc;
  }, {});

const panel = {
  hidden: { opacity: 0, y: 16 },
  show: { opacity: 1, y: 0 }
};

export default function Home() {
  const [currentMonthIndex, setCurrentMonthIndex] = useState(0);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [activeFriendId, setActiveFriendId] = useState<FriendId>("gallo");
  const [records, setRecords] = useState<AvailabilityMap>({});
  const [comment, setComment] = useState("");
  const [isSyncing, setIsSyncing] = useState(true);
  const [lastConsensus, setLastConsensus] = useState<string | null>(null);

  useEffect(() => {
    const storedFriend = window.localStorage.getItem(ACTIVE_FRIEND_KEY) as FriendId | null;
    if (storedFriend && FRIENDS.some((friend) => friend.id === storedFriend)) {
      setActiveFriendId(storedFriend);
    }
    setRecords(loadLocal());
  }, []);

  const fetchRecords = useCallback(async () => {
    if (!supabase) {
      setIsSyncing(false);
      return;
    }

    const { data, error } = await supabase
      .from("availability")
      .select("date, friend, status, comment, updated_at")
      .gte("date", `${CURRENT_YEAR}-06-01`)
      .lte("date", `${CURRENT_YEAR}-12-31`);

    if (!error && data) {
      const nextRecords = sortRecords(data as AvailabilityRecord[]);
      setRecords(nextRecords);
      saveLocal(nextRecords);
    }
    setIsSyncing(false);
  }, []);

  useEffect(() => {
    void fetchRecords();
  }, [fetchRecords]);

  useEffect(() => {
    if (!supabase) return;
    const supabaseClient = supabase;

    const channel = supabaseClient
      .channel("availability-live")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "availability",
          filter: `date=gte.${CURRENT_YEAR}-06-01`
        },
        (payload) => {
          const changedRecord = payload.new as AvailabilityRecord | null;
          if (!changedRecord?.date || !changedRecord.friend) return;

          setRecords((currentRecords) => {
            const nextRecords = {
              ...currentRecords,
              [changedRecord.date]: {
                ...(currentRecords[changedRecord.date] ?? {}),
                [changedRecord.friend]: changedRecord
              }
            };

            saveLocal(nextRecords);
            return nextRecords;
          });
        }
      )
      .subscribe();

    return () => {
      void supabaseClient.removeChannel(channel);
    };
  }, []);

  const currentMonth = MONTHS[currentMonthIndex];
  const calendarDays = useMemo(() => getCalendarDays(currentMonth), [currentMonth]);
  const weekends = useMemo(() => getWeekendScores(records), [records]);
  const selectedDateRecords: Partial<Record<FriendId, AvailabilityRecord>> = useMemo(
    () => (selectedDate ? records[selectedDate] ?? {} : {}),
    [records, selectedDate]
  );
  const activeFriend = FRIENDS.find((friend) => friend.id === activeFriendId) ?? FRIENDS[0];
  const personSummary = useMemo(() => getPersonSummary(records), [records]);
  const consensus = useMemo(() => getConsensus(weekends), [weekends]);
  const analyzedWeekends = useMemo(() => getWeekendScores({}).length, []);
  const consensusPercent = Math.round(
    (weekends.filter((weekend) => weekend.yes + weekend.maybe >= 3).length / Math.max(weekends.length, 1)) * 100
  );

  useEffect(() => {
    if (!selectedDate) return;
    setComment(selectedDateRecords[activeFriendId]?.comment ?? "");
  }, [selectedDate, activeFriendId, selectedDateRecords]);

  const setActiveFriend = (friendId: FriendId) => {
    setActiveFriendId(friendId);
    window.localStorage.setItem(ACTIVE_FRIEND_KEY, friendId);
  };

  const updateAvailability = async (date: string, friend: FriendId, status: AvailabilityStatus, nextComment: string) => {
    const updated: AvailabilityRecord = {
      date,
      friend,
      status,
      comment: nextComment.trim(),
      updated_at: new Date().toISOString()
    };

    const nextRecords = {
      ...records,
      [date]: {
        ...(records[date] ?? {}),
        [friend]: updated
      }
    };

    setRecords(nextRecords);
    saveLocal(nextRecords);

    if (supabase) {
      await supabase.from("availability").upsert(updated, { onConflict: "date,friend" });
    }

    maybeCelebrateConsensus(date, nextRecords);
    setSelectedDate(null);
  };

  const maybeCelebrateConsensus = (date: string, nextRecords: AvailabilityMap) => {
    const day = parseISO(date);
    const friday = addDays(day, -((getDay(day) + 2) % 7));
    const weekendDates = [friday, addDays(friday, 1), addDays(friday, 2)].map(toDateKey);
    const allYes = FRIENDS.every((friend) => weekendDates.some((dateKey) => nextRecords[dateKey]?.[friend.id]?.status === "yes"));
    const consensusKey = weekendDates.join(":");

    if (allYes && lastConsensus !== consensusKey) {
      setLastConsensus(consensusKey);
      confetti({
        particleCount: 96,
        spread: 64,
        origin: { y: 0.72 },
        colors: ["#FF8A4C", "#4DA3FF", "#34D399", "#A78BFA", "#FACC15"]
      });
    }
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#0B1020] text-white">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_18%_0%,rgba(77,163,255,0.22),transparent_30%),radial-gradient(circle_at_88%_12%,rgba(167,139,250,0.18),transparent_28%),radial-gradient(circle_at_62%_96%,rgba(52,211,153,0.12),transparent_32%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-[0.055] [background-image:url('data:image/svg+xml,%3Csvg_viewBox=%220_0_256_256%22_xmlns=%22http://www.w3.org/2000/svg%22%3E%3Cfilter_id=%22n%22%3E%3CfeTurbulence_type=%22fractalNoise%22_baseFrequency=%220.85%22_numOctaves=%223%22_stitchTiles=%22stitch%22/%3E%3C/filter%3E%3Crect_width=%22256%22_height=%22256%22_filter=%22url(%23n)%22_opacity=%220.55%22/%3E%3C/svg%3E')]" />

      <div className="relative mx-auto flex w-full max-w-[1540px] gap-4 px-3 py-3 sm:px-5 lg:px-6">
        <Sidebar activeFriend={activeFriend} setActiveFriend={setActiveFriend} />

        <div className="min-w-0 flex-1">
          <Hero isSyncing={isSyncing} analyzedWeekends={analyzedWeekends} />

          <motion.section
            variants={panel}
            initial="hidden"
            animate="show"
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="mt-4 rounded-[32px] border border-white/10 bg-white/[0.045] p-3 shadow-[0_24px_90px_rgba(0,0,0,0.32)] backdrop-blur-2xl sm:p-4"
          >
            <BestWeekends weekends={weekends.slice(0, 4)} />
          </motion.section>

          <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1fr)_410px]">
            <motion.section
              variants={panel}
              initial="hidden"
              animate="show"
              transition={{ delay: 0.06, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-[32px] border border-white/10 bg-[#090E1B]/70 p-3 shadow-[0_30px_100px_rgba(0,0,0,0.34)] backdrop-blur-2xl sm:p-4"
            >
              <CalendarHeader
                currentMonth={currentMonth}
                currentMonthIndex={currentMonthIndex}
                setCurrentMonthIndex={setCurrentMonthIndex}
              />

              <div className="mt-4 grid grid-cols-7 overflow-hidden rounded-3xl border border-white/10 bg-[#080D19]/72">
                {["Lun", "Mar", "Mie", "Jue", "Vie", "Sab", "Dom"].map((day) => (
                  <div className={clsx("border-b border-white/10 px-2 py-3 text-center text-[11px] font-bold uppercase text-white/48", ["Vie", "Sab", "Dom"].includes(day) && "text-amber-100") } key={day}>
                    {day}
                  </div>
                ))}
                {calendarDays.map((day, index) => (
                  <CalendarCell
                    key={toDateKey(day)}
                    date={day}
                    index={index}
                    records={records[toDateKey(day)]}
                    isCurrentMonth={isSameMonth(day, currentMonth)}
                    activeFriend={activeFriend}
                    onClick={() => setSelectedDate(toDateKey(day))}
                  />
                ))}
              </div>
            </motion.section>

            <motion.aside
              variants={panel}
              initial="hidden"
              animate="show"
              transition={{ delay: 0.12, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="grid content-start gap-4"
            >
              <FriendSwitcher activeFriendId={activeFriendId} setActiveFriend={setActiveFriend} />
              <PersonSummary summary={personSummary} />
              <ConsensusMeter percent={consensusPercent} />
              <ConsensusPanel consensus={consensus} />
            </motion.aside>
          </div>
        </div>
      </div>

      <MobileDock activeFriend={activeFriend} />

      <AnimatePresence>
        {selectedDate && (
          <AvailabilityModal
            date={selectedDate}
            activeFriendId={activeFriendId}
            setActiveFriend={setActiveFriend}
            records={selectedDateRecords}
            comment={comment}
            setComment={setComment}
            onClose={() => setSelectedDate(null)}
            onSave={(status) => updateAvailability(selectedDate, activeFriendId, status, comment)}
          />
        )}
      </AnimatePresence>
    </main>
  );
}

function Sidebar({ activeFriend, setActiveFriend }: { activeFriend: Friend; setActiveFriend: (friendId: FriendId) => void }) {
  return (
    <aside className="sticky top-3 hidden h-[calc(100vh-24px)] w-[140px] shrink-0 flex-col justify-between rounded-[30px] border border-white/10 bg-[#090E1B]/72 p-3 shadow-[0_28px_90px_rgba(0,0,0,0.36)] backdrop-blur-2xl lg:flex">
      <div>
        <div className="grid place-items-center py-2">
          <AppLogo large />
        </div>
        <nav className="mt-9 grid gap-2">
          <NavItem active icon={<CalendarDays size={19} />} label="Calendario" />
          <NavItem icon={<Trophy size={19} />} label="Findes" />
          <NavItem icon={<Gauge size={19} />} label="Resumen" />
          <NavItem icon={<UsersRound size={19} />} label="Consenso" />
          <NavItem icon={<MessageSquare size={19} />} label="Notas" />
        </nav>
      </div>

      <div className="grid gap-2">
        <button className="rounded-2xl border border-white/10 bg-white/[0.055] p-3 text-left transition hover:bg-white/[0.085]">
          <div className="flex items-center gap-2">
            <Avatar friend={activeFriend} />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{activeFriend.name}</p>
              <p className="truncate text-[11px] text-white/42">Sesion activa</p>
            </div>
          </div>
        </button>
        <div className="grid grid-cols-4 gap-1">
          {FRIENDS.map((friend) => (
            <button
              aria-label={`Cambiar a ${friend.name}`}
              className={clsx("h-8 rounded-xl border border-white/10 transition hover:scale-105", friend.id === activeFriend.id ? "bg-white/16" : "bg-white/[0.04]")}
              key={friend.id}
              onClick={() => setActiveFriend(friend.id)}
            >
              <span className="sr-only">{friend.name}</span>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}

function NavItem({ icon, label, active }: { icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <button
      className={clsx(
        "flex h-14 items-center gap-3 rounded-2xl px-3 text-sm font-semibold transition duration-200 hover:-translate-y-0.5 hover:bg-white/[0.075]",
        active ? "border border-[#8EA7FF]/35 bg-[#7C6DFF]/18 text-white shadow-[0_0_34px_rgba(124,109,255,0.25)]" : "text-white/48"
      )}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}

function Hero({ isSyncing, analyzedWeekends }: { isSyncing: boolean; analyzedWeekends: number }) {
  return (
    <motion.header
      variants={panel}
      initial="hidden"
      animate="show"
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      className="relative overflow-hidden rounded-[34px] border border-white/10 bg-[#090E1B]/74 p-5 shadow-[0_30px_100px_rgba(0,0,0,0.36)] backdrop-blur-2xl sm:p-7"
    >
      <div className="absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-[#4DA3FF]/70 to-transparent" />
      <div className="absolute right-16 top-12 h-24 w-[420px] rounded-full bg-[#4DA3FF]/10 blur-3xl" />
      <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-4 sm:gap-5">
          <AppLogo />
          <div>
            <h1 className="max-w-xl text-4xl font-black leading-[0.92] tracking-[-0.04em] text-white sm:text-5xl lg:text-6xl">
              Paddle <span className="block">finde al Campo</span>
            </h1>
            <p className="mt-3 text-base text-white/58 sm:text-lg">Coordinar un finde nunca fue tan dificil.</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex flex-wrap gap-2">
            {FRIENDS.map((friend) => (
              <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.055] py-1.5 pl-1.5 pr-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]" key={friend.id}>
                <Avatar friend={friend} />
                <span className="text-sm font-semibold">{friend.name}</span>
              </div>
            ))}
          </div>
          <div className="inline-flex items-center gap-3 rounded-full border border-white/10 bg-white/[0.055] px-4 py-3 text-sm text-white/72">
            <Activity className={isSyncing ? "animate-soft-pulse text-[#4DA3FF]" : "text-[#4DA3FF]"} size={17} />
            <span>4 amigos • {analyzedWeekends} findes analizados</span>
          </div>
        </div>
      </div>
    </motion.header>
  );
}

function AppLogo({ large = false }: { large?: boolean }) {
  return (
    <div className={clsx("relative shrink-0 overflow-hidden rounded-[28px] border border-[#D9B76C]/28 bg-[#02070D] shadow-[0_0_70px_rgba(217,183,108,0.18)]", large ? "h-20 w-20" : "h-20 w-20 sm:h-24 sm:w-24")}>
      <Image
        alt="Paddle finde al Campo"
        className="h-full w-full object-cover"
        height={large ? 80 : 96}
        priority={!large}
        src="/logo-paddle-campo.png"
        width={large ? 80 : 96}
      />
    </div>
  );
}

function BestWeekends({ weekends }: { weekends: WeekendScore[] }) {
  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-black uppercase text-white/88">
          <Flame className="text-[#FF8A4C]" size={18} /> Mejores findes para ir al campo
        </h2>
        <button className="grid h-10 w-10 place-items-center rounded-full border border-white/10 bg-white/[0.055] text-white/60 transition hover:bg-white/[0.09]">
          <ChevronRight size={18} />
        </button>
      </div>
      <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-4">
        {weekends.map((weekend, index) => {
          const vibe = getWeekendVibe(weekend);
          return (
            <motion.div
              whileHover={{ y: -4, scale: 1.012 }}
              transition={{ type: "spring", stiffness: 260, damping: 22 }}
              className={clsx("relative overflow-hidden rounded-3xl border p-4", vibe.card)}
              key={weekend.start}
            >
              <div className="absolute -right-10 -top-12 h-28 w-28 rounded-full bg-white/10 blur-2xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className={clsx("grid h-8 w-8 place-items-center rounded-full text-sm font-black", vibe.badge)}>{index + 1}</span>
                  <div>
                    <p className="text-lg font-black tracking-[-0.02em]">{vibe.emoji} {weekend.compactLabel}</p>
                    <p className="mt-1 text-sm text-white/70">
                      {weekend.yes} disponibles • <span className={vibe.text}>{weekend.maybe} dudosos</span>
                    </p>
                  </div>
                </div>
                <div className="flex -space-x-2">
                  {FRIENDS.map((friend) => (
                    <Avatar friend={friend} key={friend.id} />
                  ))}
                </div>
              </div>
              <div className="relative mt-4 flex items-center justify-between">
                <span className={clsx("rounded-full px-3 py-1 text-xs font-bold", vibe.badge)}>{vibe.copy}</span>
                <span className="text-xs text-white/48">{weekend.no ? `${weekend.no} imposibles` : "sin bajas"}</span>
              </div>
            </motion.div>
          );
        })}
      </div>
    </div>
  );
}

function CalendarHeader({
  currentMonth,
  currentMonthIndex,
  setCurrentMonthIndex
}: {
  currentMonth: Date;
  currentMonthIndex: number;
  setCurrentMonthIndex: React.Dispatch<React.SetStateAction<number>>;
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <IconButton label="Mes anterior" disabled={currentMonthIndex === 0} onClick={() => setCurrentMonthIndex((value) => Math.max(0, value - 1))}>
          <ChevronLeft size={19} />
        </IconButton>
        <IconButton label="Mes siguiente" disabled={currentMonthIndex === MONTHS.length - 1} onClick={() => setCurrentMonthIndex((value) => Math.min(MONTHS.length - 1, value + 1))}>
          <ChevronRight size={19} />
        </IconButton>
        <div className="ml-1 flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-2xl border border-[#A78BFA]/25 bg-[#A78BFA]/12 text-[#C4B5FD] shadow-[0_0_28px_rgba(167,139,250,0.14)]">
            <CalendarDays size={21} />
          </div>
          <div>
            <h2 className="text-3xl font-black capitalize tracking-[-0.03em] sm:text-4xl">
              {format(currentMonth, "MMMM", { locale: es })} <span className="text-white/35">{CURRENT_YEAR}</span>
            </h2>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="rounded-2xl border border-white/10 bg-white/[0.055] p-1">
          <button className="rounded-xl bg-[#6974FF]/16 px-4 py-2 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">Solo findes</button>
          <button className="rounded-xl px-4 py-2 text-sm font-semibold text-white/50">Mes</button>
        </div>
        <IconButton label="Vista compacta" onClick={() => undefined}>
          <LayoutGrid size={18} />
        </IconButton>
      </div>
    </div>
  );
}

function CalendarCell({
  date,
  index,
  records,
  isCurrentMonth,
  activeFriend,
  onClick
}: {
  date: Date;
  index: number;
  records?: Record<FriendId, AvailabilityRecord>;
  isCurrentMonth: boolean;
  activeFriend: Friend;
  onClick: () => void;
}) {
  const isWeekendDay = [5, 6, 0].includes(getDay(date));
  const dateKey = toDateKey(date);
  const activeRecord = records?.[activeFriend.id];
  const counts = getDayCounts(records);
  const isUnanimous = counts.yes === 4;

  return (
    <motion.button
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.006, 0.18), duration: 0.28 }}
      whileHover={{ y: -3, scale: 1.01 }}
      className={clsx(
        "group relative min-h-[104px] border-b border-r border-white/[0.065] p-2 text-left transition duration-200 sm:min-h-[132px] sm:p-3",
        !isCurrentMonth && "opacity-20",
        isWeekendDay ? "bg-white/[0.045] hover:bg-white/[0.075]" : "bg-[#070C18]/42 text-white/42 hover:bg-white/[0.04]",
        isUnanimous && "bg-emerald-400/10 shadow-[inset_0_0_0_1px_rgba(52,211,153,0.55),0_0_42px_rgba(52,211,153,0.22)]"
      )}
      onClick={onClick}
    >
      {isUnanimous && <div className="absolute inset-0 rounded-[inherit] bg-[radial-gradient(circle_at_50%_40%,rgba(52,211,153,0.18),transparent_55%)]" />}
      <div className="relative flex items-start justify-between">
        <span className={clsx("text-lg font-black tracking-[-0.02em]", isWeekendDay ? "text-white" : "text-white/48")}>{format(date, "d")}</span>
        {isWeekendDay && <span className="rounded-full bg-white/[0.07] px-2 py-1 text-[10px] font-bold text-amber-100">finde</span>}
      </div>

      {isWeekendDay ? (
        <div className="relative mt-5 space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {FRIENDS.map((friend) => {
              const record = records?.[friend.id];
              return <MiniChip friend={friend} record={record} key={`${dateKey}-${friend.id}`} />;
            })}
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
            <CountPill icon="✓" value={counts.yes} tone="text-emerald-200" />
            <CountPill icon="?" value={counts.maybe} tone="text-amber-200" />
            <CountPill icon="×" value={counts.no} tone="text-rose-200" />
          </div>
          {activeRecord && <p className={clsx("inline-flex rounded-full border px-2 py-1 text-[11px] font-bold", statusPalette[activeRecord.status])}>Vos: {STATUS_META[activeRecord.status].short}</p>}
          {isUnanimous && <p className="inline-flex rounded-full bg-emerald-400/20 px-2 py-1 text-[11px] font-black text-emerald-100">Milagro total</p>}
        </div>
      ) : (
        <div className="absolute bottom-3 left-3 right-3 h-px bg-white/[0.035]" />
      )}
    </motion.button>
  );
}

function MiniChip({ friend, record }: { friend: Friend; record?: AvailabilityRecord }) {
  if (!record) {
    return (
      <span className="grid h-7 w-7 place-items-center rounded-full border border-white/[0.08] bg-white/[0.025] text-[10px] font-black text-white/30" title={`${friend.name}: sin responder`}>
        {friend.initials.slice(0, 1)}
      </span>
    );
  }

  return (
    <span className={clsx("inline-flex h-7 items-center gap-1 rounded-full border px-2 text-[11px] font-black backdrop-blur", friend.badge, statusPalette[record.status])} title={`${friend.name}: ${STATUS_META[record.status].label}`}>
      {friend.name.slice(0, 1)} {STATUS_META[record.status].icon}
    </span>
  );
}

function CountPill({ icon, value, tone }: { icon: string; value: number; tone: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full bg-white/[0.055] px-2 py-1", tone)}>
      {icon} {value}
    </span>
  );
}

function FriendSwitcher({ activeFriendId, setActiveFriend }: { activeFriendId: FriendId; setActiveFriend: (friendId: FriendId) => void }) {
  return (
    <Panel title="Cambiar usuario" icon={<UserRound size={16} />}>
      <div className="grid grid-cols-2 gap-2">
        {FRIENDS.map((friend) => (
          <motion.button
            whileTap={{ scale: 0.98 }}
            className={clsx("flex items-center gap-2 rounded-2xl border p-3 text-left transition hover:bg-white/[0.08]", activeFriendId === friend.id ? "border-white/28 bg-white/[0.10]" : "border-white/10 bg-white/[0.045]")}
            key={friend.id}
            onClick={() => setActiveFriend(friend.id)}
          >
            <Avatar friend={friend} />
            <div className="min-w-0">
              <p className="truncate text-sm font-black">{friend.name}</p>
              <p className="truncate text-[11px] text-white/42">{activeFriendId === friend.id ? "Cargando ahora" : friend.caption}</p>
            </div>
          </motion.button>
        ))}
      </div>
    </Panel>
  );
}

function PersonSummary({ summary }: { summary: Record<FriendId, { yes: number; no: number; maybe: number }> }) {
  return (
    <Panel title="Resumen por persona" icon={<UsersRound size={16} />}>
      <div className="grid gap-2">
        {FRIENDS.map((friend) => {
          const total = summary[friend.id].yes + summary[friend.id].maybe + summary[friend.id].no;
          return (
            <div className={clsx("grid grid-cols-[1fr_42px_42px_42px_52px] items-center gap-2 rounded-2xl border p-3", friend.id === "gallo" && "border-orange-300/18 bg-orange-400/8", friend.id === "rusi" && "border-blue-300/18 bg-blue-400/8", friend.id === "juan" && "border-emerald-300/18 bg-emerald-400/8", friend.id === "josilo" && "border-violet-300/18 bg-violet-400/8")} key={friend.id}>
              <div className="flex min-w-0 items-center gap-2">
                <Avatar friend={friend} />
                <span className="truncate font-black">{friend.name}</span>
              </div>
              <SummaryNumber value={summary[friend.id].yes} tone="text-emerald-200" />
              <SummaryNumber value={summary[friend.id].maybe} tone="text-amber-200" />
              <SummaryNumber value={summary[friend.id].no} tone="text-rose-200" />
              <div className="text-right">
                <p className="font-black">{total}</p>
                <p className="text-[10px] text-white/38">Totales</p>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function SummaryNumber({ value, tone }: { value: number; tone: string }) {
  return <p className={clsx("text-center text-lg font-black", tone)}>{value}</p>;
}

function ConsensusMeter({ percent }: { percent: number }) {
  return (
    <Panel title="Nivel de consenso general" icon={<Gauge size={16} />}>
      <div className="relative mx-auto mt-2 h-28 max-w-[300px]">
        <div className="absolute inset-x-3 top-5 h-28 rounded-t-full border-[18px] border-b-0 border-white/8" />
        <div
          className="absolute inset-x-3 top-5 h-28 rounded-t-full border-[18px] border-b-0 border-transparent [border-left-color:#34D399] [border-top-color:#D9F99D] [border-right-color:#F97316]"
          style={{ clipPath: `polygon(0 0, ${Math.max(12, percent)}% 0, ${Math.max(12, percent)}% 100%, 0 100%)` }}
        />
        <div className="absolute inset-x-0 top-12 text-center">
          <p className="text-4xl font-black tracking-[-0.04em]">{percent}%</p>
          <p className="mt-1 text-sm text-white/68">Nivel de consenso: peligrosamente alto</p>
          <p className="mt-1 text-xs text-white/42">Vamos bien, falta el si definitivo.</p>
        </div>
      </div>
    </Panel>
  );
}

function ConsensusPanel({ consensus }: { consensus: { unanimous: WeekendScore[]; impossible: WeekendScore[]; close: WeekendScore[] } }) {
  const items = [
    ...consensus.unanimous.slice(0, 2).map((item) => ({ ...item, tone: "green" as const, icon: "✓", copy: "Pueden todos" })),
    ...consensus.impossible.slice(0, 2).map((item) => ({ ...item, tone: "red" as const, icon: "×", copy: "Nadie puede" })),
    ...consensus.close.slice(0, 2).map((item) => ({ ...item, tone: "yellow" as const, icon: "?", copy: "Cerca de cerrarse" }))
  ].slice(0, 4);

  return (
    <Panel title="Unanimidades" icon={<Sparkles size={16} />}>
      <div className="grid gap-2">
        {items.length ? (
          items.map((item) => (
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.045] p-3" key={`${item.tone}-${item.start}`}>
              <span className={clsx("grid h-11 w-11 place-items-center rounded-full text-xl font-black", item.tone === "green" && "bg-emerald-400/18 text-emerald-100", item.tone === "red" && "bg-rose-400/18 text-rose-100", item.tone === "yellow" && "bg-amber-300/18 text-amber-100")}>{item.icon}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-black">{item.compactLabel}</p>
                <p className="truncate text-sm text-white/50">{item.copy}</p>
              </div>
              <div className="flex -space-x-2">
                {FRIENDS.map((friend) => <Avatar friend={friend} key={friend.id} />)}
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-2xl border border-white/10 bg-white/[0.045] p-4 text-sm text-white/52">Todavia no hay magia, pero el grupo esta amagando.</div>
        )}
      </div>
    </Panel>
  );
}

function AvailabilityModal({
  date,
  activeFriendId,
  setActiveFriend,
  records,
  comment,
  setComment,
  onClose,
  onSave
}: {
  date: string;
  activeFriendId: FriendId;
  setActiveFriend: (friendId: FriendId) => void;
  records: Partial<Record<FriendId, AvailabilityRecord>>;
  comment: string;
  setComment: (value: string) => void;
  onClose: () => void;
  onSave: (status: AvailabilityStatus) => void;
}) {
  const parsedDate = parseISO(date);

  return (
    <motion.div
      className="fixed inset-0 z-50 grid place-items-end bg-black/62 p-3 backdrop-blur-xl sm:place-items-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="w-full max-w-2xl rounded-[34px] border border-white/12 bg-[#0B1020]/92 p-4 shadow-[0_34px_120px_rgba(0,0,0,0.62)] backdrop-blur-2xl sm:p-6"
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase text-[#A78BFA]">Raycast mode</p>
            <h3 className="mt-1 text-3xl font-black capitalize tracking-[-0.04em]">{format(parsedDate, "EEEE d 'de' MMMM", { locale: es })}</h3>
            <p className="mt-2 text-sm text-white/50">Elegi quien responde y cerremos el misterio del finde.</p>
          </div>
          <IconButton label="Cerrar" onClick={onClose}>
            <X size={18} />
          </IconButton>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {FRIENDS.map((friend) => (
            <button
              className={clsx("flex items-center gap-2 rounded-2xl border p-3 text-left transition hover:-translate-y-0.5 hover:bg-white/[0.08]", activeFriendId === friend.id ? "border-white/28 bg-white/[0.10]" : "border-white/10 bg-white/[0.045]")}
              key={friend.id}
              onClick={() => setActiveFriend(friend.id)}
            >
              <Avatar friend={friend} />
              <span className="truncate text-sm font-black">{friend.name}</span>
            </button>
          ))}
        </div>

        <div className="grid gap-2">
          {(["yes", "no", "maybe"] as AvailabilityStatus[]).map((status) => (
            <motion.button
              whileHover={{ y: -3, scale: 1.01 }}
              whileTap={{ scale: 0.985 }}
              className={clsx("flex items-center gap-4 rounded-3xl border p-4 text-left transition", statusPalette[status])}
              key={status}
              onClick={() => onSave(status)}
            >
              <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/[0.075] text-2xl font-black">{STATUS_META[status].icon}</span>
              <span>
                <span className="block text-lg font-black">{STATUS_META[status].label}</span>
                <span className="text-sm text-white/48">{STATUS_META[status].hint}</span>
              </span>
            </motion.button>
          ))}
        </div>

        <label className="mt-4 block">
          <span className="mb-2 flex items-center gap-2 text-sm font-black text-white/78">
            <MessageSquare size={16} /> Comentario opcional
          </span>
          <textarea
            className="min-h-24 w-full resize-none rounded-3xl border border-white/10 bg-white/[0.055] p-4 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-[#4DA3FF]/45 focus:shadow-[0_0_0_4px_rgba(77,163,255,0.10)]"
            placeholder="Ej: puedo, pero vuelvo el domingo temprano."
            value={comment}
            onChange={(event) => setComment(event.target.value)}
          />
        </label>

        <div className="mt-4 flex flex-wrap gap-2">
          {FRIENDS.map((friend) => {
            const record = records[friend.id];
            return (
              <span className={clsx("inline-flex items-center gap-2 rounded-full border px-3 py-2 text-xs font-bold", record ? statusPalette[record.status] : "border-white/10 bg-white/[0.045] text-white/45")} key={friend.id}>
                <Avatar friend={friend} />
                {friend.name}: {record ? STATUS_META[record.status].short : "sin cargar"}
              </span>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
}

function Panel({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="rounded-[28px] border border-white/10 bg-[#090E1B]/70 p-4 shadow-[0_24px_80px_rgba(0,0,0,0.28)] backdrop-blur-2xl">
      <div className="mb-4 flex items-center gap-2 text-sm font-black uppercase text-white/82">
        <span className="text-[#4DA3FF]">{icon}</span>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Avatar({ friend }: { friend: Friend }) {
  return (
    <span className={clsx("grid h-8 w-8 shrink-0 place-items-center rounded-full border text-sm font-black text-white shadow-[0_8px_22px_rgba(0,0,0,0.22)]", friend.badge)}>
      {friend.initials.slice(0, 1)}
    </span>
  );
}

function IconButton({ children, label, onClick, disabled }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <Button
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      size="icon"
      title={label}
      variant="ghost"
    >
      {children}
    </Button>
  );
}

function MobileDock({ activeFriend }: { activeFriend: Friend }) {
  return (
    <div className="fixed inset-x-3 bottom-3 z-40 flex items-center justify-between rounded-3xl border border-white/12 bg-[#090E1B]/86 p-2 shadow-[0_20px_80px_rgba(0,0,0,0.42)] backdrop-blur-2xl lg:hidden">
      <div className="flex items-center gap-2 px-2">
        <Avatar friend={activeFriend} />
        <div>
          <p className="text-sm font-black">{activeFriend.name}</p>
          <p className="text-[11px] text-white/42">Sesion activa</p>
        </div>
      </div>
      <div className="flex gap-1">
        <IconMini icon={<CalendarDays size={17} />} active />
        <IconMini icon={<Trophy size={17} />} />
        <IconMini icon={<UsersRound size={17} />} />
      </div>
    </div>
  );
}

function IconMini({ icon, active }: { icon: React.ReactNode; active?: boolean }) {
  return <button className={clsx("grid h-10 w-10 place-items-center rounded-2xl border border-white/10", active ? "bg-[#6974FF]/18 text-white" : "bg-white/[0.04] text-white/48")}>{icon}</button>;
}

function getCalendarDays(month: Date) {
  const start = startOfMonth(month);
  const mondayOffset = (getDay(start) + 6) % 7;
  const first = addDays(start, -mondayOffset);
  const days = [];

  for (let index = 0; index < 35; index += 1) {
    days.push(addDays(first, index));
  }

  return days;
}

function getDayCounts(records?: Record<FriendId, AvailabilityRecord>) {
  return FRIENDS.reduce(
    (acc, friend) => {
      const status = records?.[friend.id]?.status;
      if (status) acc[status] += 1;
      return acc;
    },
    { yes: 0, maybe: 0, no: 0 } as Record<AvailabilityStatus, number>
  );
}

function getWeekendScores(records: AvailabilityMap): WeekendScore[] {
  const weekends: WeekendScore[] = [];
  let cursor = new Date(CURRENT_YEAR, 5, 1);
  const end = new Date(CURRENT_YEAR, 11, 31);

  while (cursor <= end) {
    if (getDay(cursor) === 5) {
      const friday = toDateKey(cursor);
      const sunday = toDateKey(addDays(cursor, 2));
      const dates = [friday, toDateKey(addDays(cursor, 1)), sunday];
      const people = emptyPeople();
      const comments: string[] = [];
      let yes = 0;
      let maybe = 0;
      let no = 0;

      FRIENDS.forEach((friend) => {
        const statuses = dates.map((date) => records[date]?.[friend.id]).filter(Boolean) as AvailabilityRecord[];
        const best = statuses.find((record) => record.status === "yes") ?? statuses.find((record) => record.status === "maybe") ?? statuses.find((record) => record.status === "no");
        if (!best) return;
        if (best.status === "yes") yes += 1;
        if (best.status === "maybe") maybe += 1;
        if (best.status === "no") no += 1;
        people[best.status].push(friend);
        if (best.comment) comments.push(`${friend.name}: ${best.comment}`);
      });

      weekends.push({
        start: friday,
        end: sunday,
        label: `${format(parseISO(friday), "d MMM", { locale: es })} - ${format(parseISO(sunday), "d MMM", { locale: es })}`,
        compactLabel: `${format(parseISO(friday), "d", { locale: es })}-${format(parseISO(sunday), "d MMM", { locale: es })}`,
        yes,
        maybe,
        no,
        missing: 4 - yes - maybe - no,
        score: yes * 3 + maybe * 1 - no * 2,
        people,
        comments
      });
    }
    cursor = addDays(cursor, 1);
  }

  return weekends.sort((a, b) => b.score - a.score || b.yes - a.yes || b.maybe - a.maybe);
}

function getPersonSummary(records: AvailabilityMap) {
  return FRIENDS.reduce<Record<FriendId, { yes: number; no: number; maybe: number }>>((acc, friend) => {
    const summary = { yes: 0, no: 0, maybe: 0 };
    let cursor = new Date(CURRENT_YEAR, 5, 1);
    const end = new Date(CURRENT_YEAR, 11, 31);

    while (cursor <= end) {
      if (getDay(cursor) === 5) {
        const dates = [toDateKey(cursor), toDateKey(addDays(cursor, 1)), toDateKey(addDays(cursor, 2))];
        const statuses = dates.map((date) => records[date]?.[friend.id]).filter(Boolean) as AvailabilityRecord[];
        const best = statuses.find((record) => record.status === "yes") ?? statuses.find((record) => record.status === "maybe") ?? statuses.find((record) => record.status === "no");
        if (best) summary[best.status] += 1;
      }
      cursor = addDays(cursor, 1);
    }

    acc[friend.id] = summary;
    return acc;
  }, {} as Record<FriendId, { yes: number; no: number; maybe: number }>);
}

function getConsensus(weekends: WeekendScore[]) {
  return {
    unanimous: weekends.filter((weekend) => weekend.yes === 4),
    impossible: weekends.filter((weekend) => weekend.no >= 3 || (weekend.yes === 0 && weekend.no >= 2)),
    close: weekends.filter((weekend) => weekend.yes >= 3 || (weekend.yes + weekend.maybe === 4 && weekend.yes >= 2))
  };
}

function getWeekendVibe(weekend: WeekendScore) {
  if (weekend.yes === 4) {
    return {
      emoji: "🔥",
      copy: "Milagro: pueden todos",
      text: "text-emerald-200",
      badge: "bg-emerald-400/20 text-emerald-100",
      card: "border-emerald-300/32 bg-emerald-400/10 shadow-[0_0_46px_rgba(52,211,153,0.15)]"
    };
  }
  if (weekend.no >= 3) {
    return {
      emoji: "💀",
      copy: "Complicado",
      text: "text-rose-200",
      badge: "bg-rose-400/20 text-rose-100",
      card: "border-rose-300/24 bg-rose-400/8"
    };
  }
  if (weekend.yes + weekend.maybe >= 3) {
    return {
      emoji: "😬",
      copy: "Nivel de consenso alto",
      text: "text-amber-200",
      badge: "bg-amber-300/18 text-amber-100",
      card: "border-amber-300/26 bg-amber-300/8"
    };
  }
  return {
    emoji: "✨",
    copy: "A negociar",
    text: "text-[#4DA3FF]",
    badge: "bg-[#4DA3FF]/18 text-blue-100",
    card: "border-[#4DA3FF]/24 bg-[#4DA3FF]/8"
  };
}
