import { defineConfig } from 'cf/config';

export default defineConfig({
	worker: {
		name: 'personal-website',
		compatibilityDate: '2026-11-30',
		workersDev: true,
		previewUrls: true,
		domains: ['www.paulyoung.fun', 'paulyoung.fun']
	}
});
