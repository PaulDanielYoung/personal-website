<script lang="ts">
	import LandingButton from '$lib/manga/LandingButton.svelte';
	import MangaHeroDemo from '$lib/manga/MangaHeroDemo.svelte';
</script>

<svelte:head>
	<title>paulyoung.fun</title>
	<meta name="description" content="My personal website" />
</svelte:head>

<main class="relative isolate overflow-clip">
	<div class="py-20 sm:py-32 lg:flex lg:min-h-svh lg:items-center lg:py-16">
		<div class="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8">
			<div
				class="lg:grid lg:min-h-[28rem] lg:grid-cols-[minmax(28.5rem,1fr)_minmax(0,1.55fr)] lg:gap-x-8 xl:min-h-[30rem]"
			>
				<div class="relative z-10 mx-auto max-w-2xl lg:mx-0 lg:max-w-none lg:self-center">
					<h1 class="text-[2.5rem]/12 font-medium tracking-tight text-neutral-900">
						I'm learning Japanese by reading manga.
					</h1>
					<p class="mt-6 text-lg/8 text-neutral-600">
						I built an app that lets me tap words to see their meanings, hear their pronunciation,
						and track my learning progress. I'm sharing it for free and hope to add more to the
						library over time.
					</p>
					<div class="mt-8">
						<LandingButton href="https://manga.paulyoung.fun/library"
							>Browse the Library</LandingButton
						>
					</div>
				</div>
				<div
					class="relative -mx-4 mt-10 sm:-mx-6 sm:mt-16 lg:mx-0 lg:mt-0 lg:min-w-0 lg:self-center"
				>
					<MangaHeroDemo />
				</div>
			</div>
		</div>
	</div>
</main>
