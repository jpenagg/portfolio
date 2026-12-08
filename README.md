## Run (Astro)
`cd astro`
`npm install`
`npm run dev`

## Build
`cd astro`
`npm run build`

## Deploy (S3 + CloudFront)

The site at https://jpena.dev is hosted in `s3://jpena-portfolio-hugo`, behind
CloudFront distribution `E1PM39SMSCCPKG` (also serves `www.jpena.dev`).

From the repository root, with the `JPENA_*` variables loaded from your shell:

```sh
AWS_ACCESS_KEY_ID="$JPENA_AWS_ACCESS_KEY" \
AWS_SECRET_ACCESS_KEY="$JPENA_AWS_SECRET_ACCESS_KEY" \
npm --prefix astro run deploy
```

The deploy command builds the site, syncs hashed `_astro/` assets with immutable cache
headers (retaining old assets so visitors with cached HTML can still load them), syncs the
remaining files with `--delete` and `max-age=0, must-revalidate`, and requests a full
CloudFront cache invalidation. CloudFront may take a few minutes to finish clearing the cache.

Standard AWS CLI profiles or environment credentials also work with
`npm --prefix astro run deploy`.

Optional: set `TMDB_READ_TOKEN` in `astro/.env` or your shell environment to populate the
**Favorite watches** section on `/about/` at build time.

## Automated Deploy (GitHub Actions)

`.github/workflows/deploy.yml` builds and deploys automatically on every push to `master`,
on a daily schedule (`08:00 UTC` to refresh GitHub activity and TMDB favorites), and on manual
`workflow_dispatch`.

Configure either AWS OIDC (recommended) or access key secrets in GitHub repository settings:
- **OIDC**: set repository variable `AWS_ROLE_ARN` (and optionally `AWS_REGION`, default `us-east-1`)
- **Access keys**: set repository secrets `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`
- **Optional**: set repository secret `TMDB_READ_TOKEN` for `/about/` favorite watches
