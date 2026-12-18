import { fetchGraphQL } from './client';
import * as u from './util';
import * as z from 'zod';
import { AppError, ERROR_CODES } from '$lib/errors';
import { addDays } from 'date-fns';
import type { Anime, AnimeSeason, CoverImage } from './types';

/** AniList API operations. */

export async function fetchAnime(id: number): Promise<Anime> {
	if (!z.number().int().positive().safeParse(id).success) {
		throw new AppError(ERROR_CODES.anilist.INVALID_ID);
	}

	const response = await fetchGraphQL<{ Media: Anime }>(
		`query ($id: Int) { Media(id: $id, type: ANIME) { id title { native romaji english } genres } }`,
		{ id }
	);

	return response.Media;
}

export async function fetchAnimeSeason(id: number): Promise<AnimeSeason> {
	if (!Number.isInteger(id) || id <= 0) throw new AppError(ERROR_CODES.anilist.INVALID_ID);

	const response = await fetchGraphQL<{ Media: AnimeSeason }>(
		`query ($id: Int) { 
      Media(id: $id, type: ANIME) { 
        id 
        idMal
        title { native romaji english } 
        format 
        season 
        seasonYear 
        episodes 
        siteUrl 
      } 
    }`,
		{ id }
	);

	return response.Media;
}

export async function fetchAnimeImages(ids: number[]): Promise<CoverImage[]> {
	if (ids.length === 0) return [];

	if (ids.some((id) => !Number.isInteger(id) || id <= 0)) {
		throw new AppError(ERROR_CODES.anilist.INVALID_ID, {
			context: { reason: 'One or more IDs provided were invalid.' }
		});
	}

	const uniqueIds = Array.from(new Set(ids));
	const results: Omit<CoverImage, 'expDate'>[] = [];
	let page = 1;
	let hasNextPage = true;

	while (hasNextPage) {
		const { query, variables } = u.anilistImageQueryBuilder(uniqueIds, page);
		const response = await fetchGraphQL<{
			Page?: {
				pageInfo?: { hasNextPage?: boolean | null } | null;
				media?: Array<Omit<CoverImage, 'expDate'> | null> | null;
			} | null;
		}>(query, variables);

		const media = response?.Page?.media ?? [];
		for (const item of media) {
			if (item) results.push(item);
		}

		hasNextPage = Boolean(response?.Page?.pageInfo?.hasNextPage);
		page += 1;
	}

	const expDate = addDays(new Date(), 7);
	return results.map((item) => ({ ...item, expDate }));
}

export const services = {
	fetchAnime,
	fetchAnimeSeason,
	fetchAnimeImages
};
