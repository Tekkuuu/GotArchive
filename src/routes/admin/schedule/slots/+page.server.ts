import type { PageServerLoad } from './$types';
import { db, schema, eq, asc } from '$lib/server/db';
import type { SlotAnimeRow } from '$lib/components/schedule/slot/SlotCard.svelte';

export const load: PageServerLoad = async () => {
	const [slotRows, slotAnimeRows, slotPlatformRows, anime, platforms, logoIcons] =
		await Promise.all([
			db
				.select()
				.from(schema.scheduleSlot)
				.orderBy(asc(schema.scheduleSlot.dayOfWeek), asc(schema.scheduleSlot.time)),
			db
				.select({
					scheduleSlotId: schema.scheduleSlotAnime.scheduleSlotId,
					animeId: schema.scheduleSlotAnime.animeId,
					episodeCount: schema.scheduleSlotAnime.episodeCount,
					position: schema.scheduleSlotAnime.position,
					titleEnglish: schema.anime.titleEnglish,
					titleRomaji: schema.anime.titleRomaji,
					titleNative: schema.anime.titleNative,
					shortTitle: schema.anime.shortTitle
				})
				.from(schema.scheduleSlotAnime)
				.innerJoin(schema.anime, eq(schema.scheduleSlotAnime.animeId, schema.anime.animeId))
				.orderBy(asc(schema.scheduleSlotAnime.position)),
			db
				.select({
					scheduleSlotId: schema.scheduleSlotPlatform.scheduleSlotId,
					name: schema.platform.name
				})
				.from(schema.scheduleSlotPlatform)
				.innerJoin(
					schema.platform,
					eq(schema.scheduleSlotPlatform.platformId, schema.platform.platformId)
				)
				.orderBy(asc(schema.platform.name)),
			db.select().from(schema.anime).orderBy(asc(schema.anime.titleNative)),
			db.select().from(schema.platform).orderBy(asc(schema.platform.name)),
			db.select().from(schema.logoIcon).orderBy(asc(schema.logoIcon.name))
		]);

	const animeBySlot = new Map<string, SlotAnimeRow[]>();
	for (const row of slotAnimeRows) {
		const list = animeBySlot.get(row.scheduleSlotId) ?? [];
		list.push({
			animeId: row.animeId,
			episodeCount: row.episodeCount,
			position: row.position,
			titleEnglish: row.titleEnglish,
			titleRomaji: row.titleRomaji,
			titleNative: row.titleNative,
			shortTitle: row.shortTitle
		});
		animeBySlot.set(row.scheduleSlotId, list);
	}

	const platformsBySlot = new Map<string, string[]>();
	for (const row of slotPlatformRows) {
		const list = platformsBySlot.get(row.scheduleSlotId) ?? [];
		list.push(row.name);
		platformsBySlot.set(row.scheduleSlotId, list);
	}

	const slots = slotRows.map((slot) => ({
		slot,
		anime: animeBySlot.get(slot.scheduleSlotId) ?? [],
		platforms: platformsBySlot.get(slot.scheduleSlotId) ?? []
	}));

	return {
		slots,
		anime,
		platforms,
		logoIcons
	};
};
