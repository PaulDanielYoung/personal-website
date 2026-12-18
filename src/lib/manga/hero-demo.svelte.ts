import type { Point } from './page-pack.ts';
import { encountered, type Status } from './vocabulary.ts';
import { statusClass } from './manga-hero-levels.ts';
import {
	audioFor,
	page,
	type Bubble,
	type Clip,
	type Range,
	type Word
} from './manga-hero-page.ts';

export type Playback = { clip: Clip; words: ReadonlySet<string>; wordId: string | null };
export type WordSpot = { bubble: string; surface: 'page' | 'card'; index: number };
export type HighlightMark = { word: Word; tone: string | undefined; spoken: boolean };
export type DemoAudio = Pick<
	HTMLAudioElement,
	| 'src'
	| 'currentSrc'
	| 'paused'
	| 'ended'
	| 'readyState'
	| 'currentTime'
	| 'defaultPlaybackRate'
	| 'playbackRate'
	| 'preservesPitch'
	| 'play'
	| 'pause'
>;

type Group = Range & { key: string; bubbleId: string; status: Status };
type DragRange = Range & { bubble: string };
type Gesture = {
	pointer: number;
	spot: WordSpot;
	endpoint: number;
	start: Point;
	moved: boolean;
};
type AudioSession = Playback & { started: boolean; source: string };

const dragThreshold = 5;
const interactiveSelector =
	'button, a[href], input, textarea, select, label, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="link"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [role="menuitem"], [role="dialog"]';

function setOf<T>(items: Iterable<T> = []): ReadonlySet<T> {
	return new Set(items);
}

function absoluteUrl(url: string) {
	return new URL(url, document.baseURI).href;
}

export function wordSpotAttributes({ bubble, surface, index }: WordSpot) {
	return { 'data-demo-word': index, 'data-demo-bubble': bubble, 'data-demo-surface': surface };
}

function spotAt(target: Element | null) {
	const button = target?.closest<HTMLElement>('[data-demo-word]');
	if (!button) return;
	const { demoBubble, demoSurface, demoWord } = button.dataset;
	return {
		spot: {
			bubble: demoBubble!,
			surface: demoSurface as WordSpot['surface'],
			index: Number(demoWord)
		},
		button
	};
}

function rangeOf({ spot, endpoint }: Gesture): DragRange {
	return {
		bubble: spot.bubble,
		from: Math.min(spot.index, endpoint),
		to: Math.max(spot.index, endpoint)
	};
}

function pointOf(event: PointerEvent): Point {
	return { x: event.clientX, y: event.clientY };
}

export class HeroDemoSession {
	readonly bubbles: Bubble[];
	#focus = $state.raw<{ bubbleId: string; range: Range | null }>({ bubbleId: '', range: null });
	#statuses = $state.raw<Record<string, Status>>({});
	#groups = $state.raw<Group[]>([]);
	#heard = $state.raw(setOf<string>());
	#draft = $state.raw<DragRange | null>(null);
	#gesture: Gesture | null = null;
	#swallowClick = false;
	#playback = $state.raw<Playback | null>(null);
	#audioError = $state(false);
	#element: DemoAudio | undefined;
	#audio: AudioSession | null = null;
	#frame: number | null = null;

