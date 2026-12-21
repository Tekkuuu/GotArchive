<script lang="ts">
	import type { z } from 'zod/v4';
	import { errorMessage } from '$lib/errors';
	import { EditScheduleSlotSchema, WEEKDAYS } from './util';
	import type { Anime, LogoIcon, Platform } from '$lib/server/db';
	import { ArrowDown, ArrowUp, Info, Plus, Save, X, Lock } from 'lucide-svelte';
	import { modalUtils } from '$lib/components/util';
	import { notification } from '$lib/components/ui/toaster';
	import { invalidateAll } from '$app/navigation';
	import { updateScheduleSlot } from '$lib/remote/slot.remote';
	import LogoPicker from '../LogoPicker.svelte';

	type SlotForm = z.infer<typeof EditScheduleSlotSchema>;

	interface Props {
		id: string;
		data: SlotForm | null;
		slotId: string | null;
		slotType: string | null;
		availableAnime?: Anime[];
		platforms?: Platform[];
		logoIcons?: LogoIcon[];
	}

	let { id, data, slotId, slotType, availableAnime, platforms, logoIcons = [] }: Props = $props();

	function emptySlot(): SlotForm {
		return {
			dayOfWeek: 0,
			time: null,
			anime: [],
			title: null,
			description: null,
			logoUrl: null,
			logoText: null,
			logoIconId: null,
			logoColor: null,
			cancelledText: null,
			note: null,
			platforms: []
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

		if (!slotId) {
			notification.error('Missing slot id');
			return;
		}

		let animeToSave = form.anime;
		if (slotType === 'anime' && animeInputValue.trim()) {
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

		try {
			await updateScheduleSlot({
				slotId,
				...form,
				anime: slotType === 'anime' ? animeToSave : []
			});
			notification.success('Schedule slot updated successfully');
			modalUtils.closeModal(id);
			await invalidateAll();
		} catch (err) {
			notification.error(errorMessage(err, 'Failed to update schedule slot'));
		}
	}
</script>

<dialog class="modal" {id}>
	<div class="modal-box bg-base-200 container">
		<form onsubmit={handleSubmit} class="space-y-4">
			<!-- Header -->
			<div class="flex items-center justify-between">
				<h2 class="text-2xl font-bold">Edit Schedule Slot</h2>
				<button
					type="button"
					class="btn btn-ghost btn-circle btn-sm"
					onclick={() => modalUtils.closeModal(id)}
				>
					<X class="size-4" />
				</button>
			</div>

			<!-- Locked -->
			<div class="card bg-base-300/50 border-base-content/10 border">
				<div class="card-body p-2">
					<div class="mb-1 flex items-center gap-2">
						<Lock class="text-base-content/50 size-4" />
						<h3 class="text-base-content/70 text-sm font-semibold">Locked Properties</h3>
					</div>
					<div class="grid grid-cols-1 gap-2">
						<div class="bg-base-200/50 flex flex-col gap-1 rounded p-2">
							<span class="text-base-content/60 text-xs">Type</span>
							<span class="font-medium capitalize">{slotType || 'Not set'}</span>
						</div>
					</div>
					<div class="text-base-content/50 mt-1 flex items-center gap-1 text-xs">
						<Info class="size-4" />
						<span>Slot type cannot be changed after creation</span>
					</div>
				</div>
			</div>

			<!-- Basic -->
			<div class="card bg-base-300">
				<div class="card-body p-4">
					<h3 class="mb-2 font-bold">Basic Information</h3>
					<div class="grid grid-cols-1 gap-2 md:grid-cols-2">
						<label class="select w-full">
							<span class="label">Day of Week</span>
							<select bind:value={form.dayOfWeek}>
								{#each WEEKDAYS as weekday (weekday.value)}
									<option value={weekday.value}>{weekday.label}</option>
								{/each}
							</select>
						</label>
						<label class="input w-full">
							<span class="label">Time</span>
							<input
								type="time"
								bind:value={() => form.time ?? '', (v) => (form.time = v === '' ? null : v)}
							/>
						</label>
					</div>
				</div>
			</div>

			{#if slotType === 'anime'}
				<!-- Anime -->
				<div class="card bg-base-300">
					<div class="card-body p-4">
						<h3 class="mb-2 font-bold">Anime</h3>
						<div class="flex flex-col gap-2 sm:flex-row">
							<label class="input flex-1">
								<datalist id={`${id}-anime-list`}>
									{#each availableAnime ?? [] as item (item.animeId)}
										<option value={animeLabel(item)}></option>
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
							<div class="mt-2 flex flex-col gap-2">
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
					</div>
				</div>
			{/if}

			<!-- Content -->
			<div class="card bg-base-300">
				<div class="card-body p-4">
					<h3 class="mb-2 font-bold">Content Details</h3>
					<div class="grid grid-cols-1 gap-2">
						<label class="input w-full">
							<span class="label">Title {slotType === 'anime' ? '(Override)' : ''}</span>
							<input
								type="text"
								bind:value={() => form.title ?? '', (v) => (form.title = v === '' ? null : v)}
								placeholder={slotType === 'anime' ? 'Override anime title' : 'Content title'}
							/>
						</label>
						<label class="input w-full">
							<span class="label">Description</span>
							<input
								class="w-full"
								bind:value={
									() => form.description ?? '', (v) => (form.description = v === '' ? null : v)
								}
								placeholder="Brief description"
							/>
						</label>
						<LogoPicker
							bind:logoUrl={form.logoUrl}
							bind:logoText={form.logoText}
							bind:logoIconId={form.logoIconId}
							bind:logoColor={form.logoColor}
							icons={logoIcons}
						/>
					</div>
				</div>
			</div>

			<!-- Options -->
			<div class="card bg-base-300">
				<div class="card-body p-4">
					<h3 class="mb-2 font-bold">Additional Options</h3>
					<div class="grid grid-cols-1 gap-2">
						<label class="input w-full">
							<span class="label">Cancelled Text</span>
							<input
								type="text"
								bind:value={
									() => form.cancelledText ?? '', (v) => (form.cancelledText = v === '' ? null : v)
								}
								placeholder="Default cancellation message"
							/>
						</label>
					</div>
					<label class="input w-full">
						<span class="label">Note</span>
						<input
							type="text"
							class="w-full"
							bind:value={() => form.note ?? '', (v) => (form.note = v === '' ? null : v)}
							placeholder="Internal notes"
						/>
					</label>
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
								class="badge badge-lg transition-colors {isSelected
									? 'badge-primary'
									: 'badge-ghost'}"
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
					Save Changes
				</button>
				<button type="button" class="btn btn-error" onclick={() => modalUtils.closeModal(id)}>
					Cancel
				</button>
			</div>
		</form>
	</div>
</dialog>
