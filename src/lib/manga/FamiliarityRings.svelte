<script lang="ts">
	import type { Status } from './vocabulary.ts';
	import { statusClass } from './manga-hero-levels.ts';

	let {
		levels = ['new', 1, 2, 3, 4],
		startRadius = 244,
		step = 55,
		strokeWidth = 1.8,
		arcOpacity = 0.4,
		trackOpacity = 0.5,
		baseDuration = 12,
		durationStep = 3,
		angleOffset = -80,
		angleStep = 71,
		arcSpan = 90,
		class:
			className = 'top-1/2 left-1/2 size-[57rem] -translate-x-1/2 -translate-y-1/2 mask-[radial-gradient(closest-side,white_85%,transparent_100%)]'
	}: {
		levels?: readonly Status[];
		startRadius?: number;
		step?: number;
		strokeWidth?: number;
		arcOpacity?: number;
		trackOpacity?: number;
		baseDuration?: number;
		durationStep?: number;
		angleOffset?: number;
		angleStep?: number;
		arcSpan?: number;
		class?: string;
	} = $props();

	const id = $props.id();
	const endAngle = $derived((arcSpan * Math.PI) / 180);
	const rings = $derived(
		levels.map((level, index) => {
			const radius = startRadius + index * step;
			const endX = Number((500 + radius * Math.sin(endAngle)).toFixed(2));
			const endY = Number((500 - radius * Math.cos(endAngle)).toFixed(2));
			return {
				level,
				index,
				radius,
				endX,
				endY,
				gradient: `${id}-ring-${index}`
			};
		})
	);
</script>

<svg
	viewBox="0 0 1000 1000"
	aria-hidden="true"
	class={['pointer-events-none absolute -z-10 max-w-none', className]}
	fill="none"
>
	{#each rings as { level, index, radius, endX, endY, gradient } (index)}
		<g>
			<defs>
				<linearGradient
					id={gradient}
					x1="500"
					y1={500 - radius}
					x2={endX}
					y2={endY}
					gradientUnits="userSpaceOnUse"
				>
					<stop
						class={statusClass(level)}
						style:stop-color="var(--status-page)"
						stop-opacity={arcOpacity}
					/>
					<stop
						class={statusClass(level)}
						offset="1"
						style:stop-color="var(--status-page)"
						stop-opacity="0"
					/>
				</linearGradient>
			</defs>
			<circle cx="500" cy="500" r={radius} stroke="#d4d4d4" stroke-opacity={trackOpacity} />
			<g transform={`rotate(${index * angleStep + angleOffset} 500 500)`}>
				<g
					class="motion-safe:animate-spin"
					style:transform-origin="500px 500px"
					style:animation-duration={`${baseDuration + index * durationStep}s`}
					style:animation-direction={index % 2 ? 'reverse' : 'normal'}
				>
					{#each [0, 180] as turn (turn)}
						<path
							d={`M 500 ${500 - radius} A ${radius} ${radius} 0 0 1 ${endX} ${endY}`}
							transform={`rotate(${turn} 500 500)`}
							stroke={`url(#${gradient})`}
							stroke-width={strokeWidth}
							stroke-linecap="round"
						/>
					{/each}
				</g>
			</g>
		</g>
	{/each}
</svg>