	constructor(bubbles: Bubble[] = page.bubbles) {
		this.bubbles = bubbles;
		this.#focus = { bubbleId: bubbles[0].id, range: null };
		this.#statuses = Object.fromEntries(
			bubbles.flatMap((bubble) => bubble.words.map((word) => [word.key, word.level]))
		);
	}

	readonly range = $derived<Range | null>(
		this.#draft ? { from: this.#draft.from, to: this.#draft.to } : this.#focus.range
	);
	readonly bubble = $derived(this.#bubbleById(this.#draft?.bubble ?? this.#focus.bubbleId));
	readonly wholeBubble = $derived(
		!this.range || (this.range.from === 0 && this.range.to === this.bubble.words.length - 1)
	);
	readonly word = $derived(
		this.range && this.range.from === this.range.to ? this.bubble.words[this.range.from] : null
	);
	readonly selectedWords = $derived(
		setOf(
			this.range
				? this.bubble.words.slice(this.range.from, this.range.to + 1).map((item) => item.id)
				: []
		)
	);
	readonly #groupRange = $derived(this.range ?? { from: 0, to: this.bubble.words.length - 1 });
	readonly #groupKey = $derived(
		`${this.bubble.id}:${this.#groupRange.from}-${this.#groupRange.to}`
	);
	readonly status = $derived(
		this.word
			? this.#statuses[this.word.key]
			: this.#groups.find((item) => item.key === this.#groupKey)?.status
	);
	readonly meaning = $derived(
		this.word
			? this.word.meaning
			: this.wholeBubble
				? this.bubble.translation
				: (this.bubble.selectionMeanings?.[`${this.range!.from}-${this.range!.to}`] ?? 'No meaning')
	);
	readonly clip = $derived(audioFor(this.bubble, this.range));
	readonly canDismiss = $derived(this.#focus.range !== null || this.#playback !== null);

	get playback() {
		return this.#playback;
	}

	get audioError() {
		return this.#audioError;
	}

	readonly highlights = $derived.by(() => {
		const playback = this.#playback;
		const regular: HighlightMark[] = [];
		const dimmed: HighlightMark[] = [];
		let spoken: HighlightMark | undefined;
		for (const item of this.bubbles) {
			for (const visible of item.words) {
				const isSpoken = playback?.wordId === visible.id;
				const selected = this.selectedWords.has(visible.id);
				const inPlayback = !!playback?.wordId && playback.words.has(visible.id);
				const outsideSelection =
					item.id === this.bubble.id && this.selectedWords.size > 0 && !selected;
				const tone = statusClass(
					isSpoken ? this.#statuses[visible.key] : this.statusOf(item, visible)
				);
				if (!tone && !selected && !inPlayback) continue;
				const mark = { word: visible, tone, spoken: isSpoken };
				if (isSpoken) spoken = mark;
				else if (inPlayback || outsideSelection) dimmed.push(mark);
				else regular.push(mark);
			}
		}
		return { regular, dimmed, spoken };
	});

	heard(bubble: Bubble) {
		return this.#heard.has(bubble.id);
	}

	statusOf = (bubble: Bubble, word: Word): Status => {
		const covering = this.#groups.reduce<Group | null>((match, item) => {
			if (
				item.bubbleId !== bubble.id ||
				item.status === 5 ||
				word.index < item.from ||
				word.index > item.to
			)
				return match;
			return !match || item.to - item.from >= match.to - match.from ? item : match;
		}, null);
		return covering?.status ?? this.#statuses[word.key];
	};

	select = (bubble: Bubble, word?: Word) => {
		this.#focus = {
			bubbleId: bubble.id,
			range: word ? { from: word.index, to: word.index } : null
		};
		if (word) {
			this.#encounter(word.key);
			this.play(word.audio);
		}
	};

	setStatus = (status: Status | undefined) => {
		const word = this.word;
		if (word) {
			if (status !== undefined) this.#statuses = { ...this.#statuses, [word.key]: status };
			this.clearChoice();
			return;
		}
		const key = this.#groupKey;
		const remaining = this.#groups.filter((item) => item.key !== key);
		this.#groups =
			status === undefined
				? remaining
				: [...remaining, { key, bubbleId: this.bubble.id, ...this.#groupRange, status }];
		this.clearChoice();
	};

	play = (clip: Clip | undefined = this.clip) => {
		this.#startAudio(clip);
		const heard = this.bubbles.find((item) => item.audio && item.audio === clip);
		if (heard && !this.#heard.has(heard.id)) this.#heard = setOf([...this.#heard, heard.id]);
	};

	clearChoice = () => {
		this.#stopAudio();
		if (this.#focus.range !== null) this.#focus = { ...this.#focus, range: null };
	};

	press(pointer: number, spot: WordSpot, at: Point) {
		this.#swallowClick = false;
		this.#gesture = { pointer, spot, endpoint: spot.index, start: at, moved: false };
	}

	move(pointer: number, spot: WordSpot | undefined, at: Point) {
		const gesture = this.#gesture;
		if (gesture?.pointer !== pointer) return;
		const range = this.#advance(gesture, spot, at);
		if (!range) return;
		const draft = this.#draft;
		if (draft?.bubble !== range.bubble || draft.from !== range.from || draft.to !== range.to)
			this.#draft = range;
	}

	release(pointer: number, spot: WordSpot | undefined, at: Point) {
		const gesture = this.#gesture;
		if (gesture?.pointer !== pointer) return;
		const range = this.#advance(gesture, spot, at);
		this.#gesture = null;
		if (!range) return;
		this.#swallowClick = true;
		this.#commit(range);
		this.#draft = null;
	}

	cancel(pointer: number) {
		const gesture = this.#gesture;
		if (gesture?.pointer !== pointer) return;
		this.#gesture = null;
		this.#swallowClick = gesture.moved;
		this.#draft = null;
	}

	clickMayPassAndReset() {
		if (!this.#swallowClick) return true;
		this.#swallowClick = false;
		return false;
	}

	readonly frameHandlers = {
		onpointerdown: (event: PointerEvent) => {
			if (!event.isPrimary || event.button !== 0) return;
			this.#swallowClick = false;
			const found = spotAt(event.target as Element);
			if (!found) return;
			this.press(event.pointerId, found.spot, pointOf(event));
			found.button.setPointerCapture(event.pointerId);
		},
		onpointermove: (event: PointerEvent) => {
			this.move(event.pointerId, this.#spotUnder(event), pointOf(event));
		},
		onpointerup: (event: PointerEvent) => {
			this.release(event.pointerId, this.#spotUnder(event), pointOf(event));
		},
		onpointercancel: (event: PointerEvent) => this.cancel(event.pointerId),
		onlostpointercapture: (event: PointerEvent) => this.cancel(event.pointerId),
		onclickcapture: (event: MouseEvent) => {
			if (event.detail === 0 || this.clickMayPassAndReset()) return;
			event.preventDefault();
			event.stopPropagation();
		},
		onkeydown: (event: Pick<KeyboardEvent, 'key'>) => {
			if (event.key === 'Escape') this.clearChoice();
		}
	};

	listenForBlankClicks() {
		const clearWhenBlank = (event: MouseEvent) => {
			if (event.defaultPrevented || !(event.target instanceof Element)) return;
			if (!event.target.closest(interactiveSelector)) this.clearChoice();
		};
		document.addEventListener('click', clearWhenBlank);
		return () => document.removeEventListener('click', clearWhenBlank);
	}

	attachAudio = (element: DemoAudio) => {
		this.#element = element;
		return () => {
			this.#audio = null;
			element.pause();
			if (this.#frame !== null) cancelAnimationFrame(this.#frame);
			this.#frame = null;
			this.#element = undefined;
		};
	};

	audioEnded = () => {
		if (this.#element?.ended) this.#stopAudio();
	};

	audioPaused = () => {
		if (this.#audio?.started && this.#element?.paused) this.#stopAudio();
	};

	audioFailed = () => {
		this.#failAudio(this.#audio);
	};

	#bubbleById(id: string) {
		return this.bubbles.find((item) => item.id === id)!;
	}

	#encounter(key: string) {
		const status = this.#statuses[key];
		if (status !== encountered(status))
			this.#statuses = { ...this.#statuses, [key]: encountered(status) };
	}

	#commit({ bubble: bubbleId, from, to }: DragRange) {
		const bubble = this.#bubbleById(bubbleId);
		const range = { from, to };
		this.#focus = { bubbleId, range };
		if (from === to) this.#encounter(bubble.words[from].key);
		this.play(audioFor(bubble, range));
	}

	#spotUnder(event: PointerEvent) {
		if (this.#gesture?.pointer !== event.pointerId) return;
		return spotAt(document.elementFromPoint(event.clientX, event.clientY))?.spot;
	}

	#advance(gesture: Gesture, spot: WordSpot | undefined, at: Point) {
		if (!gesture.moved) {
			if (Math.hypot(at.x - gesture.start.x, at.y - gesture.start.y) < dragThreshold) return;
			gesture.moved = true;
			this.#stopAudio();
		}
		if (spot?.bubble === gesture.spot.bubble && spot.surface === gesture.spot.surface)
			gesture.endpoint = spot.index;
		return rangeOf(gesture);
	}

	#startAudio(clip: Clip | undefined) {
		const element = this.#element;
		if (!element || !clip) return;
		const words = setOf(clip.starts.map((start) => start.id));
		const session: AudioSession = {
			clip,
			words,
			wordId: null,
			started: false,
			source: absoluteUrl(clip.url)
		};
		this.#audio = session;
		this.#audioError = false;
		this.#playback = { clip, words, wordId: null };
		try {
			const navigatorWithSession = navigator as Navigator & { audioSession?: { type: string } };
			if (navigatorWithSession.audioSession) navigatorWithSession.audioSession.type = 'playback';
			element.src = session.source;
			element.defaultPlaybackRate = clip.rate;
			element.playbackRate = clip.rate;
			element.preservesPitch = true;
			element.play()?.catch(() => this.#failAudio(session));
			if (this.#frame === null) this.#frame = requestAnimationFrame(this.#tick);
		} catch {
			this.#failAudio(session);
		}
	}

	#tick = () => {
		this.#frame = null;
		const session = this.#audio;
		const element = this.#element;
		if (!session || !element) return;
		if (element.currentSrc === session.source && !element.paused && element.readyState >= 2) {
			session.started = true;
			const time = element.currentTime;
			const wordId =
				session.clip.starts.findLast((start) => start.at <= time)?.id ??
				session.clip.starts[0]?.id ??
				null;
			if (wordId !== session.wordId) {
				session.wordId = wordId;
				this.#playback = { clip: session.clip, words: session.words, wordId };
			}
		}
		this.#frame = requestAnimationFrame(this.#tick);
	};

	#stopAudio() {
		this.#audio = null;
		if (this.#frame !== null) {
			cancelAnimationFrame(this.#frame);
			this.#frame = null;
		}
		this.#element?.pause();
		this.#playback = null;
	}

	#failAudio(session: AudioSession | null) {
		if (!session || this.#audio !== session) return;
		this.#stopAudio();
		this.#audioError = true;
	}
}
