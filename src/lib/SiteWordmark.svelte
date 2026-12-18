<script lang="ts">
	import { resolve } from '$app/paths';
</script>

<a href={resolve('/')} class="wordmark">paulyoung.fun</a>

<style>
	.wordmark {
		display: inline-block;
		padding-bottom: 7px;
		color: var(--color-neutral-900);
		font-size: clamp(1rem, 4.8vw, 1.25rem);
		font-weight: 700;
		line-height: 1.75rem;
		letter-spacing: -0.01em;
		text-decoration: none;
		white-space: nowrap;
		-webkit-tap-highlight-color: transparent;
		background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='7' viewBox='0 0 16 7'%3E%3Cpath d='M0 3.5 C4 0 4 0 8 3.5 S12 7 16 3.5' fill='none' stroke='%2306b6d4' stroke-width='2.2' stroke-linecap='round'/%3E%3C/svg%3E")
			repeat-x 0 100% / 16px 7px;
	}
	.wordmark:hover,
	.wordmark:focus-visible {
		animation: wave 0.7s linear infinite;
	}
	@keyframes wave {
		to {
			background-position-x: 16px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.wordmark:hover,
		.wordmark:focus-visible {
			animation: none;
		}
	}
</style>
