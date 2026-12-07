# Divelore website

The website for Divelore, the dive log for iPhone, Apple Watch, iPad and Android, live at
[divelore.wwarby.com](https://divelore.wwarby.com). For now it's a single "coming soon" page in the
app's Sunlit Shallows style.

It's a plain Jekyll site that GitHub Pages builds on every push to `main`, the same setup as
[rainbow-yatzy.wwarby.com](https://github.com/wwarby/rainbow-yatzy-site) and
[sunnyputt.wwarby.com](https://github.com/wwarby/sunnyputt-site). There are no build tools to install:
edit, commit, push.

```
bundle install && bundle exec jekyll serve      # optional local preview at http://localhost:4000
```

## Where things are

| What | Where |
| --- | --- |
| Product name, tagline, developer | `_config.yml` |
| Coming soon page | `index.html` |
| Head, background art, footer | `_layouts/base.html` |
| Styles | `assets/css/site.css` |
| Icons | `favicon.svg` (source), `favicon.png`, `apple-touch-icon.png` (rendered by `scripts/render-icons.js`) |

When the app gets closer to launch, this grows into the full site (i18n, privacy, support form,
App Store and Play badges) following the rainbow-yatzy-site and sunnyputt-site layout.

## Hosting

GitHub Pages serves the `main` branch at the custom domain in `CNAME`. DNS for wwarby.com is on
Cloudflare: `divelore` is a CNAME to `wwarby.github.io`, DNS only (not proxied), so GitHub can issue
the HTTPS certificate.

## Credits

Font: [Plus Jakarta Sans](https://github.com/tokotype/PlusJakartaSans), SIL Open Font License,
self-hosted.
