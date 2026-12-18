<script lang="ts">
	import { tick } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { wordSpotAttributes, type Playback } from './hero-demo.svelte.ts';
	import type { Status } from './vocabulary.ts';
	import { statusClass, statusName } from './manga-hero-levels.ts';
	import type { Bubble, Clip, Segment, Word } from './manga-hero-page.ts';
	import ReaderSpeakerIcon from './ReaderSpeakerIcon.svelte';

	let {
		bubbles,
		bubble,
		word: selected,
		selectedWords,
		meaning,
		clip,
		wholeBubble,
		status,
		statusOf,
		playback,
		onPlay,
		onSelect,
		onChangeStatus
	}: {
		bubbles: Bubble[];
		bubble: Bubble;
		word: Word | null;
		selectedWords: ReadonlySet<string>;
		meaning: string;
		clip: Clip | undefined;
		wholeBubble: boolean;
		status: Status | undefined;
		statusOf: (bubble: Bubble, word: Word) => Status;
		playback: Playback | null;
		onPlay: () => void;
		onSelect: (bubble: Bubble, word?: Word) => void;
		onChangeStatus: (status: Status | undefined) => void;
	} = $props();

	const choices = [1, 2, 3, 4, 5] as const;
	const meaningSteps = [
		[1.22, 1.28],
		[1.08, 1.24],
		[0.92, 1.13],
		[0.82, 1.1],
		[0.74, 1.08]
	];
	const chooserId = $props.id();
	let statusButton = $state<HTMLButtonElement>();
	let chooser = $state<HTMLDivElement>();
	let choosing = $state(false);

	const audioLabel = $derived(
		selected ? 'the selected word' : wholeBubble ? 'the full line' : 'the selection'
	);
	const statusLabel = $derived(
		status === undefined
			? wholeBubble
				? 'Set the bubble’s familiarity'
				: 'Set the selection’s familiarity'
			: `Change familiarity, ${statusName(status)}`
	);
	const labels = $derived<Status[]>(selected ? [...choices, 'ignored'] : [...choices]);

	const fitMeaning: Attachment<HTMLParagraphElement> = (box) => {
		const content = box.firstElementChild as HTMLElement;
		let mounted = true;
		function fit() {
			for (const [size, lineHeight] of meaningSteps) {
				content.style.fontSize = `calc(${size} * var(--reader-card-rem))`;
				content.style.lineHeight = String(lineHeight);
				if (content.getBoundingClientRect().height <= box.clientHeight + 1) break;
			}
		}
		fit();
		const observer = new ResizeObserver(fit);
		observer.observe(box);
		void document.fonts.ready.then(() => {
			if (mounted) fit();
		});
		return () => {
			mounted = false;
			observer.disconnect();
		};
	};

	$effect(() => {
		if (!choosing) return;
		const dialog = chooser;
		void tick().then(() => {
			const initialFocus =
				dialog?.querySelector<HTMLButtonElement>('button[aria-pressed="true"]') ??
				dialog?.querySelector<HTMLButtonElement>('button');
			initialFocus?.focus({ preventScroll: true });
		});
		function closeWhenOutside(event: MouseEvent) {
			if (!(event.target instanceof Node) || dialog?.closest('section')?.contains(event.target))
				return;
			choosing = false;
		}
		document.addEventListener('click', closeWhenOutside);
		return () => document.removeEventListener('click', closeWhenOutside);
	});

	function close() {
		choosing = false;
		statusButton?.focus({ preventScroll: true });
	}

	function change(chosen: Status | undefined) {
		onChangeStatus(chosen);
		close();
	}

	function wordOf(candidate: Bubble, segment: Segment) {
		return candidate.words.find((item) => item.id === segment.word);
	}
</script>

