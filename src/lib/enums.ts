export const FORMAT_VALUES = ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC"] as const;

export type Format = (typeof FORMAT_VALUES)[number];

export const SEASON_VALUES = ["WINTER", "SPRING", "SUMMER", "FALL"] as const;

export type Season = (typeof SEASON_VALUES)[number];

export const SCHEDULE_ENTRY_TYPES = [
  { value: "anime", label: "Anime", badge: "badge-primary", color: "#3b82f6" },
  { value: "hololive", label: "Hololive", badge: "badge-secondary", color: "#60a5fa" },
  { value: "game", label: "Game", badge: "badge-accent", color: "#8b5cf6" },
  { value: "event", label: "Event", badge: "badge-info", color: "#ec4899" },
  { value: "sponsored", label: "Sponsored", badge: "badge-warning", color: "#f59e0b" },
  { value: "misc", label: "Misc", badge: "badge-ghost", color: "#6b7280" },
  { value: "nostream", label: "No Stream", badge: "badge-neutral", color: "#ffffff" },
] as const;

export type EntryType = (typeof SCHEDULE_ENTRY_TYPES)[number]["value"];

export const ENTRY_TYPE_VALUES = SCHEDULE_ENTRY_TYPES.map((entry) => entry.value) as [
  EntryType,
  ...EntryType[],
];

export const MENTION_TYPES = [
  { value: "none", label: "No ping" },
  { value: "everyone", label: "@everyone" },
  { value: "role", label: "Role" },
] as const;

export type MentionType = (typeof MENTION_TYPES)[number]["value"];

export const MENTION_TYPE_VALUES = MENTION_TYPES.map((entry) => entry.value) as [
  MentionType,
  ...MentionType[],
];

export const USER_ROLE_DEFINITIONS = [
  { value: "user", staff: false },
  { value: "moderator", staff: true },
  { value: "admin", staff: true },
] as const;

export type UserRole = (typeof USER_ROLE_DEFINITIONS)[number]["value"];

export const USER_ROLE_VALUES = USER_ROLE_DEFINITIONS.map((entry) => entry.value) as [
  UserRole,
  ...UserRole[],
];

/**
 * Whether a role grants staff access.
 * @param role - User role.
 * @returns True for admin/moderator.
 */
export function isStaffRole(role: string | null | undefined): boolean {
  return USER_ROLE_DEFINITIONS.some((entry) => entry.value === role && entry.staff);
}
