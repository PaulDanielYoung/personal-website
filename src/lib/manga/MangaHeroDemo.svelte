<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { innerWidth } from 'svelte/reactivity/window';
	import { bubbleButtonSize, bubbleButtonTier } from './bubble-button.ts';
	import FamiliarityRings from './FamiliarityRings.svelte';
	import { HeroDemoSession, wordSpotAttributes, type HighlightMark } from './hero-demo.svelte.ts';
	import MangaHeroCard from './MangaHeroCard.svelte';
	import pageNine from './demo/page-nine.avif';
	import { page } from './manga-hero-page.ts';

	const crop = { x: 0.004, y: 0.38, w: 0.876, h: 0.243 };
	const speakerInset = '1.25rem';

	const session = new HeroDemoSession();
	const touchScreen = new MediaQuery('(pointer: coarse)');
	const buttonSize = $derived(
		innerWidth.current === undefined
			? undefined
			: bubbleButtonSize(bubbleButtonTier(innerWidth.current, touchScreen.current))
	);

	$effect(() => {
		if (session.canDismiss) return session.listenForBlankClicks();
	});

	function percent(fraction: number) {
		return `${fraction * 100}%`;
	}

	function speakerPosition(fraction: number) {
		return `clamp(${speakerInset}, ${percent(fraction)}, calc(100% - ${speakerInset}))`;
	}

	const radius = Math.min(page.width, page.height) * 0.01;
</script>

