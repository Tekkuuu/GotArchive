import { z } from 'zod/v4';
import {
	ENTRY_TYPE_VALUES,
	FORMAT_VALUES,
	MENTION_TYPE_VALUES,
	SCHEDULE_ENTRY_TYPES,
	SEASON_VALUES
} from '$lib/enums';

export * from '$lib/enums';

export const formatEnum = z.enum(FORMAT_VALUES);
export const seasonEnum = z.enum(SEASON_VALUES);
export const entryTypeEnum = z.enum(ENTRY_TYPE_VALUES);
export const mentionTypeEnum = z.enum(MENTION_TYPE_VALUES);
export const httpUrl = z.url({ protocol: /^https?$/ });
export const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a #RRGGBB hex value');

export const WEEKDAYS = [
	{ value: 0, label: 'Monday' },
	{ value: 1, label: 'Tuesday' },
	{ value: 2, label: 'Wednesday' },
	{ value: 3, label: 'Thursday' },
	{ value: 4, label: 'Friday' },
	{ value: 5, label: 'Saturday' },
	{ value: 6, label: 'Sunday' }
] as const;

/** Monday-first labels. */
export const DAY_NAMES = WEEKDAYS.map((day) => day.label);

/** ISO day indices. */
export const ALL_WEEKDAYS = WEEKDAYS.map((day) => day.value);

/** Badge class per type. */
export const ENTRY_TYPE_BADGE: Record<string, string> = Object.fromEntries(
	SCHEDULE_ENTRY_TYPES.map((entry) => [entry.value, entry.badge])
);

/** Hex colour per type. */
export const ENTRY_TYPE_COLOR: Record<string, string> = Object.fromEntries(
	SCHEDULE_ENTRY_TYPES.map((entry) => [entry.value, entry.color])
);

function entryTypeDefinition(type: string) {
	return SCHEDULE_ENTRY_TYPES.find((entry) => entry.value === type);
}

/**
 * Badge class for type.
 * @param type - Entry type.
 * @returns Class.
 */
export function entryTypeBadge(type: string): string {
	return entryTypeDefinition(type)?.badge ?? ENTRY_TYPE_BADGE.misc;
}

/**
 * Hex colour for type.
 * @param type - Entry type.
 * @returns Colour.
 */
export function entryTypeColor(type: string): string {
	return entryTypeDefinition(type)?.color ?? ENTRY_TYPE_COLOR.misc;
}

/**
 * Human-readable label for a type.
 * @param type - Entry type.
 * @returns Label.
 */
export function entryTypeLabel(type: string): string {
	return entryTypeDefinition(type)?.label ?? type;
}

/**
 * Contrasting foreground colour for a type's hex colour.
 * @param type - Entry type.
 * @returns Hex colour, dark or white.
 */
export function entryTypeTextColor(type: string): string {
	const hex = entryTypeColor(type);
	const r = parseInt(hex.slice(1, 3), 16);
	const g = parseInt(hex.slice(3, 5), 16);
	const b = parseInt(hex.slice(5, 7), 16);
	const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
	return luminance > 0.6 ? '#1f2937' : '#ffffff';
}
