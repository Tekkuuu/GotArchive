import { schema, db, eq, and, or, inArray, asc } from '$lib/server/db';
import { desc, lt } from 'drizzle-orm';
import { startOfISOWeek, setISOWeek, setISOWeekYear } from 'date-fns';
import { parseEpisodeList } from '$lib/util/schedule/episodeProgressParser';
import {
	planWeek,
	type GeneratedEntry,
	type PlanSeason,
	type PlanSlot,
	type PreviousProgress
} from './planWeek';

export type { GeneratedEntry } from './planWeek';

export interface GenerateEntriesResult {
	entries: GeneratedEntry[];
}

/**
 * Generates entries for ISO week.
 * @param year - Year.
 * @param week - ISO week.
 * @returns Entries.
 */
export async function generateEntries(
	targetYear: number,
	targetWeek: number
): Promise<GenerateEntriesResult> {
	const [activeSlots, slotAnimeRows, slotPlatformRows] = await Promise.all([
		db
			.select()
			.from(schema.scheduleSlot)
			.where(eq(schema.scheduleSlot.isActive, true))
			.orderBy(schema.scheduleSlot.dayOfWeek, schema.scheduleSlot.time),
		db
			.select({
				scheduleSlotId: schema.scheduleSlotAnime.scheduleSlotId,
				animeId: schema.scheduleSlotAnime.animeId,
				episodeCount: schema.scheduleSlotAnime.episodeCount
			})
			.from(schema.scheduleSlotAnime)
			.innerJoin(
				schema.scheduleSlot,
				eq(schema.scheduleSlotAnime.scheduleSlotId, schema.scheduleSlot.scheduleSlotId)
			)
			.where(eq(schema.scheduleSlot.isActive, true))
			.orderBy(asc(schema.scheduleSlotAnime.position)),
		db
			.select({
				scheduleSlotId: schema.scheduleSlotPlatform.scheduleSlotId,
				platformId: schema.platform.platformId
			})
			.from(schema.scheduleSlotPlatform)
			.innerJoin(
				schema.scheduleSlot,
				eq(schema.scheduleSlotPlatform.scheduleSlotId, schema.scheduleSlot.scheduleSlotId)
			)
			.innerJoin(
				schema.platform,
				eq(schema.scheduleSlotPlatform.platformId, schema.platform.platformId)
			)
			.where(eq(schema.scheduleSlot.isActive, true))
			.orderBy(asc(schema.platform.name))
	]);

	const animeBySlot = new Map<string, Array<{ animeId: string; episodeCount: number }>>();
	for (const row of slotAnimeRows) {
		const list = animeBySlot.get(row.scheduleSlotId) ?? [];
		list.push({ animeId: row.animeId, episodeCount: row.episodeCount });
		animeBySlot.set(row.scheduleSlotId, list);
	}

	const platformsBySlot = new Map<string, string[]>();
	for (const row of slotPlatformRows) {
		const list = platformsBySlot.get(row.scheduleSlotId) ?? [];
		list.push(row.platformId);
		platformsBySlot.set(row.scheduleSlotId, list);
	}

	const animeIdsInSlots = [...new Set(slotAnimeRows.map((row) => row.animeId))];

	const animeSeasons =
		animeIdsInSlots.length > 0
			? await db
					.select()
					.from(schema.animeSeason)
					.where(inArray(schema.animeSeason.animeId, animeIdsInSlots))
			: [];

	// Starting point per anime.
	const previousProgress = new Map<string, PreviousProgress>();

	if (animeIdsInSlots.length > 0) {
		const latestEntryWeek = db.$with('latest_entry_week').as(
			db
				.selectDistinctOn([schema.animeSeason.animeId], {
					animeId: schema.animeSeason.animeId,
					scheduleId: schema.schedule.scheduleId
				})
				.from(schema.scheduleEntry)
				.innerJoin(schema.schedule, eq(schema.scheduleEntry.scheduleId, schema.schedule.scheduleId))
				.innerJoin(
					schema.scheduleEntryAnimeSeason,
					eq(schema.scheduleEntry.scheduleEntryId, schema.scheduleEntryAnimeSeason.scheduleEntryId)
				)
				.innerJoin(
					schema.animeSeason,
					eq(schema.scheduleEntryAnimeSeason.animeSeasonId, schema.animeSeason.animeSeasonId)
				)
				.where(
					and(
						inArray(schema.animeSeason.animeId, animeIdsInSlots),
						eq(schema.scheduleEntry.isCancelled, false),
						or(
							lt(schema.schedule.year, targetYear),
							and(eq(schema.schedule.year, targetYear), lt(schema.schedule.week, targetWeek))
						)
					)
				)
				.orderBy(schema.animeSeason.animeId, desc(schema.schedule.year), desc(schema.schedule.week))
		);

		const historyRows = await db
			.with(latestEntryWeek)
			.select({
				animeId: schema.animeSeason.animeId,
				sequence: schema.animeSeason.sequence,
				episodes: schema.scheduleEntryAnimeSeason.episodes
			})
			.from(latestEntryWeek)
			.innerJoin(
				schema.scheduleEntry,
				eq(schema.scheduleEntry.scheduleId, latestEntryWeek.scheduleId)
			)
			.innerJoin(
				schema.scheduleEntryAnimeSeason,
				eq(schema.scheduleEntryAnimeSeason.scheduleEntryId, schema.scheduleEntry.scheduleEntryId)
			)
			.innerJoin(
				schema.animeSeason,
				eq(schema.scheduleEntryAnimeSeason.animeSeasonId, schema.animeSeason.animeSeasonId)
			)
			.where(
				and(
					eq(schema.scheduleEntry.isCancelled, false),
					eq(schema.animeSeason.animeId, latestEntryWeek.animeId)
				)
			);

		// Winner per anime.
		const best = new Map<string, { sequence: number; maxEpisode: number }>();

		for (const row of historyRows) {
			const parsed = parseEpisodeList(row.episodes);
			const maxEpisode = parsed.length > 0 ? Math.max(...parsed) : 0;
			const current = best.get(row.animeId);

			if (
				!current ||
				row.sequence > current.sequence ||
				(row.sequence === current.sequence && maxEpisode > current.maxEpisode)
			) {
				best.set(row.animeId, { sequence: row.sequence, maxEpisode });
			}
		}

		for (const [animeId, value] of best) {
			previousProgress.set(animeId, { sequence: value.sequence, episode: value.maxEpisode + 1 });
		}
	}

	const weekStart = startOfISOWeek(setISOWeek(setISOWeekYear(new Date(), targetYear), targetWeek));

	const planSlots: PlanSlot[] = activeSlots.map((slot) => ({
		slotId: slot.scheduleSlotId,
		dayOfWeek: slot.dayOfWeek,
		time: slot.time,
		type: slot.type,
		anime: animeBySlot.get(slot.scheduleSlotId) ?? [],
		title: slot.title,
		description: slot.description,
		logoUrl: slot.logoUrl,
		logoText: slot.logoText,
		logoIconId: slot.logoIconId,
		logoColor: slot.logoColor,
		cancelledText: slot.cancelledText,
		note: slot.note,
		platforms: platformsBySlot.get(slot.scheduleSlotId) ?? []
	}));

	const planSeasons: PlanSeason[] = animeSeasons.map((season) => ({
		animeSeasonId: season.animeSeasonId,
		animeId: season.animeId,
		sequence: season.sequence,
		episodes: season.episodes,
		episodeProgress: season.episodeProgress
	}));

	return { entries: planWeek(planSlots, planSeasons, previousProgress, weekStart) };
}
