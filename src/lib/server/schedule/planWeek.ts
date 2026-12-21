import { addDays, format } from 'date-fns';
import type { EntryType } from '$lib/schemas';

export interface GeneratedEntry {
	type: EntryType;
	date: string;
	time: string | null;
	note: string | null;
	logoUrl: string | null;
	logoText: string | null;
	logoIconId: string | null;
	logoColor: string | null;
	title: string | null;
	description: string | null;
	cancelledText: string | null;
	isCancelled: boolean;
	anime: Array<{ animeSeasonId: string; episodes: string }> | null;
	platforms: string[] | null;
	slotId: string;
}

export interface PlanSlotAnime {
	animeId: string;
	episodeCount: number;
}

export interface PlanSlot {
	slotId: string;
	dayOfWeek: number;
	time: string | null;
	type: EntryType | null;
	anime: PlanSlotAnime[];
	title: string | null;
	description: string | null;
	logoUrl: string | null;
	logoText?: string | null;
	logoIconId?: string | null;
	logoColor?: string | null;
	cancelledText: string | null;
	note: string | null;
	platforms: string[];
}

export interface PlanSeason {
	animeSeasonId: string;
	animeId: string;
	sequence: number;
	episodes: number | null;
	episodeProgress: number;
}

export interface PreviousProgress {
	sequence: number;
	episode: number;
}

/**
 * Plans concrete entries for ISO week.
 * @param slots - Active slots.
 * @param seasons - Anime seasons.
 * @param previousProgress - Start points.
 * @returns Entries.
 */
export function planWeek(
	slots: PlanSlot[],
	seasons: PlanSeason[],
	previousProgress: Map<string, PreviousProgress>,
	weekStart: Date
): GeneratedEntry[] {
	const sortedSlots = slots.slice().sort((a, b) => {
		if (a.dayOfWeek !== b.dayOfWeek) return a.dayOfWeek - b.dayOfWeek;
		if (a.time && b.time) return a.time.localeCompare(b.time);
		return 0;
	});

	const animeProgress = new Map<string, PreviousProgress>();
	const entries: GeneratedEntry[] = [];

	for (const slot of sortedSlots) {
		const dateStr = format(addDays(weekStart, slot.dayOfWeek), 'yyyy-MM-dd');
		const platforms = slot.platforms.length > 0 ? slot.platforms : null;

		if (slot.type === 'anime' && slot.anime.length > 0) {
			const animeSeasonEntries: Array<{ animeSeasonId: string; episodes: string }> = [];

			for (const slotAnime of slot.anime) {
				const { animeId, episodeCount } = slotAnime;
				const seasonsForAnime = seasons.filter((s) => s.animeId === animeId);

				// Bootstrap start point.
				if (!animeProgress.has(animeId)) {
					let sequence: number;
					let episode: number;

					const previous = previousProgress.get(animeId);
					if (previous) {
						({ sequence, episode } = previous);
					} else {
						const latestSeason = seasonsForAnime.slice().sort((a, b) => b.sequence - a.sequence)[0];
						if (latestSeason) {
							sequence = latestSeason.sequence;
							episode = (latestSeason.episodeProgress || 0) + 1;
						} else {
							sequence = 1;
							episode = 1;
						}
					}

					// Advance past finished seasons; skip if no remaining season exists.
					let startSeason = seasonsForAnime.find((s) => s.sequence === sequence);
					while (
						startSeason &&
						(startSeason.episodes ?? 0) > 0 &&
						episode > startSeason.episodes!
					) {
						sequence++;
						episode = 1;
						startSeason = seasonsForAnime.find((s) => s.sequence === sequence);
					}

					const seasonMaxEpisodes = startSeason?.episodes ?? 0;
					if (!startSeason || seasonMaxEpisodes === 0 || episode > seasonMaxEpisodes) {
						continue;
					}

					animeProgress.set(animeId, { sequence, episode });
				}

				const currentProgress = animeProgress.get(animeId)!;
				const epCount = episodeCount || 1;

				// May span seasons.
				let remainingEpisodes = epCount;
				let currentEpisode = currentProgress.episode;
				let currentSeq = currentProgress.sequence;

				while (remainingEpisodes > 0) {
					const currentSeason = seasonsForAnime.find((s) => s.sequence === currentSeq);
					if (!currentSeason) break;

					const seasonMaxEpisodes = currentSeason.episodes || 1;
					const episodesInCurrentSeason = Math.min(
						remainingEpisodes,
						seasonMaxEpisodes - currentEpisode + 1
					);

					if (episodesInCurrentSeason > 0) {
						const episodeStart = currentEpisode;
						const episodeEnd = currentEpisode + episodesInCurrentSeason - 1;

						animeSeasonEntries.push({
							animeSeasonId: currentSeason.animeSeasonId,
							episodes:
								episodeStart === episodeEnd ? `${episodeStart}` : `${episodeStart}-${episodeEnd}`
						});

						remainingEpisodes -= episodesInCurrentSeason;

						if (episodeEnd >= seasonMaxEpisodes) {
							currentSeq++;
							currentEpisode = 1;
						} else {
							currentEpisode = episodeEnd + 1;
						}
					} else {
						currentSeq++;
						currentEpisode = 1;
					}
				}

				currentProgress.sequence = currentSeq;
				currentProgress.episode = currentEpisode;
			}

			// Skip ended anime.
			if (animeSeasonEntries.length === 0) continue;

			entries.push({
				type: 'anime',
				date: dateStr,
				time: slot.time,
				note: slot.note,
				logoUrl: slot.logoUrl,
				logoText: slot.logoText ?? null,
				logoIconId: slot.logoIconId ?? null,
				logoColor: slot.logoColor ?? null,
				title: slot.title,
				description: slot.description,
				cancelledText: slot.cancelledText,
				isCancelled: false,
				anime: animeSeasonEntries,
				platforms,
				slotId: slot.slotId
			});
		} else {
			entries.push({
				type: slot.type ?? 'misc',
				date: dateStr,
				time: slot.time,
				note: slot.note,
				logoUrl: slot.logoUrl,
				logoText: slot.logoText ?? null,
				logoIconId: slot.logoIconId ?? null,
				logoColor: slot.logoColor ?? null,
				title: slot.title,
				description: slot.description,
				cancelledText: slot.cancelledText,
				isCancelled: false,
				anime: null,
				platforms,
				slotId: slot.slotId
			});
		}
	}

	return entries;
}
