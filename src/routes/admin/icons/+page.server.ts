import type { PageServerLoad } from './$types';
import { db, schema, asc } from '$lib/server/db';

export const load: PageServerLoad = async () => {
	const icons = await db.select().from(schema.logoIcon).orderBy(asc(schema.logoIcon.name));
	return { icons };
};
