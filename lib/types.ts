export type FriendId = "gallo" | "rusi" | "juan" | "josilo";
export type AvailabilityStatus = "yes" | "no" | "maybe";

export type Friend = {
  id: FriendId;
  name: string;
  initials: string;
  caption: string;
  badge: string;
};

export type AvailabilityRecord = {
  date: string;
  friend: FriendId;
  status: AvailabilityStatus;
  comment?: string;
  updated_at: string;
};

export const FRIENDS: Friend[] = [
  {
    id: "gallo",
    name: "Gallo",
    initials: "GA",
    caption: "Naranja titular",
    badge: "border-[#FF8A4C]/35 bg-[#FF8A4C]/90 text-white"
  },
  {
    id: "rusi",
    name: "Rusi",
    initials: "RU",
    caption: "Azul estratega",
    badge: "border-[#4DA3FF]/35 bg-[#4DA3FF]/90 text-white"
  },
  {
    id: "juan",
    name: "Juan",
    initials: "JU",
    caption: "Verde campo",
    badge: "border-[#34D399]/35 bg-[#34D399]/90 text-white"
  },
  {
    id: "josilo",
    name: "Josilo",
    initials: "JO",
    caption: "Violeta mistico",
    badge: "border-[#A78BFA]/35 bg-[#A78BFA]/90 text-white"
  }
];

export const STATUS_META: Record<
  AvailabilityStatus,
  {
    label: string;
    short: string;
    hint: string;
    icon: string;
    ring: string;
  }
> = {
  yes: {
    label: "Si, seguro puedo",
    short: "si",
    hint: "Agenda despejada. Hay olor a asado.",
    icon: "✓",
    ring: "ring-2 ring-emerald-300/60"
  },
  no: {
    label: "No, seguro que no",
    short: "no",
    hint: "Ese finde queda descartado.",
    icon: "×",
    ring: "ring-2 ring-rose-300/60"
  },
  maybe: {
    label: "No estoy seguro, pero no lo descarto",
    short: "duda",
    hint: "Hay que negociar con la vida.",
    icon: "?",
    ring: "ring-2 ring-amber-300/60"
  }
};

export const statusTone: Record<AvailabilityStatus, string> = {
  yes: "bg-emerald-400/16 text-emerald-100 border border-emerald-300/20",
  no: "bg-rose-400/16 text-rose-100 border border-rose-300/20",
  maybe: "bg-amber-300/16 text-amber-100 border border-amber-200/20"
};