{#snippet mark({ word: visible, tone, spoken }: HighlightMark)}
	<g
		class={['page-highlight', tone]}
		data-page-highlight={visible.id}
		data-page-spoken={spoken || undefined}
	>
		{#each visible.highlightRegions as { x, y, w, h }, index (index)}
			<rect
				x={x * page.width}
				y={y * page.height}
				width={w * page.width}
				height={h * page.height}
				rx={radius}
			/>
		{/each}
	</g>
{/snippet}

<figure class="playground relative isolate mx-auto">
	<FamiliarityRings levels={['new', 1, 2, 3]} />
	<audio
		{@attach session.attachAudio}
		preload="auto"
		hidden
		onended={session.audioEnded}
		onpause={session.audioPaused}
		onerror={session.audioFailed}
	></audio>
	<div
		{...session.frameHandlers}
		role="presentation"
		data-playground-frame
		class="rounded-2xl border border-neutral-300 bg-white/80 p-1.5 shadow-[0_24px_56px_-32px_rgba(0,0,0,0.35)]"
	>
		<div class="overflow-hidden rounded-t-xl bg-white ring-1 ring-neutral-900/8">
			<div
				class="relative isolate w-full overflow-hidden bg-white"
				style:aspect-ratio={(crop.w * page.width) / (crop.h * page.height)}
				role="group"
				aria-label="Manga panel with selectable Japanese words"
			>
				<img
					src={pageNine}
					alt="A black-and-white manga page showing a masked doctor during surgery"
					width={page.width}
					height={page.height}
					loading="lazy"
					draggable="false"
					class="pointer-events-none absolute max-w-none select-none"
					style:width={percent(1 / crop.w)}
					style:left={percent(-crop.x / crop.w)}
					style:top={percent(-crop.y / crop.h)}
				/>
				<svg
					aria-hidden="true"
					class="pointer-events-none absolute inset-0 h-full w-full mix-blend-multiply"
					viewBox={[
						crop.x * page.width,
						crop.y * page.height,
						crop.w * page.width,
						crop.h * page.height
					].join(' ')}
					preserveAspectRatio="none"
				>
					<g>
						{#each session.highlights.regular as item (item.word.id)}{@render mark(item)}{/each}
					</g>
					<g opacity={0.42}>
						{#each session.highlights.dimmed as item (item.word.id)}{@render mark(item)}{/each}
					</g>
					{#if session.highlights.spoken}{@render mark(session.highlights.spoken)}{/if}
				</svg>
				{#each page.bubbles as item (item.id)}
					{#each item.words as visible (visible.id)}
						{#each visible.regions as region, index (index)}
							<button
								type="button"
								lang="ja"
								aria-label={visible.text}
								aria-pressed={session.selectedWords.has(visible.id)}
								aria-current={session.playback?.wordId === visible.id || undefined}
								tabindex={index === 0 ? 0 : -1}
								onclick={() => session.select(item, visible)}
								data-familiarity={session.statusOf(item, visible)}
								{...wordSpotAttributes({ bubble: item.id, surface: 'page', index: visible.index })}
								class="absolute cursor-pointer touch-none rounded-sm select-none focus-visible:bg-neutral-900/25 focus-visible:outline-none"
								style:left={percent((region.x - crop.x) / crop.w)}
								style:top={percent((region.y - crop.y) / crop.h)}
								style:width={percent(region.w / crop.w)}
								style:height={percent(region.h / crop.h)}
							></button>
						{/each}
					{/each}
					{#if item.audio && item.buttonPoint && buttonSize}
						{@const label = `Play speech bubble ${item.id.slice(1)}`}
						<button
							type="button"
							aria-label={label}
							title={label}
							onclick={() => {
								session.select(item);
								session.play();
							}}
							class="group absolute z-10 grid -translate-x-1/2 -translate-y-1/2 cursor-pointer touch-manipulation place-items-center rounded-full text-[oklch(71.5%_0.143_215.221)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#0055af]"
							style:left={speakerPosition((item.buttonPoint.x - crop.x) / crop.w)}
							style:top={speakerPosition((item.buttonPoint.y - crop.y) / crop.h)}
							style:width="{buttonSize.hit}px"
							style:height="{buttonSize.hit}px"
						>
							<span
								style:width="{buttonSize.face}px"
								style:height="{buttonSize.face}px"
								class="relative grid place-items-center rounded-full border border-[#c9cbc4] bg-white shadow-[0_1px_3px_rgb(0_0_0/0.25)] group-hover:bg-[#f7f7f4] group-active:bg-[#e8e7e2]"
							>
								<svg
									width={buttonSize.icon}
									height={buttonSize.icon}
									viewBox="0 0 24 24"
									fill="none"
									stroke="currentColor"
									stroke-width="2"
									stroke-linecap="round"
									stroke-linejoin="round"
									aria-hidden="true"
								>
									<rect x="4" y="6" width="16" height="12" rx="2.5" />
									<path d="M8 10.5h8M8 14h5" />
								</svg>
								{#if session.heard(item)}
									<svg
										class="absolute -top-[12%] -right-[12%]"
										width={buttonSize.tick}
										height={buttonSize.tick}
										viewBox="0 0 12 12"
										aria-hidden="true"
									>
										<circle cx="6" cy="6" r="5.5" fill="#3aa655" stroke="#fff" />
										<path
											d="M3.4 6.1l1.8 1.8 3.4-3.8"
											fill="none"
											stroke="#fff"
											stroke-width="1.6"
											stroke-linecap="round"
											stroke-linejoin="round"
										/>
									</svg>
								{/if}
							</span>
						</button>
					{/if}
				{/each}
			</div>
		</div>
		<MangaHeroCard
			bubbles={page.bubbles}
			bubble={session.bubble}
			word={session.word}
			selectedWords={session.selectedWords}
			meaning={session.meaning}
			clip={session.clip}
			wholeBubble={session.wholeBubble}
			status={session.status}
			statusOf={session.statusOf}
			playback={session.playback}
			onPlay={() => session.play()}
			onSelect={session.select}
			onChangeStatus={session.setStatus}
		/>
	</div>
	<figcaption class="mx-1 mt-2.5 text-center text-[0.69rem]/4 text-neutral-600">
		<span>Tap a word or drag across several</span>
		<span aria-hidden="true" class="mx-1.5">·</span>
		<a
			class="text-neutral-600 no-underline hover:text-neutral-900"
			href="https://manga.paulyoung.fun/credits">Credits</a
		>
		{#if session.audioError}
			<span role="status" class="mt-1 block text-xs">Audio couldn’t play. Try again.</span>
		{/if}
	</figcaption>
</figure>

<style>
	.page-highlight {
		fill: var(--status-page, #9a9c92);
		opacity: var(--status-tint, 0.38);
	}
	.playground {
		width: calc(100% - 2px);
		overflow-anchor: none;
	}
	@media (min-width: 600px) and (min-height: 600px) {
		.playground {
			max-width: 714px;
		}
	}
</style>
