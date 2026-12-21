<script lang="ts">
	import type { PageProps } from './$types';
	import { invalidateAll } from '$app/navigation';
	import { ArrowLeft, Plus, RotateCcw, Save, Sparkles, Trash2, Edit, X } from 'lucide-svelte';
	import { notification } from '$lib/components/ui/toaster';
	import { errorMessage } from '$lib/errors';
	import { createLogoIcon, updateLogoIcon, deleteLogoIcon } from '$lib/remote/icon.remote';

	let { data }: PageProps = $props();

	let editingId = $state<string | null>(null);
	let name = $state('');
	let svg = $state('');
	let defaultColor = $state<string | null>(null);
	let saving = $state(false);

	function resetForm() {
		editingId = null;
		name = '';
		svg = '';
		defaultColor = null;
	}

	function startEdit(icon: (typeof data.icons)[number]) {
		editingId = icon.logoIconId;
		name = icon.name;
		svg = icon.svg;
		defaultColor = icon.defaultColor;
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!name.trim() || !svg.trim()) {
			notification.error('Name and SVG markup are required');
			return;
		}

		saving = true;
		try {
			if (editingId) {
				await updateLogoIcon({
					logoIconId: editingId,
					name: name.trim(),
					svg: svg.trim(),
					defaultColor
				});
				notification.success('Icon updated');
			} else {
				await createLogoIcon({
					name: name.trim(),
					svg: svg.trim(),
					defaultColor
				});
				notification.success('Icon added');
			}
			resetForm();
			await invalidateAll();
		} catch (err) {
			notification.error(errorMessage(err, 'Failed to save icon'));
		} finally {
			saving = false;
		}
	}

	async function handleDelete(logoIconId: string, iconName: string) {
		if (!window.confirm(`Delete icon "${iconName}"? Any slots/entries using it will clear it.`)) {
			return;
		}

		try {
			await deleteLogoIcon({ logoIconId });
			notification.success('Icon deleted');
			if (editingId === logoIconId) resetForm();
			await invalidateAll();
		} catch (err) {
			notification.error(errorMessage(err, 'Failed to delete icon'));
		}
	}
</script>

<svelte:head>
	<title>Logo Icons | G.O.T Archive</title>
</svelte:head>

<div class="container mx-auto max-w-5xl space-y-6 p-4">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<div>
			<h1 class="flex items-center gap-2 text-2xl font-bold md:text-3xl">
				<Sparkles class="size-6" />
				Logo Icons
			</h1>
			<p class="text-base-content/70 mt-1 text-sm">
				Paste SVG markup (e.g. "Copy SVG" from lucide.dev) to reuse as schedule & slot logos.
			</p>
		</div>
		<a href="/admin" class="btn btn-ghost btn-sm">
			<ArrowLeft class="size-4" />
			Admin
		</a>
	</div>

	<!-- Add / Edit Form -->
	<div class="card bg-base-200 shadow-md">
		<div class="card-body p-4 sm:p-5">
			<div class="mb-2 flex items-center justify-between">
				<h2 class="card-title text-lg">
					{editingId ? 'Edit Icon' : 'Add Icon'}
				</h2>
				{#if editingId}
					<button type="button" class="btn btn-ghost btn-xs" onclick={resetForm}>
						<X class="size-3.5" />
						Cancel edit
					</button>
				{/if}
			</div>

			<form onsubmit={handleSubmit} class="space-y-3">
				<div class="flex flex-col gap-3 sm:flex-row">
					<label class="input flex-1">
						<span class="label">Name</span>
						<input
							type="text"
							maxlength={64}
							bind:value={name}
							placeholder="e.g. Gamepad"
							required
						/>
					</label>
					<div class="flex items-center gap-1">
						<label class="btn btn-ghost gap-2" title="Default color">
							<span class="text-sm">Default Color</span>
							<input
								type="color"
								class="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
								value={defaultColor ?? '#000000'}
								oninput={(e) => (defaultColor = e.currentTarget.value)}
							/>
						</label>
						{#if defaultColor}
							<button
								type="button"
								class="btn btn-ghost btn-sm btn-square"
								title="Reset to black"
								onclick={() => (defaultColor = null)}
							>
								<RotateCcw class="size-4" />
							</button>
						{/if}
					</div>
				</div>

				<fieldset class="fieldset">
					<legend class="fieldset-legend">SVG Markup</legend>
					<textarea
						class="textarea textarea-bordered h-28 w-full font-mono text-xs"
						bind:value={svg}
						placeholder="<svg xmlns=&quot;http://www.w3.org/2000/svg&quot; viewBox=&quot;0 0 24 24&quot; ...>...</svg>"
						required
					></textarea>
					<p class="fieldset-label">
						Sanitized automatically on save; stroke/fill colors normalize to currentColor so icons
						can be recolored per slot or entry.
					</p>
				</fieldset>

				<button type="submit" class="btn btn-primary" disabled={saving}>
					{#if editingId}
						<Save class="size-4" />
						Save Changes
					{:else}
						<Plus class="size-4" />
						Add Icon
					{/if}
				</button>
			</form>
		</div>
	</div>

	<!-- Saved Icons -->
	<div class="card bg-base-200 shadow-md">
		<div class="card-body p-4 sm:p-5">
			<h2 class="card-title mb-3 text-lg">
				Saved Icons
				<span class="badge badge-ghost">{data.icons.length}</span>
			</h2>

			{#if data.icons.length === 0}
				<p class="text-base-content/60 text-sm italic">No icons added yet.</p>
			{:else}
				<div class="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
					{#each data.icons as icon (icon.logoIconId)}
						<div class="card bg-base-300">
							<div class="card-body items-center gap-2 p-3 text-center">
								<div
									class="flex h-12 w-24 items-center justify-center rounded-sm bg-zinc-50 p-1.5"
								>
									<span
										class="flex size-full items-center justify-center [&>svg]:size-8"
										style="color: {icon.defaultColor ?? '#000000'}"
									>
										<!-- eslint-disable-next-line svelte/no-at-html-tags -- admin-authored and server-sanitized -->
										{@html icon.svg}
									</span>
								</div>
								<span class="w-full truncate text-sm font-medium">{icon.name}</span>
								<div class="flex gap-1">
									<button
										type="button"
										class="btn btn-ghost btn-xs btn-square"
										title="Edit"
										onclick={() => startEdit(icon)}
									>
										<Edit class="size-3.5" />
									</button>
									<button
										type="button"
										class="btn btn-ghost btn-xs btn-square hover:bg-error/50"
										title="Delete"
										onclick={() => handleDelete(icon.logoIconId, icon.name)}
									>
										<Trash2 class="text-error size-3.5" />
									</button>
								</div>
							</div>
						</div>
					{/each}
				</div>
			{/if}
		</div>
	</div>
</div>
