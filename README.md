# paulyoung.fun

My personal website: a static SvelteKit site deployed to Cloudflare at [paulyoung.fun](https://paulyoung.fun).

The homepage introduces [manga.paulyoung.fun](https://manga.paulyoung.fun) with a playable page nine sample copied from [glowing-octo-adventure](https://github.com/PaulDanielYoung/glowing-octo-adventure). The sample's artwork, clips and data in `src/lib/manga/` are the promotional sample approved in glowing-octo-adventure#1271. Keep them byte-identical and add nothing beyond that scope. If that permission is withdrawn, remove them here as well.

## Developing

```bash
npm install
npm run dev
```

## Checking

```bash
npm test
npm run check
npm run lint
```

## Deploying

```bash
npm run deploy
```

This builds the site into `build/` and deploys it with `cf deploy`.
