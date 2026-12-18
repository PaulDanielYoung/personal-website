import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeroDemoSession, type DemoAudio } from './hero-demo.svelte.ts';
import type { Status } from './vocabulary.ts';
import type { Bubble, Clip, Word } from './manga-hero-page.ts';

function clip(name: string, ids: string[]): Clip {
	return { url: `${name}.webm`, rate: 1, starts: ids.map((id, index) => ({ id, at: index })) };
}

function makeBubble(id: string, statuses: Status[]): Bubble {
	const words: Word[] = statuses.map((status, index) => ({
		id: `${id}-w${index}`,
		index,
		key: `ja/${id}/${index}`,
		text: `${id}${index}`,
		meaning: `${id} word ${index}`,
		regions: [],
		highlightRegions: [],
		audio: clip(`${id}-w${index}`, [`${id}-w${index}`]),
		level: status
	}));
	const ids = words.map((word) => word.id);
	const selectionClips: Record<string, Clip> = {};
	for (let from = 0; from < words.length; from++)
		for (let to = from + 1; to < words.length; to++)
			selectionClips[`${from}-${to}`] = clip(`${id}-${from}-${to}`, ids.slice(from, to + 1));
	return {
		id,
		translation: `${id} translation`,
		selectionMeanings: { '1-2': `${id} middle` },
		audio: clip(id, ids),
		selectionClips,
		words,
		segments: []
	};
}

function fakeAudio() {
	let playing: (() => void) | undefined;
	let failing: (() => void) | undefined;
	const element: { -readonly [Key in keyof DemoAudio]: DemoAudio[Key] } = {
		src: '',
		get currentSrc() {
			return this.src;
		},
		paused: true,
		ended: false,
		readyState: 0,
		currentTime: 0,
		defaultPlaybackRate: 1,
		playbackRate: 1,
		preservesPitch: false,
		play() {
			this.paused = true;
			return new Promise<void>((resolve, reject) => {
				playing = () => {
					this.paused = false;
					this.readyState = 4;
					resolve();
				};
				failing = () => reject(new Error('blocked'));
			});
		},
		pause() {
			this.paused = true;
		}
	};
	return {
		element,
		start: () => playing?.(),
		reject: () => failing?.()
	};
}

let frames: Map<number, FrameRequestCallback>;

function runFrame() {
	const due = [...frames.values()];
	frames.clear();
	for (const callback of due) callback(0);
}

beforeEach(() => {
	frames = new Map();
	let next = 0;
	vi.stubGlobal('document', { baseURI: 'https://demo.test/' });
	vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
		frames.set(++next, callback);
		return next;
	});
	vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
});

afterEach(() => {
	vi.unstubAllGlobals();
});

function demo() {
	const first = makeBubble('b1', ['new', 2, 3, 4]);
	const second = makeBubble('b2', [1, 2]);
	return { first, second, session: new HeroDemoSession([first, second]) };
}

describe('a Word Tap', () => {
	it('focuses the Word, shows its meaning and records a New Word as 1', () => {
		const { first, session } = demo();
		expect(session.statusOf(first, first.words[0])).toBe('new');

		session.select(first, first.words[0]);

		expect(session.bubble).toBe(first);
		expect(session.word).toBe(first.words[0]);
		expect(session.range).toEqual({ from: 0, to: 0 });
		expect(session.meaning).toBe('b1 word 0');
		expect(session.clip).toBe(first.words[0].audio);
		expect(session.status).toBe(1);
		expect(session.statusOf(first, first.words[0])).toBe(1);
	});

	it('leaves a Word already recorded at its Status', () => {
		const { first, session } = demo();
		session.select(first, first.words[2]);
		expect(session.status).toBe(3);
	});
});

