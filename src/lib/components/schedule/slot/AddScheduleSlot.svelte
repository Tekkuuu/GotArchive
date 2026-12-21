<script lang="ts">
	import type { z } from 'zod/v4';
	import { errorMessage } from '$lib/errors';
	import { AddScheduleSlotSchema, SCHEDULE_ENTRY_TYPES, WEEKDAYS } from './util';
	import type { Anime, LogoIcon, Platform } from '$lib/server/db';
	import { ArrowDown, ArrowUp, Info, Plus, Power, PowerOff, Save, X } from 'lucide-svelte';
	import { sineInOut } from 'svelte/easing';
	import { slide } from 'svelte/transition';
	import { modalUtils } from '$lib/components/util';
	import { notification } from '$lib/components/ui/toaster';
	import { invalidateAll } from '$app/navigation';
	import { createScheduleSlot } from '$lib/remote/slot.remote';
	import { getNoStreamDefaults } from '$lib/util/scheduleEntry';
	import LogoPicker from '../LogoPicker.svelte';

	type SlotForm = z.infer<typeof AddScheduleSlotSchema>;

	interface Props {
		id: string;
		data?: SlotForm | null;
		availableAnime?: Anime[];
		platforms?: Platform[];
		logoIcons?: LogoIcon[];
	}

	let { id, data, availableAnime, platforms, logoIcons = [] }: Props = $props();

	function emptySlot(): SlotForm {
		return {
			dayOfWeek: 0,
			time: null,
			type: 'misc',
			anime: [],
			title: null,
			description: null,
			logoUrl: null,
			logoText: null,
			logoIconId: null,
			logoColor: null,
			cancelledText: null,
			note: null,
			isActive: true,
			platforms: [],
			duplicateToDays: []
		};
	}

	function animeLabel(anime: Anime): string {
		return anime.titleEnglish || anime.titleRomaji || anime.titleNative;
	}

	// Remount-initialised form state; no $effect sync needed.
	// svelte-ignore state_referenced_locally
	let form = $state<SlotForm>(
		data ? { ...data, anime: data.anime.map((a) => ({ ...a })) } : emptySlot()
	);
	let animeInputValue = $state('');
	let pendingEpisodeCount = $state(1);
	let logoPickerKey = $state(0);
	// svelte-ignore state_referenced_locally
	let selectedDays = $state<number[]>(
		data ? [...new Set([data.dayOfWeek, ...data.duplicateToDays])].sort((a, b) => a - b) : [0]
	);

	function applyNoStreamDefaults() {
		const defaults = getNoStreamDefaults(logoIcons);
		form.time = defaults.time;
		form.title = defaults.title;
		form.description = defaults.description;
		form.logoUrl = defaults.logoUrl;
		form.logoText = defaults.logoText;
		form.logoIconId = defaults.logoIconId;
		form.logoColor = defaults.logoColor;
		form.note = defaults.note;
		form.cancelledText = defaults.cancelledText;
		form.anime = [];
		form.platforms = [];
		animeInputValue = '';
		pendingEpisodeCount = 1;
		logoPickerKey++;
	}

	function handleTypeChange(nextType: SlotForm['type']) {
		form.type = nextType;
		if (nextType === 'nostream') applyNoStreamDefaults();
	}

	function resolveAnimeInput(value: string): Anime | undefined {
		const trimmed = value.trim();
		if (!trimmed) return undefined;
		return availableAnime?.find((a) => animeLabel(a) === trimmed);
	}

	function addAnimeToSlot() {
		const matched = resolveAnimeInput(animeInputValue);
		if (!matched) {
			notification.error('Select a valid anime from the list');
			return;
		}
		if (form.anime.some((a) => a.animeId === matched.animeId)) {
			notification.error('This anime is already in the slot');
			return;
		}
		const count = Math.max(1, Math.floor(pendingEpisodeCount || 1));
		form.anime = [...form.anime, { animeId: matched.animeId, episodeCount: count }];
		animeInputValue = '';
		pendingEpisodeCount = 1;
	}

	function removeAnimeFromSlot(animeId: string) {
		form.anime = form.anime.filter((a) => a.animeId !== animeId);
	}

	function moveAnime(index: number, delta: -1 | 1) {
		const target = index + delta;
		if (target < 0 || target >= form.anime.length) return;
		const next = [...form.anime];
		[next[index], next[target]] = [next[target], next[index]];
		form.anime = next;
	}

	function getAnimeName(animeId: string): string {
		const found = availableAnime?.find((a) => a.animeId === animeId);
		return found ? animeLabel(found) : 'Unknown anime';
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();

		if (selectedDays.length === 0) {
			notification.error('Select at least one day of the week');
			return;
		}

		let animeToSave = form.anime;
		if (form.type === 'anime' && animeInputValue.trim()) {
			const matched = resolveAnimeInput(animeInputValue);
			if (matched && !animeToSave.some((a) => a.animeId === matched.animeId)) {
				animeToSave = [
					...animeToSave,
					{
						animeId: matched.animeId,
						episodeCount: Math.max(1, Math.floor(pendingEpisodeCount || 1))
					}
				];
			}
		}

		const [dayOfWeek, ...duplicateToDays] = selectedDays;

		try {
			await createScheduleSlot({
				...form,
				anime: form.type === 'anime' ? animeToSave : [],
				dayOfWeek,
				duplicateToDays
			});
			notification.success('Schedule slot created successfully');
			modalUtils.closeModal(id);
			await invalidateAll();
		} catch (err) {
			notification.error(errorMessage(err, 'Failed to create schedule slot'));
		}
	}
