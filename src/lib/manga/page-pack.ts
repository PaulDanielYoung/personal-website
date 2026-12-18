export interface Point {
	x: number;
	y: number;
}

export type BubbleButtonTier = 'small' | 'medium' | 'large';

interface BubbleButtonSize {
	face: number;
	hit: number;
	icon: number;
	tick: number;
}

const BUBBLE_BUTTON_SIZES: Record<BubbleButtonTier, BubbleButtonSize> = {
	small: { face: 24, hit: 32, icon: 17, tick: 10 },
	medium: { face: 34, hit: 42, icon: 24, tick: 13 },
	large: { face: 34, hit: 40, icon: 24, tick: 13 }
};

export function bubbleButtonTier(width: number, coarsePointer: boolean): BubbleButtonTier {
	if (width < 600) return 'small';
	if (width < 1000 || coarsePointer) return 'medium';
	return 'large';
}

export function bubbleButtonSize(tier: BubbleButtonTier): BubbleButtonSize {
	return BUBBLE_BUTTON_SIZES[tier];
}