{#snippet statusFace(faceStatus: Status | undefined)}
	<span
		aria-hidden="true"
		class={['status-face', faceStatus !== undefined && statusClass(faceStatus)]}
		data-status={faceStatus}
	>
		{#if faceStatus === 5 || faceStatus === 'ignored' || faceStatus === undefined}
			<svg
				viewBox="0 0 24 24"
				fill="none"
				stroke="currentColor"
				stroke-width="1.8"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				{#if faceStatus === 5}
					<path d="m5.5 12.5 4.2 4.2 8.8-9.3" />
				{:else if faceStatus === 'ignored'}
					<circle cx="12" cy="12" r="8" />
					<path d="m6.4 6.4 11.2 11.2" />
				{:else}
					<path d="M12 5v14M5 12h14" />
				{/if}
			</svg>
		{:else if faceStatus === 'new'}
			New
		{:else}
			{faceStatus}
		{/if}
	</span>
{/snippet}

{#snippet token(candidate: Bubble, segment: Segment, active: boolean)}
	{@const word = wordOf(candidate, segment)}
	{#if !word}
		<span class="punctuation"
			>{segment.opening ?? ''}{segment.text ?? ''}{segment.punctuation ?? ''}</span
		>
	{:else}
		{@const wordStatus = statusOf(candidate, word)}
		{@const spoken = active && !!playback?.wordId && playback.wordId === word.id}
		{@const columns = segment.characters ?? [
			{ text: word.text, romaji: segment.romaji ?? '', unprinted: false }
		]}
		<span class="token">
			{#if segment.opening}<span class="punctuation">{segment.opening}</span>{/if}
			<button
				type="button"
				aria-label={word.text}
				aria-pressed={active && selectedWords.has(word.id)}
				aria-current={spoken || undefined}
				data-karaoke-dimmed={(active &&
					!!playback?.wordId &&
					!spoken &&
					playback.words.has(word.id)) ||
					undefined}
				data-familiarity={wordStatus}
				{...wordSpotAttributes({ bubble: candidate.id, surface: 'card', index: word.index })}
				class={['word', statusClass(wordStatus)]}
				onclick={() => onSelect(candidate, word)}
			>
				<span class="columns" aria-hidden="true">
					{#each columns as column, index (index)}
						<span class="column">
							<span class="romaji">{column.romaji}</span>
							<span class={column.unprinted ? 'japanese unprinted' : 'japanese'}>{column.text}</span
							>
						</span>
					{/each}
				</span>
			</button>
			{#if segment.punctuation}<span class="punctuation">{segment.punctuation}</span>{/if}
		</span>
	{/if}
{/snippet}

<div class="room">
	<section class="card" aria-label="Bubble card">
		<div class="transcript-slot">
			{#each bubbles as candidate (candidate.id)}
				{@const active = candidate.id === bubble.id}
				<div
					class="transcript"
					lang="ja"
					data-active={active}
					aria-hidden={!active || undefined}
					inert={!active}
				>
					{#each candidate.segments as segment, index (segment.word ?? index)}
						{@render token(candidate, segment, active)}
					{/each}
				</div>
			{/each}
		</div>
		<div class="meaning-row">
			{#if clip}
				<button
					type="button"
					class="control"
					aria-label={`Play ${audioLabel}`}
					title={`Play ${audioLabel}`}
					aria-busy={playback?.clip === clip && !playback.wordId}
					onclick={onPlay}
				>
					<span class="control-face"><ReaderSpeakerIcon /></span>
				</button>
			{:else}
				<span></span>
			{/if}
			{#key meaning}
				<p class="meaning" aria-live="polite" lang="en" {@attach fitMeaning}>
					<span>{meaning}</span>
				</p>
			{/key}
			<button
				type="button"
				bind:this={statusButton}
				class="control"
				aria-label={statusLabel}
				aria-haspopup="dialog"
				aria-expanded={choosing}
				aria-controls={choosing ? chooserId : undefined}
				onclick={() => (choosing = true)}
			>
				{@render statusFace(status)}
			</button>
		</div>
		{#if choosing}
			<button
				type="button"
				class="dismiss"
				tabindex={-1}
				aria-label="Close status choices"
				onclick={close}
			></button>
			<div
				class="chooser"
				id={chooserId}
				bind:this={chooser}
				role="dialog"
				tabindex={-1}
				aria-label={selected
					? `Familiarity for ${selected.text}`
					: wholeBubble
						? 'Familiarity for the bubble'
						: 'Familiarity for the selection'}
				onkeydown={(event) => {
					if (event.key === 'Escape') {
						event.preventDefault();
						event.stopPropagation();
						close();
					}
				}}
			>
				{#each labels as option (option)}
					<button
						type="button"
						class="choice"
						aria-pressed={option === status}
						onclick={() => change(option)}
					>
						{@render statusFace(option)}
						<span>{option === 'ignored' ? 'Ignore' : statusName(option)}</span>
					</button>
				{/each}
				{#if !selected && status !== undefined}
					<button type="button" class="choice" onclick={() => change(undefined)}>
						<span aria-hidden="true" class="status-face">
							<svg
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
								stroke-linejoin="round"
							>
								<path
									d="M10 11v6m4-6v6M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"
								/>
							</svg>
						</span>
						<span>Remove</span>
					</button>
				{/if}
			</div>
		{/if}
	</section>
</div>

<style>
	.room {
		position: relative;
		container-type: inline-size;
	}

	.card {
		--reader-card-rem: clamp(0.62rem, 3.75cqw, 1rem);
		--reader-background: #fffefb;
		--reader-foreground: #30352f;
		--reader-muted: #61635c;
		--reader-romaji: #6c6c6c;
		--reader-border: #dcdcd2;
		--reader-backdrop: #30352f66;
		--reader-chosen: #e8ecdf;
		--reader-chosen-outline: #65735a;
		--reader-focus: #0055af;
		position: relative;
		z-index: 15;
		padding: calc(0.65 * var(--reader-card-rem)) calc(0.9 * var(--reader-card-rem))
			calc(0.7 * var(--reader-card-rem));
		border: 1px solid var(--reader-border);
		border-radius: 0.5rem;
		background: var(--reader-background);
		color: var(--reader-foreground);
		box-shadow: 0 0 12px rgb(0 0 0 / 0.38);
		font-family: 'DM Sans', system-ui, 'Hiragino Kaku Gothic ProN', 'Yu Gothic', Meiryo, sans-serif;
	}

	@media (min-width: 600px) and (min-height: 600px) {
		.card {
			--reader-card-rem: clamp(0.62rem, 3.75cqw, 1.2rem);
		}
	}

	.transcript-slot {
		display: grid;
	}

	.transcript {
		grid-area: 1 / 1;
		align-self: center;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: start;
		gap: calc(0.65 * var(--reader-card-rem)) calc(0.75 * var(--reader-card-rem));
		margin-inline: calc(-0.3 * var(--reader-card-rem));
	}

	.transcript[data-active='false'] {
		visibility: hidden;
		pointer-events: none;
	}

	.token {
		display: inline-flex;
		min-width: 0;
		max-width: 100%;
		align-items: start;
	}

	.word {
		display: grid;
		min-width: 0;
		max-width: 100%;
		border-radius: 0.2em;
		text-align: center;
		cursor: pointer;
		touch-action: none;
		user-select: none;
	}

	.word:hover,
	.word[aria-pressed='true'] {
		--selected-tint: color-mix(
			in srgb,
			var(--status-page, var(--reader-foreground)) calc(var(--status-tint, 0.2) * 50%),
			transparent
		);
		background: var(--selected-tint);
		box-shadow: 0 0 0 2px var(--selected-tint);
	}

	.word[aria-current='true'] {
		background: color-mix(in srgb, var(--status-page, #9a9c92) 38%, transparent);
		box-shadow: 0 0 0 2px color-mix(in srgb, var(--status-page, #9a9c92) 38%, transparent);
	}

	.word[data-karaoke-dimmed='true'] {
		opacity: 0.65;
	}

	.word:focus-visible,
	.control:focus-visible,
	.choice:focus-visible {
		outline: 2px solid var(--reader-focus);
		outline-offset: 2px;
	}

	.columns {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		column-gap: calc(0.15 * var(--reader-card-rem));
	}

	.column {
		display: grid;
		justify-items: center;
		min-width: 0;
		white-space: nowrap;
	}

	.romaji {
		min-height: 1.1em;
		color: var(--reader-romaji);
		font-size: calc(1.08 * var(--reader-card-rem));
		font-weight: 700;
		line-height: 1.1;
	}

	.japanese,
	.punctuation {
		color: var(--status-text, var(--reader-muted));
		font-size: calc(2.15 * var(--reader-card-rem));
		font-weight: 700;
		line-height: 1.1;
		letter-spacing: -0.5px;
	}

	.punctuation {
		padding-top: calc(1.2 * var(--reader-card-rem));
		font-size: calc(1.7 * var(--reader-card-rem));
	}

	.unprinted {
		opacity: 0.4;
	}

	.meaning-row {
		display: grid;
		grid-template-columns: calc(3 * var(--reader-card-rem)) minmax(0, 1fr) calc(
				3 * var(--reader-card-rem)
			);
		align-items: center;
		justify-items: center;
		column-gap: calc(0.375 * var(--reader-card-rem));
		margin-top: calc(0.45 * var(--reader-card-rem));
		padding-top: calc(0.35 * var(--reader-card-rem));
		border-top: 1px solid var(--reader-border);
	}

	.meaning {
		display: flex;
		flex-direction: column;
		inline-size: 100%;
		block-size: calc(2 * 1.22 * 1.28 * var(--reader-card-rem));
		min-width: 0;
		overflow-y: auto;
		font-size: calc(1.22 * var(--reader-card-rem));
		line-height: 1.28;
		text-align: center;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}

	.meaning > span {
		flex: none;
		margin-block: auto;
	}

	.control {
		display: grid;
		width: calc(3 * var(--reader-card-rem));
		height: calc(3 * var(--reader-card-rem));
		place-items: center;
		border-radius: 50%;
		color: var(--reader-foreground);
		cursor: pointer;
	}

	.control-face,
	.status-face {
		display: grid;
		width: calc(2.35 * var(--reader-card-rem));
		height: calc(2.35 * var(--reader-card-rem));
		place-items: center;
		border: 1.5px solid color-mix(in srgb, var(--reader-foreground) 22%, transparent);
		border-radius: 50%;
		background: color-mix(in srgb, var(--reader-foreground) 7%, transparent);
		color: var(--status-text, var(--reader-foreground));
		line-height: 1;
	}

	.control-face :global(svg),
	.status-face svg {
		width: calc(1.2 * var(--reader-card-rem));
		height: calc(1.2 * var(--reader-card-rem));
	}

	.status-face:is([data-status='5'], [data-status='ignored']) {
		--status-text: var(--reader-muted);
	}

	.status-face {
		border-color: var(--status-text, color-mix(in srgb, var(--reader-foreground) 22%, transparent));
		background: color-mix(in srgb, var(--status-text, var(--reader-foreground)) 8%, transparent);
		font-size: calc(1.05 * var(--reader-card-rem));
		font-weight: 700;
	}

	.status-face[data-status='new'] {
		font-size: calc(0.72 * var(--reader-card-rem));
	}

	.control-face {
		border-color: color-mix(in srgb, var(--reader-foreground) 18%, transparent);
		transition:
			background-color 140ms ease,
			border-color 140ms ease;
	}

	.control-face :global(svg) {
		width: calc(1.35 * var(--reader-card-rem));
		height: calc(1.35 * var(--reader-card-rem));
	}

	@media (hover: hover) {
		.control:hover .control-face {
			border-color: color-mix(in srgb, var(--reader-foreground) 34%, transparent);
			background: color-mix(in srgb, var(--reader-foreground) 13%, transparent);
		}
	}

	.control:hover .status-face {
		background: color-mix(in srgb, var(--reader-foreground) 15%, transparent);
	}

	.dismiss {
		position: absolute;
		z-index: 1;
		inset: 0;
		border-radius: inherit;
		background: var(--reader-backdrop);
		cursor: pointer;
	}

	.chooser {
		position: absolute;
		z-index: 2;
		right: 0.5rem;
		bottom: 0.5rem;
		display: grid;
		gap: 0.2rem;
		width: min(12rem, calc(100% - 1rem));
		padding: 0.45rem;
		border: 1px solid var(--reader-border);
		border-radius: 0.5rem;
		background: var(--reader-background);
		box-shadow: 0 0.5rem 1.2rem rgb(0 0 0 / 0.4);
	}

	.choice {
		display: grid;
		grid-template-columns: 1.75rem minmax(0, 1fr);
		align-items: center;
		gap: 0.6rem;
		padding: 0.18rem 0.4rem;
		border-radius: 0.35rem;
		cursor: pointer;
		text-align: left;
		font-size: 0.92rem;
		line-height: 1.2;
	}

	.choice:hover,
	.choice[aria-pressed='true'] {
		background: var(--reader-chosen);
	}

	.choice[aria-pressed='true'] {
		box-shadow: inset 0 0 0 1px var(--reader-chosen-outline);
	}

	.choice .status-face {
		width: 1.65rem;
		height: 1.65rem;
		font-size: 0.83rem;
	}

	.choice .status-face svg {
		width: 0.9rem;
		height: 0.9rem;
	}
</style>
