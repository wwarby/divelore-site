# Divelore website

The website for Divelore, the dive log for iPhone, Apple Watch, iPad and Android, live at
[divelore.app](https://divelore.app): a home page with real app screenshots, pricing, a press kit,
privacy and support, in the app's Sunlit Shallows style.

It's a plain Jekyll site that Vercel builds on every push to `main` (pull requests get preview
deployments). The page layout follows [rainbow-yatzy-site](https://github.com/wwarby/rainbow-yatzy-site)
and [puttsy-site](https://github.com/wwarby/puttsy-site). There are no build tools to install:
edit, commit, push.

```
bundle install && bundle exec jekyll serve      # optional local preview at http://localhost:4000
```

## Where things are

| What | Where |
| --- | --- |
| Product name, tagline, developer | `_config.yml` |
| Home page (features, pricing) | `index.html` |
| Press kit | `press.html` |
| App screenshots | `assets/screens/` (from the app's `fastlane/screenshots/en-US` via `scripts/import-screens.py`) |
| Social card | `assets/og.png` (`node scripts/render-og.js`) |
| Head, background art, footer | `_layouts/base.html` |
| Styles | `assets/css/site.css` |
| Icons | `favicon.svg` (the app icon), `favicon.png`, `apple-touch-icon.png`, `assets/icon-256.png` (rendered by `scripts/render-icons.js`); `assets/icon-1024.png` from the app repo |

When the app gets closer to launch, this grows into the full site (i18n, privacy, support form,
App Store and Play badges) following the rainbow-yatzy-site and puttsy-site layout.

## Hosting

Vercel project `divelore-site` (team william-warby-s-projects), linked to this repo. Vercel detects
Jekyll from `vercel.json`, runs `bundle install` and `bundle exec jekyll build`, and serves `_site/`.

| Domain | What it does |
| --- | --- |
| `divelore.app` | The site. Registered through Vercel, which also runs its DNS. |
| `www.divelore.app` | 308 redirect to `divelore.app` |
| `divelore.wwarby.com` | 308 redirect to `divelore.app` (CNAME on Cloudflare to Vercel, DNS only) |

Web Analytics, Speed Insights and Sentry error reporting (project `divelore-site`) are on, all
cookie-free, so there is no cookie banner. The deployment retention
policy is 1 day for every type, and old deployments are deleted after each release, so only the live
build is kept (see `CLAUDE.md`).

`divelore.app` is the marketing site. If Divelore gets a web app, it goes on its own subdomain
(`app.divelore.app`) as a separate Vercel project, so the two deploy independently.

## Credits

Font: [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), SIL Open Font License,
self-hosted.
