<script lang="ts">
	import '../app.css';
	import interFont from '$lib/assets/inter-latin.woff2';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="preload" href={interFont} as="font" type="font/woff2" crossorigin="anonymous" />
</svelte:head>

{@render children()}
