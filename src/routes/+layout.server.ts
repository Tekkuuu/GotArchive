import type { LayoutServerLoad } from './$types';
import { db, schema } from '$lib/server/db';
import { asc } from 'drizzle-orm';
import { sanitizeHexColor, sanitizeIconSvg } from '$lib/server/util/sanitizeHtml';
import { logger } from '$lib/server/logger';
import type { SocialPlatform } from '$lib/components/ui/socials';

const PLATFORM_CACHE_TTL_MS = 5 * 60_000;
let cachedPlatforms: { data: SocialPlatform[]; expiresAt: number } | null = null;

async function getPlatforms(): Promise<SocialPlatform[]> {
	const now = Date.now();
	if (cachedPlatforms && now < cachedPlatforms.expiresAt) {
		return cachedPlatforms.data;
	}

	const rows = await db
		.select({
			platformId: schema.platform.platformId,
			name: schema.platform.name,
			url: schema.platform.url,
			iconSvg: schema.platform.iconSvg,
			iconColor: schema.platform.iconColor
		})
		.from(schema.platform)
		.orderBy(asc(schema.platform.name));

	const data = rows.map((row) => ({
		...row,
		iconSvg: sanitizeIconSvg(row.iconSvg),
		iconColor: sanitizeHexColor(row.iconColor)
	}));

	cachedPlatforms = { data, expiresAt: now + PLATFORM_CACHE_TTL_MS };
	return data;
}

export const load: LayoutServerLoad = async ({ locals }) => {
	// Never expose the raw session token (a bearer secret) to the client.
	const session = locals.session
		? { ...locals.session, session: { ...locals.session.session, token: undefined } }
		: null;

	let platforms: SocialPlatform[] = [];
	try {
		platforms = await getPlatforms();
	} catch (err) {
		logger.error('Failed to fetch platforms', {
			source: 'rootLayout',
			error: err instanceof Error ? err.message : String(err)
		});
	}

	return { session, platforms };
};
