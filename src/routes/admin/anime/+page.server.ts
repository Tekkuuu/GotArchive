import type { PageServerLoad } from './$types';
import {
	db,
	schema,
	type AnimeLink,
	type AnimeSeason,
	type AnimeSeasonMetadata,
	type Genre
} from '$lib/server/db';
import { eq } from 'drizzle-orm';

type AdminSeason = AnimeSeason & Omit<AnimeSeasonMetadata, 'animeSeasonId'>;

export const load: PageServerLoad = async () => {
	const [seriesRows, genreRows, linkRows, seasonRows, genres, platforms] = await Promise.all([
		db.select().from(schema.anime),
		db
			.select({
				animeId: schema.animeGenre.animeId,
				genreId: schema.genre.genreId,
				name: schema.genre.name
			})
			.from(schema.animeGenre)
			.innerJoin(schema.genre, eq(schema.animeGenre.genreId, schema.genre.genreId)),
		db.select().from(schema.animeLink),
		db
			.select({
				season: schema.animeSeason,
				metadata: schema.animeSeasonMetadata
			})
			.from(schema.animeSeason)
			.leftJoin(
				schema.animeSeasonMetadata,
				eq(schema.animeSeason.animeSeasonId, schema.animeSeasonMetadata.animeSeasonId)
			),
		db.select().from(schema.genre),
		db.select().from(schema.platform)
	]);

	const genresByAnime = new Map<string, Genre[]>();
	for (const row of genreRows) {
		const list = genresByAnime.get(row.animeId) ?? [];
		list.push({ genreId: row.genreId, name: row.name });
		genresByAnime.set(row.animeId, list);
	}

	const linksByAnime = new Map<string, AnimeLink[]>();
	for (const row of linkRows) {
		const list = linksByAnime.get(row.animeId) ?? [];
		list.push(row);
		linksByAnime.set(row.animeId, list);
	}

	const seasonsByAnime = new Map<string, AdminSeason[]>();
	for (const { season, metadata } of seasonRows) {
		const list = seasonsByAnime.get(season.animeId) ?? [];
		list.push({
			...season,
			animeSeasonMetadataId: metadata?.animeSeasonMetadataId ?? '',
			anilistId: metadata?.anilistId ?? null,
			malId: metadata?.malId ?? null,
			note: metadata?.note ?? null
		});
		seasonsByAnime.set(season.animeId, list);
	}

	const anime = seriesRows.map((series) => ({
		series,
		genres: genresByAnime.get(series.animeId) ?? [],
		links: linksByAnime.get(series.animeId) ?? [],
		seasons: seasonsByAnime.get(series.animeId) ?? []
	}));

	return { anime, genres, platforms };
};
