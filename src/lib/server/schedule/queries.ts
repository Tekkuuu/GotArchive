import { schema, db, eq, and, sql, asc } from '$lib/server/db';
import { formatWeekRange } from '$lib/util/dateUtils';
import {
	sanitizeHexColor,
	sanitizeIconSvg,
	sanitizeLogoSvg,
	sanitizeNote
} from '$lib/server/util/sanitizeHtml';
import { bbcodeToHtml } from '$lib/util/bbcode';
import { AppError, ERROR_CODES } from '$lib/errors';
import { parseISO, isValid, addWeeks, subWeeks, getISOWeek, getISOWeekYear } from 'date-fns';
import { isoWeekDateRange } from '$lib/api/schedule/timezone';
import type {
	ScheduleData,
	ScheduleEntryData,
	ScheduleAnimeSeasonInfo,
	SchedulePlatformInfo
} from '$lib/api/schedule/datecode';

/**
 * Fetches entries for schedule id.
 * @param scheduleId - Schedule id.
 * @returns Entries.
 */
export async function fetchEntriesForSchedule(scheduleId: string): Promise<ScheduleEntryData[]> {
	const entryAnime = db.$with('entry_anime').as(
		db
			.select({
				scheduleEntryId: schema.scheduleEntry.scheduleEntryId,
				animeSeasons: sql<Array<{
					animeSeasonId: string;
					sequence: number;
					episodes: string;
					format: string;
					season: string | null;
					year: number | null;
					titleNative: string;
					titleRomaji: string | null;
					titleEnglish: string | null;
					shortTitle: string | null;
					animeId: string;
					animeTitleNative: string;
					animeTitleRomaji: string | null;
					animeTitleEnglish: string | null;
					animeShortTitle: string | null;
					animeLogoUrl: string | null;
				}> | null>`json_agg(
          json_build_object(
            'animeSeasonId', ${schema.scheduleEntryAnimeSeason.animeSeasonId},
            'sequence', ${schema.animeSeason.sequence},
            'episodes', ${schema.scheduleEntryAnimeSeason.episodes},
            'format', ${schema.animeSeason.format},
            'season', ${schema.animeSeason.season},
            'year', ${schema.animeSeason.year},
            'titleNative', ${schema.animeSeason.titleNative},
            'titleRomaji', ${schema.animeSeason.titleRomaji},
            'titleEnglish', ${schema.animeSeason.titleEnglish},
            'shortTitle', ${schema.animeSeason.shortTitle},
            'animeId', ${schema.anime.animeId},
            'animeTitleNative', ${schema.anime.titleNative},
            'animeTitleRomaji', ${schema.anime.titleRomaji},
            'animeTitleEnglish', ${schema.anime.titleEnglish},
            'animeShortTitle', ${schema.anime.shortTitle},
            'animeLogoUrl', ${schema.anime.logoUrl}
          )
          ORDER BY ${schema.scheduleEntryAnimeSeason.animeSeasonId}
        ) FILTER (WHERE ${schema.scheduleEntryAnimeSeason.animeSeasonId} IS NOT NULL)`.as(
					'animeSeasons'
				)
			})
			.from(schema.scheduleEntry)
			.leftJoin(
				schema.scheduleEntryAnimeSeason,
				eq(schema.scheduleEntry.scheduleEntryId, schema.scheduleEntryAnimeSeason.scheduleEntryId)
			)
			.leftJoin(
				schema.animeSeason,
				eq(schema.scheduleEntryAnimeSeason.animeSeasonId, schema.animeSeason.animeSeasonId)
			)
			.leftJoin(schema.anime, eq(schema.animeSeason.animeId, schema.anime.animeId))
			.where(eq(schema.scheduleEntry.scheduleId, scheduleId))
			.groupBy(schema.scheduleEntry.scheduleEntryId)
	);

	const entryPlatforms = db.$with('entry_platforms').as(
		db
			.select({
				scheduleEntryId: schema.scheduleEntry.scheduleEntryId,
				platforms: sql<Array<{
					platformId: string;
					name: string;
					url: string;
					iconSvg: string | null;
					iconColor: string | null;
				}> | null>`json_agg(
          json_build_object(
            'platformId', ${schema.platform.platformId},
            'name', ${schema.platform.name},
            'url', ${schema.platform.url},
            'iconSvg', ${schema.platform.iconSvg},
            'iconColor', ${schema.platform.iconColor}
          )
          ORDER BY ${schema.platform.name}
        ) FILTER (WHERE ${schema.platform.platformId} IS NOT NULL)`.as('platforms')
			})
			.from(schema.scheduleEntry)
			.leftJoin(
				schema.scheduleEntryPlatform,
				eq(schema.scheduleEntry.scheduleEntryId, schema.scheduleEntryPlatform.scheduleEntryId)
			)
			.leftJoin(
				schema.platform,
				eq(schema.scheduleEntryPlatform.platformId, schema.platform.platformId)
			)
			.where(eq(schema.scheduleEntry.scheduleId, scheduleId))
			.groupBy(schema.scheduleEntry.scheduleEntryId)
	);

	const rows = await db
		.with(entryAnime, entryPlatforms)
		.select({
			entry: schema.scheduleEntry,
			logoIcon: schema.logoIcon,
			animeSeasons: entryAnime.animeSeasons,
			platforms: entryPlatforms.platforms
		})
		.from(schema.scheduleEntry)
		.leftJoin(schema.logoIcon, eq(schema.scheduleEntry.logoIconId, schema.logoIcon.logoIconId))
		.leftJoin(entryAnime, eq(schema.scheduleEntry.scheduleEntryId, entryAnime.scheduleEntryId))
		.leftJoin(
			entryPlatforms,
			eq(schema.scheduleEntry.scheduleEntryId, entryPlatforms.scheduleEntryId)
		)
		.where(eq(schema.scheduleEntry.scheduleId, scheduleId))
		.orderBy(asc(schema.scheduleEntry.date), asc(schema.scheduleEntry.time));

	return rows.map((entryData) => {
		const entry = entryData.entry;
		const date = parseISO(entry.date);
		if (!isValid(date)) {
			throw new AppError(ERROR_CODES.schedule.INVALID_DATE, {
				context: { scheduleEntryId: entry.scheduleEntryId, date: entry.date }
			});
		}
		const dayOfWeek = date.getDay();
		const adjustedDay = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

		const animeSeasons: ScheduleAnimeSeasonInfo[] =
			entryData.animeSeasons?.map((as) => ({
				animeSeasonId: as.animeSeasonId,
				sequence: as.sequence,
				episodes: as.episodes,
				anime: {
					animeId: as.animeId,
					titleNative: as.animeTitleNative,
					titleRomaji: as.animeTitleRomaji,
					titleEnglish: as.animeTitleEnglish,
					shortTitle: as.animeShortTitle,
					logoUrl: as.animeLogoUrl
				},
				format: as.format,
				season: as.season,
				year: as.year,
				titleNative: as.titleNative,
				titleRomaji: as.titleRomaji,
				titleEnglish: as.titleEnglish,
				shortTitle: as.shortTitle
			})) || [];

		const platforms: SchedulePlatformInfo[] =
			entryData.platforms?.map((p) => ({
				platformId: p.platformId,
				name: p.name,
				url: p.url,
				iconSvg: sanitizeIconSvg(p.iconSvg),
				iconColor: sanitizeHexColor(p.iconColor)
			})) || [];

		return {
			scheduleEntryId: entry.scheduleEntryId,
			date: entry.date,
			dayOfWeek: adjustedDay,
			time: entry.time,
			type: entry.type,
			title: entry.title,
			description: entry.description,
			logoUrl: entry.logoUrl,
			logoText: entry.logoText,
			logoIconId: entry.logoIconId,
			logoIconSvg: sanitizeLogoSvg(entryData.logoIcon?.svg),
			logoColor: sanitizeHexColor(entry.logoColor ?? entryData.logoIcon?.defaultColor),
			note: entry.note,
			isCancelled: entry.isCancelled,
			cancelledText: entry.cancelledText,
			animeSeasons,
			platforms
		};
	});
}

