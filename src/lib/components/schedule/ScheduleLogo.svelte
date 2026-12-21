<script lang="ts">
	interface Props {
		logoUrl?: string | null;
		logoText?: string | null;
		logoIconSvg?: string | null;
		logoColor?: string | null;
		alt?: string;
		class?: string;
	}

	let {
		logoUrl = null,
		logoText = null,
		logoIconSvg = null,
		logoColor = null,
		alt = '',
		class: className = 'h-10 w-20'
	}: Props = $props();

	const hasLogo = $derived(Boolean(logoText?.trim() || logoIconSvg || logoUrl));
</script>

{#if hasLogo}
	<div
		class="flex shrink-0 items-center justify-center overflow-hidden rounded-sm bg-zinc-50 p-1 {className}"
	>
		{#if logoText?.trim()}
			<span
				class="line-clamp-2 text-center text-xs leading-tight font-extrabold tracking-tight break-words"
				style="color: {logoColor || '#000000'}"
			>
				{logoText.trim()}
			</span>
		{:else if logoIconSvg}
			<span
				class="flex size-full items-center justify-center [&>svg]:max-h-full [&>svg]:max-w-full [&>svg]:size-7"
				style="color: {logoColor || '#000000'}"
			>
				<!-- eslint-disable-next-line svelte/no-at-html-tags -- logo icons are admin-authored and server-sanitized -->
				{@html logoIconSvg}
			</span>
		{:else if logoUrl}
			<img
				src={logoUrl}
				{alt}
				class="max-h-full max-w-full object-contain"
				style="filter: drop-shadow(0px 0px 1px rgba(0,0,0,1))"
			/>
		{/if}
	</div>
{/if}
