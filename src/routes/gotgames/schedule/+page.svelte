<script lang="ts">
	import type { PageProps } from './$types';
	import type { SchedulePageData } from './types';
	import { ChevronLeft, ChevronRight, Calendar, Info, X, ImageOff, Clock } from 'lucide-svelte';
	import { addWeeks, subWeeks, getISOWeek, getISOWeekYear } from 'date-fns';
	import { onMount } from 'svelte';
	import { formatTime, getLogoUrl, formatAnimeSeasonDisplay } from './util';
	import { WEEKDAYS, entryTypeLabel } from '$lib/schemas';
	import { compareScheduleEntriesForDay } from '$lib/util/scheduleEntry';
	import { notification } from '$lib/components/ui/toaster';
	import { PlatformBadge } from '$lib/components/anime';
	import ScheduleLogo from '$lib/components/schedule/ScheduleLogo.svelte';
	import {
		tzAbbreviation,
		groupEntriesByWeekday,
		isoWeekDateRange
	} from '$lib/api/schedule/datecode';
	import type { TimezoneAdjustedEntry } from '$lib/api/schedule/datecode';
	import { page } from '$app/state';
	import { resolveTimeZone } from '$lib/stores';

	let { data }: PageProps = $props();

	let scheduleData = $derived<SchedulePageData>({
		schedule: data.schedule,
		weekRange: data.weekRange,
		weekDateRange: data.weekDateRange,
		entries: data.entries,
		adjacentEntries: data.adjacentEntries,
		currentYear: data.currentYear,
		currentWeek: data.currentWeek
	});
	let loading = $state(false);
	let errorMessage = $state<string | null>(null);

	/** Raw `tz` query value (null = use persisted choice). */
	const tzParam = $derived(page.url.searchParams.get('tz'));

	/** Effective display zone: explicit param wins, else persisted store, else viewer zone, else UTC. */
	const timeZone = $derived(resolveTimeZone(tzParam));

	/** Active timezone label. */
	const activeTzLabel = $derived(timeZone);

	/** Short zone name for the displayed week (e.g. BST), DST-aware. */
	const tzShort = $derived.by(() => {
		const ref = new Date(`${scheduleData.weekDateRange.start}T12:00:00Z`);
		return tzAbbreviation(timeZone, ref) ?? timeZone;
	});

	const entriesByWeekday = $derived.by((): Map<number, TimezoneAdjustedEntry[]> => {
		const allEntries = [...scheduleData.entries, ...scheduleData.adjacentEntries];
		const groups = groupEntriesByWeekday(allEntries, timeZone, scheduleData.weekDateRange);

		groups.forEach((entries: TimezoneAdjustedEntry[]) => {
			entries.sort(compareScheduleEntriesForDay);
		});

		return groups;
	});

	const prevWeekTarget = $derived.by(() => {
		const ref = new Date(`${scheduleData.weekDateRange.start}T12:00:00Z`);
		const prevDate = subWeeks(ref, 1);
		return { year: getISOWeekYear(prevDate), week: getISOWeek(prevDate) };
	});

	const nextWeekTarget = $derived.by(() => {
		const ref = new Date(`${scheduleData.weekDateRange.start}T12:00:00Z`);
		const nextDate = addWeeks(ref, 1);
		return { year: getISOWeekYear(nextDate), week: getISOWeek(nextDate) };
	});

	/**
	 * Navigates to week.
	 * @param year - Year.
	 * @param week - ISO week.
	 * @param options - Navigation options.
	 */
	async function navigateToWeek(year: number, week: number, { pushHistory = true } = {}) {
		loading = true;
		errorMessage = null;

		const datecode = `${year}${week.toString().padStart(2, '0')}`;

		try {
			const response = await fetch(`/api/schedule/${datecode}`);
			const result = await response.json();

			if (result.success) {
				scheduleData = {
					...result.data,
					currentYear: year,
					currentWeek: week
				};
			} else {
				scheduleData = {
					schedule: null,
					weekRange: `Week ${week}, ${year}`,
					weekDateRange: isoWeekDateRange(year, week),
					entries: [],
					adjacentEntries: [],
					currentYear: year,
					currentWeek: week
				};
				errorMessage = `No schedule found for ${year} Week ${week}`;
			}

			if (pushHistory) {
				const nextUrl = new URL(window.location.href);
				nextUrl.searchParams.set('year', String(year));
				nextUrl.searchParams.set('week', String(week));
				history.pushState({ year, week }, '', nextUrl);
			}
		} catch (err) {
			console.error('Error fetching schedule', { error: String(err) });
			errorMessage = 'Network error while loading schedule';
			notification.error('Network error while loading schedule');
		} finally {
			loading = false;
		}
	}

	/** Navigates to previous week. */
	function goToPrevWeek() {
		navigateToWeek(prevWeekTarget.year, prevWeekTarget.week);
	}

	/** Navigates to next week. */
	function goToNextWeek() {
		navigateToWeek(nextWeekTarget.year, nextWeekTarget.week);
	}

	/** Handles browser back/forward. */
	onMount(() => {
		history.replaceState(
			{ year: scheduleData.currentYear, week: scheduleData.currentWeek },
			'',
			window.location.href
		);

		const handlePopState = (event: PopStateEvent) => {
			if (event.state?.year && event.state?.week) {
				navigateToWeek(event.state.year, event.state.week, { pushHistory: false });
			}
		};

		window.addEventListener('popstate', handlePopState);

		return () => {
			window.removeEventListener('popstate', handlePopState);
		};
	});
