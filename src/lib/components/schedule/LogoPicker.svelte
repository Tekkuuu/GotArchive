<script lang="ts">
	import type { LogoIcon } from '$lib/server/db';
	import { Image, RotateCcw, Sparkles, Type } from 'lucide-svelte';
	import ScheduleLogo from './ScheduleLogo.svelte';

	type LogoMode = 'url' | 'text' | 'icon';

	interface Props {
		logoUrl: string | null;
		logoText: string | null;
		logoIconId: string | null;
		logoColor: string | null;
		icons?: LogoIcon[];
		urlPlaceholder?: string;
	}

	let {
		logoUrl = $bindable(null),
		logoText = $bindable(null),
		logoIconId = $bindable(null),
		logoColor = $bindable(null),
		icons = [],
		urlPlaceholder = 'https://example.com/logo.png'
	}: Props = $props();

	function initialMode(): LogoMode {
		if (logoText?.trim()) return 'text';
		if (logoIconId) return 'icon';
		return 'url';
	}

	let mode = $state<LogoMode>(initialMode());
	let iconSearch = $state('');

	const selectedIcon = $derived(icons.find((i) => i.logoIconId === logoIconId) ?? null);
	const filteredIcons = $derived.by(() => {
		const q = iconSearch.trim().toLowerCase();
		if (!q) return icons;
		return icons.filter((i) => i.name.toLowerCase().includes(q));
	});

	const effectivePreviewColor = $derived(logoColor ?? selectedIcon?.defaultColor ?? '#000000');

	function switchMode(next: LogoMode) {
		if (mode === next) return;
		mode = next;
		if (next === 'url') {
			logoText = null;
			logoIconId = null;
			logoColor = null;
		} else if (next === 'text') {
			logoUrl = null;
			logoIconId = null;
		} else {
			logoUrl = null;
			logoText = null;
		}
	}
</script>

<div class="space-y-2">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<span class="text-sm font-medium">Logo</span>
		<div class="join">
			<button
				type="button"
				class="btn btn-xs join-item {mode === 'url' ? 'btn-primary' : 'btn-ghost'}"
				onclick={() => switchMode('url')}
			>
				<Image class="size-3.5" />
				URL
			</button>
			<button
				type="button"
				class="btn btn-xs join-item {mode === 'text' ? 'btn-primary' : 'btn-ghost'}"
				onclick={() => switchMode('text')}
			>
				<Type class="size-3.5" />
				Text
			</button>
			<button
				type="button"
				class="btn btn-xs join-item {mode === 'icon' ? 'btn-primary' : 'btn-ghost'}"
				onclick={() => switchMode('icon')}
			>
				<Sparkles class="size-3.5" />
				Icon
			</button>
		</div>
	</div>

	{#if mode === 'url'}
		<label class="input w-full">
			<span class="label">Logo URL</span>
			<input
				type="url"
				bind:value={() => logoUrl ?? '', (v) => (logoUrl = v === '' ? null : v)}
				placeholder={urlPlaceholder}
			/>
		</label>
	{:else if mode === 'text'}
		<div class="flex flex-col gap-2 sm:flex-row sm:items-center">
			<label class="input flex-1">
				<span class="label">Text</span>
				<input
					type="text"
					maxlength={32}
					bind:value={() => logoText ?? '', (v) => (logoText = v === '' ? null : v)}
					placeholder="e.g. Anime Mix"
				/>
			</label>
			<div class="flex items-center gap-1">
				<label class="btn btn-sm btn-ghost gap-1.5" title="Text color">
					<span class="text-xs">Color</span>
					<input
						type="color"
						class="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
						value={logoColor ?? '#000000'}
						oninput={(e) => (logoColor = e.currentTarget.value)}
					/>
				</label>
				{#if logoColor}
					<button
						type="button"
						class="btn btn-ghost btn-xs btn-square"
						title="Reset to black"
						onclick={() => (logoColor = null)}
					>
						<RotateCcw class="size-3.5" />
					</button>
				{/if}
			</div>
		</div>
	{:else}
		<div class="space-y-2">
			<div class="flex flex-wrap items-center gap-2">
				<input
					type="text"
					class="input input-sm flex-1"
					bind:value={iconSearch}
					placeholder="Filter icons..."
				/>
				<div class="flex items-center gap-1">
					<label class="btn btn-sm btn-ghost gap-1.5" title="Icon color override">
						<span class="text-xs">Color</span>
						<input
							type="color"
							class="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
							value={effectivePreviewColor}
							oninput={(e) => (logoColor = e.currentTarget.value)}
						/>
					</label>
					{#if logoColor}
						<button
							type="button"
							class="btn btn-ghost btn-xs btn-square"
							title="Reset to icon default"
							onclick={() => (logoColor = null)}
						>
							<RotateCcw class="size-3.5" />
						</button>
					{/if}
				</div>
			</div>

			{#if icons.length === 0}
				<p class="text-base-content/60 text-xs">
					No icons saved yet. Add SVGs in <a href="/admin/icons" class="link link-primary"
						>Admin → Icons</a
					>.
				</p>
			{:else if filteredIcons.length === 0}
				<p class="text-base-content/60 text-xs">No matching icons.</p>
			{:else}
				<div class="grid max-h-40 grid-cols-4 gap-1.5 overflow-y-auto p-0.5 sm:grid-cols-6">
					{#each filteredIcons as icon (icon.logoIconId)}
						{@const isSelected = logoIconId === icon.logoIconId}
						<button
							type="button"
							class={[
								'rounded-box flex flex-col items-center gap-1 border p-1.5 text-center transition-colors',
								isSelected
									? 'border-primary bg-primary/15'
									: 'border-base-content/15 bg-base-200 hover:border-base-content/40'
							]}
							onclick={() => {
								logoIconId = isSelected ? null : icon.logoIconId;
							}}
							title={icon.name}
						>
							<span
								class="flex h-8 w-12 items-center justify-center rounded-sm bg-zinc-50 p-1 [&>svg]:size-5"
								style="color: {(isSelected ? logoColor : null) ?? icon.defaultColor ?? '#000000'}"
							>
								<!-- eslint-disable-next-line svelte/no-at-html-tags -- admin-authored and server-sanitized -->
								{@html icon.svg}
							</span>
							<span class="w-full truncate text-[10px] leading-tight">{icon.name}</span>
						</button>
					{/each}
				</div>
			{/if}
		</div>
	{/if}

	{#if logoUrl || logoText?.trim() || selectedIcon}
		<div class="flex items-center gap-2 pt-1">
			<span class="text-base-content/60 text-xs">Preview:</span>
			<ScheduleLogo
				{logoUrl}
				{logoText}
				logoIconSvg={selectedIcon?.svg ?? null}
				logoColor={effectivePreviewColor}
				alt="Logo preview"
			/>
		</div>
	{/if}
</div>
