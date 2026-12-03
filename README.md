# des-frontend

Мінімальний SvelteKit-каркас для DevOps: SSR, same-origin `/api` proxy на `des-backend`, деплой на Cloudflare Workers.

Перед роботою: [CONTRIBUTING.md](CONTRIBUTING.md).

UI ще не реалізований. Головна сторінка показує відповідь `/health` і потрібна лише для перевірки, що SSR і service binding працюють.

## Локально

Потрібен backend на `http://localhost:8787`.

```bash
bun install
bun run dev
```

Frontend: `http://localhost:5173`. Vite проксіює `/api` на backend.

```bash
bun run check
bun run build
```

## Деплой

```bash
bun run deploy
```

Cloudflare Worker `des-frontend`, custom domain `designer.r0ma.top`. У `wrangler.toml` є service binding `API` на Worker `des-backend`.

## CI/CD

`.github/workflows/frontend.yml`: `gitleaks` (скан усієї git-історії на секрети) і `check` + `build` на push/PR, `deploy` на push у `main` лише після зелених `gitleaks` і `check`.

Gitleaks запускається з офіційного образу `ghcr.io/gitleaks/gitleaks`, без ліцензії і без секретів. Якщо знайдено секрет, job падає, а SARIF-звіт (зі прихованими значеннями) зберігається як artifact `gitleaks-report`. Локально:

```bash
docker run --rm -v "$PWD:/repo" -w /repo ghcr.io/gitleaks/gitleaks:v8.30.1 git . --redact
```

Після `deploy` job `lighthouse` проганяє Lighthouse CI на `https://designer.r0ma.top/catalog` (мобільний профіль, емуляція 4G, 3 прогони) і падає, якщо медіанний FCP > 1,5 с (NFR-01). Налаштування в `lighthouserc.json`, звіти зберігаються як artifact `lighthouse-report`.

Потрібні GitHub Secrets:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

## Контракт

Джерело істини: [Designer-Inc/des-docs](https://github.com/Designer-Inc/des-docs), зокрема `adr/0006-sveltekit-hybrid.md`.
