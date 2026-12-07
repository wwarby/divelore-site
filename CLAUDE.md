# Divelore website

The marketing site for Divelore at https://divelore.app: plain Jekyll 4, built and hosted by Vercel
(team `william-warby-s-projects`, project `divelore-site`). Every push to `main` deploys to
production; pull requests get preview deployments. Hosting, domains and DNS are in `README.md`.

## Rules

- **Keep only the latest Vercel deployment.** Old builds once filled William's Vercel storage, and
  he doesn't want a build history. After every release (a merge to `main` that reaches production),
  delete every other deployment of this project, previews and failed builds included, so only the
  live production deployment remains. The project's retention policy is set to 1 day for every
  deployment type as a backstop, so anything missed expires on its own; don't raise it.
- **No cookie banner.** Only cookieless, personal-data-free tools: Vercel Web Analytics, Speed
  Insights and Sentry error reporting (`_layouts/base.html`, `_includes/sentry.html`). Sentry runs
  errors-only and storage-free: no tracing, replay, sessions, logs, PII, cookies, localStorage or
  sessionStorage. Don't add anything that sets cookies, stores identifiers or loads trackers.
- `divelore.app` stays the marketing site. A future web app goes on `app.divelore.app` as its own
  Vercel project.
- Self-hosted fonts and assets only. The one external script is Sentry's loader from its EU CDN.
- Feature branches and PRs, conventional commits.
