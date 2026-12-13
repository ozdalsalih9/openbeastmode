# Open Beast Mode

## Build and verify

With Node.js 22 or later, run `npm ci` and `npm test`. The tests exercise the workout planner, build the static site, then check links, unique metadata, language clusters, structured data, and the sitemap. Run `npm run build` for a build alone.

Serve the contents of **dist/** at the origin root. The files in public/ are source templates. The Caddyfile serves the production build from /srv/openbeastmode and proxies the existing coach and counter endpoints. After deployment run `node tests/seo.cjs --live` against https://openbeastmode.com.

## Localized pages

- Edit titles, summaries and related plan headings in scripts/pages.json. The shared interface and workout translations live in public/lang.
- The routes, example profiles, language links, breadcrumbs and sitemap come from scripts/build.cjs. Keep old URLs working with a permanent redirect when changing a slug. Update the Caddyfile legacy language routes when adding locales.
- English uses / and doubles as the x-default language. Other planners use /{language}/. Each workout example links directly to equivalent examples in all languages.
- Only example data ships in the generated HTML. Never add saved personal plans, API URLs or query parameters to the sitemap.
