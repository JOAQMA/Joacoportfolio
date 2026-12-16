# JOAQO portfolio

Cloudflare Pages builds the production branch from the repository root with Node 24. Run `npm test && npm run build` and publish only `dist`. No secrets or external packages are required.

Run `npm run preview` to check the build on localhost port 4177. With the preview running, run `node joaqo-2/tools/audit-production.mjs /path/to/ffprobe` with ffmpeg alongside ffprobe.

For Cloudflare Workers, select production and repository root /. Build with npm run build and deploy with npx wrangler@4.175.0 deploy. The Wrangler configuration serves dist as static assets. Use npx wrangler@4.175.0 dev --local to preview.