/**
 * Fetches entries by ISO week.
 * @param year - Year.
 * @param week - ISO week.
 * @returns Entries.
 */
async function fetchEntriesByWeek(year: number, week: number): Promise<ScheduleEntryData[]> {
	const [scheduleData] = await db
		.select({ scheduleId: schema.schedule.scheduleId })
		.from(schema.schedule)
		.where(
			and(
				eq(schema.schedule.year, year),
				eq(schema.schedule.week, week),
				eq(schema.schedule.preview, false)
			)
		)
		.limit(1);

	if (!scheduleData) return [];
	return fetchEntriesForSchedule(scheduleData.scheduleId);
}

/**
 * Fetches schedule by ISO week.
 * @param year - Year.
 * @param week - ISO week.
 * @returns Schedule or null.
 */
export async function getScheduleByWeek(
	year: number,
	week: number,
	{ includeAdjacent = true }: { includeAdjacent?: boolean } = {}
): Promise<ScheduleData | null> {
	const [scheduleData] = await db
		.select()
		.from(schema.schedule)
		.where(
			and(
				eq(schema.schedule.year, year),
				eq(schema.schedule.week, week),
				eq(schema.schedule.preview, false)
			)
		)
		.limit(1);

	if (!scheduleData) {
		return null;
	}

	let currentEntries: ScheduleEntryData[];
	let adjacentEntries: ScheduleEntryData[] = [];

	if (includeAdjacent) {
		const anchorDate = new Date(Date.UTC(year, 0, 4));
		const anchorDowISO = (anchorDate.getUTCDay() + 6) % 7;
		const week1Mon = new Date(anchorDate.getTime() - anchorDowISO * 86_400_000);
		const weekMon = new Date(week1Mon.getTime() + (week - 1) * 7 * 86_400_000);

		const prevWeekDate = subWeeks(weekMon, 1);
		const nextWeekDate = addWeeks(weekMon, 1);

		const [current, prevEntries, nextEntries] = await Promise.all([
			fetchEntriesForSchedule(scheduleData.scheduleId),
			fetchEntriesByWeek(getISOWeekYear(prevWeekDate), getISOWeek(prevWeekDate)),
			fetchEntriesByWeek(getISOWeekYear(nextWeekDate), getISOWeek(nextWeekDate))
		]);
		currentEntries = current;
		adjacentEntries = [...prevEntries, ...nextEntries];
	} else {
		currentEntries = await fetchEntriesForSchedule(scheduleData.scheduleId);
	}

	return {
		schedule: {
			scheduleId: scheduleData.scheduleId,
			year: scheduleData.year,
			week: scheduleData.week,
			note: sanitizeNote(bbcodeToHtml(scheduleData.note)),
			preview: scheduleData.preview
		},
		weekRange: formatWeekRange(scheduleData.year, scheduleData.week),
		weekDateRange: isoWeekDateRange(year, week),
		entries: currentEntries,
		adjacentEntries
	};
}

/** Parses YYYYWW datecode. @param datecode - Datecode. @returns Year/week or null. */
export function parseDatecode(datecode: string): { year: number; week: number } | null {
	if (!datecode || datecode.length !== 6) return null;
	const year = parseInt(datecode.slice(0, 4));
	const week = parseInt(datecode.slice(4));
	if (isNaN(year) || isNaN(week) || week < 1 || week > 53) return null;
	return { year, week };
}
