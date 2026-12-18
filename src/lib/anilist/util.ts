import { compact } from 'lodash-es';

export const ANILIST_PAGE_SIZE = 50;

/**
 * Builds paginated image query and variables.
 * @param ids - Media ids.
 * @param page - Page number.
 * @returns Query string and variables.
 */
export function anilistImageQueryBuilder(ids: Array<number>, page = 1) {
	return {
		query: `query ($ids: [Int], $page: Int, $perPage: Int) {
			Page(page: $page, perPage: $perPage) {
				pageInfo {
					hasNextPage
				}
				media(id_in: $ids, type: ANIME) {
					id
					coverImage {
						extraLarge
						medium
					}
					bannerImage
				}
			}
		}`,
		variables: {
			ids,
			page,
			perPage: Math.min(ids.length, ANILIST_PAGE_SIZE)
		}
	};
}

/**
 * Extracts numeric id from URL.
 * @param url - URL string.
 * @returns Id or null.
 */
export function extractId(url: string | null): number | null {
	if (!url) return null;

	const parts = compact(url.split('/'));
	const idPart = parts.find((part) => /^\d+$/.test(part));
	const id = Number(idPart);
	return Number.isFinite(id) ? id : null;
}
