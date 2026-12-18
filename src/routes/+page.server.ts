import type { PageServerLoad } from './$types';
import { useWatchingWeek } from '$lib/hooks';
import { getScheduleByWeek } from '$lib/server/schedule/queries';
import { formatWeekDateLabels, formatWeekDates } from '$lib/util/dateUtils';
import { format, getISOWeek, getISOWeekYear } from 'date-fns';
import { logger } from '$lib/server/logger';
import type { ScheduleEntryData } from '$lib/api/schedule/datecode';

export const load: PageServerLoad = async () => {
	let watching: Awaited<ReturnType<typeof useWatchingWeek>> = [];
	let weekDates = '';
	let weekStartLabel = '';
	let weekEndLabel = '';
	let upcoming: ScheduleEntryData[] = [];
	const errors: string[] = [];

	const now = new Date();
	const year = getISOWeekYear(now);
	const week = getISOWeek(now);
	weekDates = formatWeekDates(year, week);
	const labels = formatWeekDateLabels(year, week);
	weekStartLabel = labels.start;
	weekEndLabel = labels.end;

	const datecode = `${year}${week < 10 ? '0' + week.toString() : week}`;

	const [watchingResult, scheduleResult] = await Promise.allSettled([
		useWatchingWeek(datecode),
		getScheduleByWeek(year, week, { includeAdjacent: false })
	]);

	if (watchingResult.status === 'fulfilled') {
		watching = watchingResult.value;
	} else {
		const err = watchingResult.reason;
		logger.error('Failed to fetch watching week data', {
			source: 'homePage',
			error: err instanceof Error ? err.message : String(err)
		});
		errors.push('Failed to load weekly schedule');
	}

	if (scheduleResult.status === 'fulfilled') {
		const today = format(now, 'yyyy-MM-dd');
		upcoming = (scheduleResult.value?.entries ?? [])
			.filter((entry) => !entry.isCancelled && entry.date >= today)
			.sort((a, b) => `${a.date}${a.time ?? ''}`.localeCompare(`${b.date}${b.time ?? ''}`))
			.slice(0, 3);
	} else {
		const err = scheduleResult.reason;
		logger.error('Failed to fetch upcoming entries', {
			source: 'homePage',
			error: err instanceof Error ? err.message : String(err)
		});
		errors.push('Failed to load upcoming streams');
	}

	return { watching, weekDates, weekStartLabel, weekEndLabel, upcoming, errors };
};