</script>

<dialog class="modal" {id}>
	<div class="modal-box bg-base-200 container">
		<form onsubmit={handleSubmit} class="space-y-4">
			<!-- Header -->
			<div class="flex items-center justify-between">
				<h2 class="text-2xl font-bold">Schedule Slot</h2>
				<button
					type="button"
					class="btn btn-ghost btn-circle btn-sm"
					onclick={() => modalUtils.closeModal(id)}
				>
					<X class="size-4" />
				</button>
			</div>

			<!-- Days -->
			<div class="card bg-base-300">
				<div class="card-body p-4">
					<h3 class="mb-1 font-bold">Days of the Week</h3>
					<p class="text-base-content/60 mb-2 text-xs">
						Select one or more days. Every selected day gets an identical slot.
					</p>
					<div class="grid grid-cols-2 gap-2 md:grid-cols-7">
						{#each WEEKDAYS as weekday}
							{@const selected = selectedDays.includes(weekday.value)}
							<button
								type="button"
								class="btn w-full {selected ? 'btn-success' : 'btn-neutral'}"
								onclick={() => {
									selectedDays = selected
										? selectedDays.filter((day) => day !== weekday.value)
										: [...selectedDays, weekday.value].sort((a, b) => a - b);
								}}
							>
								{weekday.label}
							</button>
						{/each}
					</div>
				</div>
			</div>

			<!-- Basic -->
			<div class="card bg-base-300">
				<div class="card-body p-4">
					<h3 class="mb-2 font-bold">Basic Information</h3>
					<div class="grid grid-cols-1 gap-2 md:grid-cols-2">
						<label class="input w-full">
							<span class="label">Time</span>
							<input
								type="time"
								bind:value={() => form.time ?? '', (v) => (form.time = v === '' ? null : v)}
							/>
						</label>
						<label class="select w-full">
							<span class="label">Type</span>
							<select
								value={form.type ?? ''}
								onchange={(e) => handleTypeChange(e.currentTarget.value as SlotForm['type'])}
							>
								{#each SCHEDULE_ENTRY_TYPES as type}
									<option value={type.value}>{type.label}</option>
								{/each}
							</select>
						</label>
					</div>
				</div>
			</div>

			<!-- Content -->
			{#if form.type === 'anime'}
				<div
					class="card bg-base-300"
					transition:slide={{ axis: 'y', duration: 150, easing: sineInOut }}
				>
					<div class="card-body p-4">
						<h3 class="mb-2 font-bold">Anime Information</h3>
						<div class="flex flex-col gap-2 sm:flex-row">
							<label class="input flex-1">
								<datalist id={`${id}-anime-list`}>
									{#each availableAnime ?? [] as anime (anime.animeId)}
										<option value={animeLabel(anime)}></option>
									{/each}
								</datalist>
								<span class="label">Anime</span>
								<input type="text" list={`${id}-anime-list`} bind:value={animeInputValue} />
							</label>
							<label class="input sm:w-32">
								<span class="label">Eps</span>
								<input type="number" min="1" bind:value={pendingEpisodeCount} />
							</label>
							<button type="button" class="btn btn-primary" onclick={addAnimeToSlot}>
								<Plus class="size-4" />
								Add
							</button>
						</div>

						{#if form.anime.length > 0}
							<div class="flex flex-col gap-2">
								{#each form.anime as item, i (item.animeId)}
									<div
										class="bg-base-200 rounded-box flex flex-wrap items-center justify-between gap-2 p-2"
									>
										<span class="min-w-0 flex-1 truncate text-sm font-medium">
											{getAnimeName(item.animeId)}
										</span>
										<div class="flex items-center gap-1">
											<label class="input input-sm w-32">
												<span class="label text-xs">Eps</span>
												<input
													type="number"
													min="1"
													class="w-full min-w-10"
													value={item.episodeCount}
													oninput={(e) => {
														const val = Math.max(1, Math.floor(Number(e.currentTarget.value) || 1));
														form.anime[i].episodeCount = val;
													}}
												/>
											</label>
											<button
												type="button"
												class="btn btn-ghost btn-xs btn-square"
												disabled={i === 0}
												onclick={() => moveAnime(i, -1)}
												aria-label="Move anime up"
											>
												<ArrowUp class="size-3.5" />
											</button>
											<button
												type="button"
												class="btn btn-ghost btn-xs btn-square"
												disabled={i === form.anime.length - 1}
												onclick={() => moveAnime(i, 1)}
												aria-label="Move anime down"
											>
												<ArrowDown class="size-3.5" />
											</button>
											<button
												type="button"
												class="btn btn-ghost btn-xs btn-square hover:bg-error/50"
												onclick={() => removeAnimeFromSlot(item.animeId)}
												aria-label="Remove anime"
											>
												<X class="size-3.5" />
											</button>
										</div>
									</div>
								{/each}
							</div>
						{/if}

						<label class="input w-full">
							<span class="label">Title</span>
							<input
								type="text"
								bind:value={() => form.title ?? '', (v) => (form.title = v === '' ? null : v)}
								placeholder="Override"
							/>
						</label>
						<label class="input w-full">
							<span class="label">Description</span>
							<input
								class="w-full"
								bind:value={
									() => form.description ?? '', (v) => (form.description = v === '' ? null : v)
								}
								placeholder="Override"
							/>
						</label>
						<LogoPicker
							bind:logoUrl={form.logoUrl}
							bind:logoText={form.logoText}
							bind:logoIconId={form.logoIconId}
							bind:logoColor={form.logoColor}
							icons={logoIcons}
							urlPlaceholder="Override"
						/>
					</div>
				</div>
			{:else}
				<!-- Content -->
				<div
					class="card bg-base-300"
					transition:slide={{ axis: 'y', duration: 150, easing: sineInOut }}
				>
					<div class="card-body p-4">
						<h3 class="mb-2 font-bold">Content Details</h3>
						<div class="grid grid-cols-1 gap-2">
							<label class="input w-full">
								<span class="label">Title <span class="text-error">*</span></span>
								<input
									type="text"
									bind:value={() => form.title ?? '', (v) => (form.title = v === '' ? null : v)}
									placeholder="Content title"
									required
								/>
							</label>
							<label class="input w-full">
								<span class="label">Description (Optional)</span>
								<input
									class="w-full"
									bind:value={
										() => form.description ?? '', (v) => (form.description = v === '' ? null : v)
									}
									placeholder="Brief description"
								/>
							</label>
							{#key logoPickerKey}
								<LogoPicker
									bind:logoUrl={form.logoUrl}
									bind:logoText={form.logoText}
									bind:logoIconId={form.logoIconId}
									bind:logoColor={form.logoColor}
									icons={logoIcons}
								/>
							{/key}
						</div>
					</div>
				</div>
			{/if}

			<!-- Options -->
			<div class="card bg-base-300">
				<div class="card-body p-4">
					<h3 class="mb-2 font-bold">Additional Options</h3>
					<div class="grid grid-cols-1 gap-2">
						<label class="input w-full">
							<span class="label">Note</span>
							<input
								type="text"
								class="w-full"
								bind:value={() => form.note ?? '', (v) => (form.note = v === '' ? null : v)}
							/>
						</label>
						<label class="input w-full">
							<span class="label">Cancelled Text</span>
							<input
								type="text"
								bind:value={
									() => form.cancelledText ?? '', (v) => (form.cancelledText = v === '' ? null : v)
								}
							/>
						</label>
					</div>
				</div>
			</div>

			<!-- Platforms -->
			<div class="card bg-base-300">
				<div class="card-body p-4">
					<h3 class="mb-2 font-bold">Platforms</h3>
					<div class="flex flex-wrap gap-2">
						{#each platforms ?? [] as platform}
							{@const isSelected = form.platforms.some((p) => p.platformId === platform.platformId)}
							<button
								type="button"
								class="badge badge-lg badge-primary transition-colors {isSelected
									? ''
									: 'badge-outline'}"
								onclick={() => {
									if (isSelected) {
										form.platforms = form.platforms.filter(
											(p) => p.platformId !== platform.platformId
										);
									} else {
										form.platforms = [...form.platforms, { platformId: platform.platformId }];
									}
								}}
							>
								{platform.name}
							</button>
						{/each}
					</div>
					{#if (platforms ?? []).length === 0}
						<div class="text-base-content/60 flex items-center gap-2 text-sm">
							<Info class="size-4" />
							<span>No platforms available</span>
						</div>
					{/if}
				</div>
			</div>

			<!-- Actions -->
			<div class="flex gap-2">
				<button type="submit" class="btn btn-success flex-1">
					<Save class="size-4" />
					Save Slot
				</button>
				<button type="button" class="btn btn-error" onclick={() => modalUtils.closeModal(id)}>
					Cancel
				</button>
				<label
					class="swap btn bg-success rounded-field transition-color p-2 duration-150"
					id="add-schedule-slot-active-toggle"
				>
					<input
						type="checkbox"
						bind:checked={form.isActive}
						onchange={() => {
							document
								.getElementById('add-schedule-slot-active-toggle')
								?.classList.toggle('bg-success', form.isActive);
							document
								.getElementById('add-schedule-slot-active-toggle')
								?.classList.toggle('bg-error', !form.isActive);
						}}
					/>
					<Power class="swap-on text-base-200" />
					<PowerOff class="swap-off text-base-200" />
				</label>
			</div>
		</form>
	</div>
</dialog>
