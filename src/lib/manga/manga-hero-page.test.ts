import { expect, it } from 'vitest';
import { demoClipUrls, page, type Clip } from './manga-hero-page.ts';

const clips = page.bubbles.flatMap((bubble): Clip[] => [
	...(bubble.audio ? [bubble.audio] : []),
	...bubble.words.flatMap((word) => (word.audio ? [word.audio] : [])),
	...Object.values(bubble.selectionClips)
]);

it('plays every demo clip from a bundled Opus file and bundles no unused clip', () => {
	expect(demoClipUrls.size).toBeGreaterThan(0);
	for (const clip of clips) expect(clip.url).toMatch(/\/b\d-[\w-]+\.webm$/);
	expect(new Set(clips.map((clip) => clip.url))).toEqual(new Set(demoClipUrls.values()));
});