describe('a Selection drag', () => {
	it('shows the dragged run while dragging and commits it as the Selection on release', () => {
		const { first, session } = demo();
		session.press(1, { bubble: 'b1', surface: 'page', index: 1 }, { x: 0, y: 0 });
		session.move(1, { bubble: 'b1', surface: 'page', index: 2 }, { x: 2, y: 0 });
		expect(session.range).toBeNull();

		session.move(1, { bubble: 'b1', surface: 'page', index: 2 }, { x: 20, y: 0 });
		expect(session.range).toEqual({ from: 1, to: 2 });

		session.release(1, { bubble: 'b1', surface: 'page', index: 3 }, { x: 40, y: 0 });
		expect(session.bubble).toBe(first);
		expect(session.range).toEqual({ from: 1, to: 3 });
		expect(session.word).toBeNull();
		expect(session.wholeBubble).toBe(false);
		expect(session.meaning).toBe('No meaning');
		expect(session.clip).toBe(first.selectionClips['1-3']);
		expect([...session.selectedWords]).toEqual(['b1-w1', 'b1-w2', 'b1-w3']);
		expect(session.clickMayPassAndReset()).toBe(false);
		expect(session.clickMayPassAndReset()).toBe(true);
	});

	it('keeps to its own Bubble and surface and runs backwards from the anchor', () => {
		const { session } = demo();
		session.press(1, { bubble: 'b1', surface: 'card', index: 2 }, { x: 0, y: 0 });
		session.move(1, { bubble: 'b1', surface: 'card', index: 1 }, { x: 0, y: 30 });
		session.move(1, { bubble: 'b2', surface: 'card', index: 0 }, { x: 0, y: 60 });
		session.move(1, { bubble: 'b1', surface: 'page', index: 3 }, { x: 0, y: 90 });
		session.release(1, undefined, { x: 0, y: 99 });

		expect(session.range).toEqual({ from: 1, to: 2 });
		expect(session.meaning).toBe('b1 middle');
	});

	it('ignores other pointers and drops the draft when cancelled', () => {
		const { session } = demo();
		session.press(1, { bubble: 'b1', surface: 'page', index: 0 }, { x: 0, y: 0 });
		session.move(2, { bubble: 'b1', surface: 'page', index: 3 }, { x: 50, y: 0 });
		expect(session.range).toBeNull();

		session.move(1, { bubble: 'b1', surface: 'page', index: 2 }, { x: 50, y: 0 });
		session.cancel(1);
		expect(session.range).toBeNull();
		expect(session.clickMayPassAndReset()).toBe(false);
	});

	it('records a New Word as 1 when the drag ends on the Word it started on', () => {
		const { first, session } = demo();
		session.press(1, { bubble: 'b1', surface: 'page', index: 0 }, { x: 0, y: 0 });
		session.release(1, { bubble: 'b1', surface: 'page', index: 0 }, { x: 10, y: 0 });

		expect(session.word).toBe(first.words[0]);
		expect(session.status).toBe(1);
	});
});

describe('a group Status', () => {
	function selectRun(session: HeroDemoSession, from: number, to: number) {
		session.press(1, { bubble: 'b1', surface: 'page', index: from }, { x: 0, y: 0 });
		session.release(1, { bubble: 'b1', surface: 'page', index: to }, { x: 50, y: 0 });
	}

	it('tints every Word in the Selection and clears the choice once set', () => {
		const { first, second, session } = demo();
		selectRun(session, 1, 2);
		expect(session.status).toBeUndefined();

		session.setStatus(4);

		expect(session.range).toBeNull();
		expect(first.words.map((word) => session.statusOf(first, word))).toEqual(['new', 4, 4, 4]);
		expect(second.words.map((word) => session.statusOf(second, word))).toEqual([1, 2]);
		selectRun(session, 1, 2);
		expect(session.status).toBe(4);
	});

	it('lets the longest covering group win, ties going to the latest, and Known groups fall through', () => {
		const { first, session } = demo();
		selectRun(session, 0, 3);
		session.setStatus(2);
		selectRun(session, 1, 2);
		session.setStatus(3);
		expect(first.words.map((word) => session.statusOf(first, word))).toEqual([2, 2, 2, 2]);

		selectRun(session, 2, 3);
		session.setStatus(1);
		selectRun(session, 0, 1);
		session.setStatus(5);
		expect(first.words.map((word) => session.statusOf(first, word))).toEqual([2, 2, 2, 2]);

		selectRun(session, 0, 3);
		session.setStatus(undefined);
		expect(first.words.map((word) => session.statusOf(first, word))).toEqual(['new', 3, 1, 1]);
	});

	it('sets the whole Bubble when nothing is selected', () => {
		const { second, session } = demo();
		session.select(second);
		session.setStatus(3);

		expect(second.words.map((word) => session.statusOf(second, word))).toEqual([3, 3]);
		session.select(second);
		expect(session.status).toBe(3);
	});

	it('changes a Word but never removes its Status', () => {
		const { first, session } = demo();
		session.select(first, first.words[3]);
		session.setStatus('ignored');
		expect(session.statusOf(first, first.words[3])).toBe('ignored');

		session.select(first, first.words[3]);
		session.setStatus(undefined);
		expect(session.statusOf(first, first.words[3])).toBe('ignored');
		expect(session.range).toBeNull();
	});

	it('shows group tints in the page Highlights, leaving untinted Words out', () => {
		const { first, session } = demo();
		selectRun(session, 0, 1);
		session.setStatus(5);
		session.select(first, first.words[3]);
		session.setStatus('ignored');
		selectRun(session, 2, 3);
		session.setStatus(2);

		const tones = Object.fromEntries(
			session.highlights.regular.map((mark) => [mark.word.id, mark.tone])
		);
		expect(tones).toEqual({
			'b1-w0': 'new',
			'b1-w1': 'status-2',
			'b1-w2': 'status-2',
			'b1-w3': 'status-2',
			'b2-w0': 'status-1',
			'b2-w1': 'status-2'
		});
	});
});

