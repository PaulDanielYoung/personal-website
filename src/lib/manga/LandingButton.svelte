<script module lang="ts">
	export type LandingButtonVariant = 'solid' | 'outline';

	export function landingButtonClass(variant: LandingButtonVariant = 'solid') {
		return [
			'inline-flex cursor-pointer justify-center rounded-lg text-sm/6 transition-colors disabled:cursor-default disabled:opacity-70',
			variant === 'solid'
				? 'bg-(--button) px-3 py-2 font-semibold text-(--button-text) hover:bg-(--button-hover) active:bg-(--button) active:opacity-80'
				: 'border border-(--button-outline) px-[calc(--spacing(3)-1px)] py-[calc(--spacing(2)-1px)] text-(--button-outline-text) hover:border-(--button-outline-hover) active:bg-(--button-outline-active)'
		].join(' ');
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	type Props = { variant?: LandingButtonVariant; class?: string; children: Snippet } & (
		| ({ href: string } & HTMLAnchorAttributes)
		| ({ href?: undefined } & HTMLButtonAttributes)
	);

	let { variant = 'solid', class: className = '', children, ...rest }: Props = $props();
	const classes = $derived(`${landingButtonClass(variant)} ${className}`);
</script>

{#if rest.href === undefined}
	<button class={classes} {...rest as HTMLButtonAttributes}>{@render children()}</button>
{:else}
	<a class={classes} {...rest as HTMLAnchorAttributes}>{@render children()}</a>
{/if}
