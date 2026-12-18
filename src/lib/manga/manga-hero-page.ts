import data from './manga-hero-data.json';
import type { Status } from './vocabulary.ts';

export type Region = { x: number; y: number; w: number; h: number };
export type Clip = { url: string; rate: number; starts: { id: string; at: number }[] };
export type Word = {
	id: string;
	index: number;
	key: string;
	text: string;
	meaning: string;
	regions: Region[];
	highlightRegions: Region[];
	audio?: Clip;
	level: Status;
};
export type Segment = {
	word?: string;
	text?: string;
	romaji?: string;
	opening?: string;
	punctuation?: string;
	characters?: { text: string; romaji: string; unprinted?: boolean }[];
};
export type Bubble = {
	id: string;
	translation: string;
	selectionMeanings?: Record<string, string>;
	buttonPoint?: { x: number; y: number };
	audio?: Clip;
	selectionClips: Record<string, Clip>;
	words: Word[];
	segments: Segment[];
};
export type Range = { from: number; to: number };

export const demoClipUrls = new Map(
	Object.entries(
		import.meta.glob<string>('./demo/audio/*.webm', {
			query: '?url',
			import: 'default',
			eager: true
		})
	).map(([path, url]) => [path.split('/').pop()!, url])
);

function bundled(clip: Clip): Clip {
	const url = demoClipUrls.get(clip.url);
	if (!url) throw new Error(`Missing demo clip ${clip.url}`);
	return { ...clip, url };
}

const source = data as unknown as { width: number; height: number; bubbles: Bubble[] };

export const page = {
	...source,
	bubbles: source.bubbles.map((bubble) => ({
		...bubble,
		audio: bubble.audio && bundled(bubble.audio),
		selectionClips: Object.fromEntries(
			Object.entries(bubble.selectionClips).map(([range, clip]) => [range, bundled(clip)])
		),
		words: bubble.words.map((word) => ({ ...word, audio: word.audio && bundled(word.audio) }))
	}))
};

export function audioFor(bubble: Bubble, range: Range | null) {
	if (!range || (range.from === 0 && range.to === bubble.words.length - 1)) return bubble.audio;
	if (range.from === range.to) return bubble.words[range.from].audio;
	return bubble.selectionClips[`${range.from}-${range.to}`];
}