</script>

<svelte:head>
	<title>Schedule | G.O.T Archive</title>
	<meta name="description" content="View the current week's streaming schedule on G.O.T Archive" />
</svelte:head>

<div class="container mx-auto max-w-7xl p-2">
	<!-- Navigation -->
	<div class="mb-2 flex items-center justify-between gap-2">
		<button
			type="button"
			class="btn btn-primary btn-sm"
			onclick={goToPrevWeek}
			disabled={loading}
			aria-label="Previous week"
		>
			<ChevronLeft class="size-4" />
			<span class="hidden sm:inline">Week {prevWeekTarget.week}</span>
		</button>

		<div class="flex flex-col items-center gap-1">
			<h1 class="flex items-center gap-2 text-xl font-bold">
				<Calendar class="size-5" />
				{scheduleData.weekRange}
			</h1>
			{#if activeTzLabel}
				<p class="text-base-content/50 text-xs">Times shown in {tzShort}</p>
			{/if}
		</div>

		<button
			type="button"
			class="btn btn-primary btn-sm"
			onclick={goToNextWeek}
			disabled={loading}
			aria-label="Next week"
		>
			<span class="hidden sm:inline">Week {nextWeekTarget.week}</span>
			<ChevronRight class="size-4" />
		</button>
	</div>

	<!-- Loading -->
	{#if loading}
		<div class="flex items-center justify-center py-2">
			<span class="loading loading-spinner loading-md"></span>
		</div>
	{/if}

	<!-- Error -->
	{#if errorMessage}
		<div class="alert alert-error mb-2">
			<Info class="size-5" />
			<span>{errorMessage}</span>
		</div>
	{/if}

	<!-- Entries -->
	{#if entriesByWeekday.size === 0}
		<div
			class="rounded-box border-base-content/20 bg-base-300/30 text-base-content/60 flex items-center justify-center gap-2 border border-dashed p-2"
		>
			<Info class="size-5" />
			<span>No entries scheduled for this week</span>
		</div>
	{:else}
		<div class="space-y-2">
			{#each Array.from(entriesByWeekday.entries()).sort((a, b) => a[0] - b[0]) as [dayIndex, dayEntries]}
				<div class="card">
					<div class="card-body group gap-0 p-0">
						<!-- Weekday -->
						<div
							class={[
								'bg-primary/15 group-hover:bg-primary text-base-content',
								'rounded-box flex items-center justify-between rounded-b-none p-2',
								'transition-colors duration-150'
							]}
						>
							<span class="text-lg font-bold">{WEEKDAYS[dayIndex].label}</span>
						</div>

						<!-- List -->
						<div
							class="border-primary/15 rounded-b-box group-hover:border-primary border-2 p-2 transition-colors duration-150"
						>
							{#each dayEntries as entry (entry.scheduleEntryId)}
								{@const logoUrl = getLogoUrl(entry)}
								<div
									class={[
										'rounded-box relative flex flex-col items-center',
										'bg-primary/5 group/entry hover:bg-primary/25 border-primary/15 group-hover:border-primary transition-colors duration-150 not-last:border-b-2',
										'first:rounded-t-box last:rounded-b-box rounded-none'
									]}
								>
									<!-- Cancelled -->
									{#if entry.isCancelled}
										<div
											class="rounded-box absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 bg-black/60 transition-all duration-200 hover:bg-black/20"
										>
											<div class="text-error flex items-center justify-center gap-1 font-bold">
												<X />
												<span>Cancelled</span>
											</div>
											{#if entry.cancelledText}
												<span class="text-base-content/80 text-sm">{entry.cancelledText}</span>
											{/if}
										</div>
									{/if}

									{#if entry.type === 'nostream'}
										<!-- No Stream: logo | spacer | text -->
										<div
											class="flex w-full flex-col items-center gap-2 p-2.5 text-center sm:flex-row sm:items-center sm:gap-2 sm:p-2 sm:text-left"
										>
											<div
												class="flex aspect-[5/1] w-full max-w-60 shrink-0 items-center justify-center sm:aspect-auto sm:h-12 sm:w-60"
											>
												{#if entry.logoText || entry.logoIconSvg}
													<ScheduleLogo
														logoText={entry.logoText}
														logoIconSvg={entry.logoIconSvg}
														logoColor={entry.logoColor}
														class="aspect-[8/3] h-full sm:h-12 sm:w-32"
													/>
												{:else if logoUrl}
													<img
														src={logoUrl}
														alt={`Logo for ${entry.title}`}
														loading="lazy"
														decoding="async"
														class="max-h-full max-w-full object-contain drop-shadow-[0_0_3px_rgba(0,0,0,0.7)] drop-shadow-[0_0_3px_rgba(255,255,255,0.9)]"
													/>
												{:else}
													<ImageOff class="text-base-content/70 size-5 sm:size-6" />
												{/if}
											</div>
											<div
												class={[
													'divider divider-horizontal divider-primary/25 group-hover/entry:divider-primary',
													'm-0 hidden transition-colors duration-150 sm:flex'
												]}
											></div>
											<div class="hidden sm:block sm:w-20 sm:shrink-0" aria-hidden="true"></div>
											<div
												class={[
													'divider divider-horizontal divider-primary/25 group-hover/entry:divider-primary',
													'm-0 hidden transition-colors duration-150 sm:flex'
												]}
											></div>
											<div class="min-w-0 sm:flex-1">
												<span>{entry.title || entryTypeLabel(entry.type)}</span>
											</div>
										</div>
									{:else}
										<div
											class="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2.5 p-2.5 sm:flex sm:items-center sm:gap-2 sm:p-2"
										>
											<!-- Logo -->
											<div
												class="col-span-2 row-start-2 mx-auto flex aspect-[5/1] w-full max-w-60 items-center justify-center sm:mx-0 sm:aspect-auto sm:h-12 sm:w-60 sm:shrink-0"
											>
												{#if entry.logoText || entry.logoIconSvg}
													<ScheduleLogo
														logoText={entry.logoText}
														logoIconSvg={entry.logoIconSvg}
														logoColor={entry.logoColor}
														class="aspect-[8/3] h-full sm:h-12 sm:w-32"
													/>
												{:else if logoUrl}
													<img
														src={logoUrl}
														alt={`Logo for ${entry.title}`}
														loading="lazy"
														decoding="async"
														class="max-h-full max-w-full object-contain drop-shadow-[0_0_3px_rgba(0,0,0,0.7)] drop-shadow-[0_0_3px_rgba(255,255,255,0.9)]"
													/>
												{:else}
													<ImageOff class="text-base-content/70 size-5 sm:size-6" />
												{/if}
											</div>

											<!-- Divider: logo | time -->
											<div
												class={[
													'divider divider-horizontal divider-primary/25 group-hover/entry:divider-primary',
													'm-0 hidden transition-colors duration-150 sm:flex'
												]}
											></div>

											<!-- Time + type -->
											<div
												class="col-start-1 row-start-1 flex flex-wrap items-center gap-2 sm:w-20 sm:flex-col sm:items-center sm:justify-center sm:gap-1"
											>
												{#if entry.time}
													<div class="flex items-center justify-center gap-1 whitespace-nowrap">
														<Clock class="size-3.5 sm:size-4" />
														<span class="text-sm font-medium sm:text-base sm:font-normal">
															{formatTime(entry.time)}
														</span>
													</div>
												{/if}
												<span
													class="badge badge-primary badge-soft badge-sm font-bold whitespace-nowrap sm:hidden"
												>
													{entryTypeLabel(entry.type)}
												</span>
												<div
													class="text-primary hidden items-center justify-center font-bold whitespace-nowrap sm:flex"
												>
													{entryTypeLabel(entry.type)}
												</div>
											</div>

											<!-- Divider: type | title -->
											<div
												class={[
													'divider divider-horizontal divider-primary/25 group-hover/entry:divider-primary',
													'm-0 hidden transition-colors duration-150 sm:flex'
												]}
											></div>

											<!-- Title + description -->
											<div class="col-span-2 row-start-3 flex min-w-0 flex-col gap-0.5 sm:contents">
												<!-- Title -->
												{#if entry.animeSeasons && entry.animeSeasons.length > 0}
													<div class="flex min-w-0 flex-col gap-0 sm:shrink-0">
														{#each entry.animeSeasons.toSorted((a, b) => a.sequence - b.sequence) as animeSeason}
															<div>
																<span>
																	{#if !entry.title}
																		{formatAnimeSeasonDisplay(animeSeason)}
																	{:else}
																		{entry.title}
																	{/if}
																</span>
																<span class="text-primary font-bold">
																	E{animeSeason.episodes}
																</span>
															</div>
														{/each}
													</div>
												{:else}
													<div class="flex min-w-0 flex-col gap-0 sm:shrink-0">
														<span>{entry.title || entryTypeLabel(entry.type)}</span>
													</div>
												{/if}

												<!-- Description -->
												{#if entry.description}
													<div
														class="text-primary min-w-0 text-sm font-bold sm:flex-1 sm:text-base"
													>
														<span>{entry.description}</span>
													</div>
												{/if}
											</div>

											<!-- Platforms -->
											{#if entry.platforms && entry.platforms.length > 0}
												<div
													class="col-start-2 row-start-1 flex items-center justify-end gap-0 sm:ml-auto sm:flex-row"
												>
													{#each entry.platforms as platform, i (platform.platformId)}
														{@const isFirst = i === 0}
														{@const isLast = i === entry.platforms.length - 1}
														<a
															href={platform.url}
															target="_blank"
															rel="noopener noreferrer"
															title={platform.name}
															aria-label={platform.name}
															class={[
																'block size-8 bg-zinc-50 p-1 transition-opacity duration-150 hover:opacity-70 sm:size-9',
																isFirst && 'rounded-l-box',
																isLast && 'rounded-r-box'
															]}
														>
															<PlatformBadge
																name={platform.name}
																iconSvg={platform.iconSvg}
																iconColor={platform.iconColor}
															/>
														</a>
													{/each}
												</div>
											{/if}
										</div>
									{/if}
								</div>
							{/each}
						</div>
					</div>
				</div>
			{/each}
		</div>
	{/if}

	{#if scheduleData.schedule?.note}
		<div class="bg-primary/15 rounded-box mt-2 p-2 text-wrap whitespace-pre-wrap">
			<!-- eslint-disable-next-line svelte/no-at-html-tags -- schedule notes are admin-authored -->
			{@html scheduleData.schedule?.note}
		</div>
	{/if}
</div>