describe('playing a Bubble whole', () => {
	it('marks only that Bubble Heard, and only a whole-Bubble play does', () => {
		const { first, second, session } = demo();
		session.attachAudio(fakeAudio().element);

		session.select(first, first.words[1]);
		session.play();
		expect(session.heard(first)).toBe(false);

		session.select(first);
		session.play();
		expect(session.heard(first)).toBe(true);
		expect(session.heard(second)).toBe(false);
	});

	it('marks a Bubble Heard when a drag selects all its Words', () => {
		const { second, session } = demo();
		session.press(1, { bubble: 'b2', surface: 'card', index: 0 }, { x: 0, y: 0 });
		session.release(1, { bubble: 'b2', surface: 'card', index: 1 }, { x: 50, y: 0 });

		expect(session.wholeBubble).toBe(true);
		expect(session.meaning).toBe('b2 translation');
		expect(session.heard(second)).toBe(true);
	});
});

describe('the Spoken mark', () => {
	it('waits for the clip to start, then follows it Word by Word, dimming the rest of the clip', async () => {
		const { first, session } = demo();
		const audio = fakeAudio();
		session.attachAudio(audio.element);
		session.select(first);
		session.play();

		expect(audio.element.src).toBe('https://demo.test/b1.webm');
		expect(session.playback?.clip).toBe(first.audio);
		expect(session.playback?.wordId).toBeNull();
		runFrame();
		expect(session.playback?.wordId).toBeNull();

		audio.start();
		await Promise.resolve();
		audio.element.currentTime = 1.5;
		runFrame();
		expect(session.playback?.wordId).toBe('b1-w1');
		expect(session.highlights.spoken?.word.id).toBe('b1-w1');
		expect(session.highlights.spoken?.tone).toBe('status-2');
		expect(session.highlights.dimmed.map((mark) => mark.word.id)).toEqual([
			'b1-w0',
			'b1-w2',
			'b1-w3'
		]);

		audio.element.currentTime = 3.2;
		runFrame();
		expect(session.highlights.spoken?.word.id).toBe('b1-w3');
	});

	it('clears when the clip ends or is paused after starting', async () => {
		const { first, session } = demo();
		const audio = fakeAudio();
		session.attachAudio(audio.element);
		session.select(first);
		session.play();
		audio.start();
		await Promise.resolve();
		runFrame();
		expect(session.playback?.wordId).toBe('b1-w0');

		audio.element.paused = true;
		session.audioPaused();
		expect(session.playback).toBeNull();
		expect(session.highlights.spoken).toBeUndefined();
		expect(frames.size).toBe(0);

		session.play();
		audio.element.ended = true;
		session.audioEnded();
		expect(session.playback).toBeNull();
	});

	it('stops as soon as a drag moves past the threshold', () => {
		const { first, session } = demo();
		const audio = fakeAudio();
		session.attachAudio(audio.element);
		session.select(first);
		session.play();

		session.press(1, { bubble: 'b1', surface: 'page', index: 0 }, { x: 0, y: 0 });
		expect(session.playback).not.toBeNull();
		session.move(1, { bubble: 'b1', surface: 'page', index: 1 }, { x: 10, y: 0 });
		expect(session.playback).toBeNull();
		expect(audio.element.paused).toBe(true);
	});
});

describe('a failed play', () => {
	it('shows the audio error until the next play', async () => {
		const { first, session } = demo();
		const audio = fakeAudio();
		session.attachAudio(audio.element);
		session.select(first);
		session.play();
		audio.reject();
		await Promise.resolve();
		await Promise.resolve();

		expect(session.audioError).toBe(true);
		expect(session.playback).toBeNull();

		session.play();
		expect(session.audioError).toBe(false);
	});

	it('ignores an error event from an element it has stopped using', () => {
		const { session } = demo();
		session.attachAudio(fakeAudio().element);
		session.audioFailed();
		expect(session.audioError).toBe(false);
	});
});

describe('dismissing the choice', () => {
	it('can dismiss only while a Word or Selection is chosen or audio is playing', () => {
		const { first, session } = demo();
		session.attachAudio(fakeAudio().element);
		expect(session.canDismiss).toBe(false);

		session.select(first);
		session.play();
		expect(session.canDismiss).toBe(true);
		session.clearChoice();
		expect(session.canDismiss).toBe(false);

		session.select(first, first.words[2]);
		expect(session.canDismiss).toBe(true);
	});

	it('clearChoice stops the audio and returns to the whole Bubble, keeping its Bubble', () => {
		const { second, session } = demo();
		session.attachAudio(fakeAudio().element);
		session.select(second, second.words[1]);

		session.clearChoice();

		expect(session.bubble).toBe(second);
		expect(session.range).toBeNull();
		expect(session.playback).toBeNull();
		expect(session.meaning).toBe('b2 translation');
	});

	it('Escape on the playground clears the choice', () => {
		const { first, session } = demo();
		session.select(first, first.words[1]);

		session.frameHandlers.onkeydown({ key: 'Enter' });
		expect(session.range).toEqual({ from: 1, to: 1 });

		session.frameHandlers.onkeydown({ key: 'Escape' });
		expect(session.range).toBeNull();
	});
});
