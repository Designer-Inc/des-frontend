# des-frontend

SvelteKit 3 на Cloudflare Workers: SSR для публічних сторінок, CSR для конструктора й робочих панелей, same-origin `/api` proxy на `des-backend`.

Перед роботою: [CONTRIBUTING.md](CONTRIBUTING.md).

## Що вже працює

- Каталог, картка товару, пошук, сторінка авторських дизайнів.
- Конструктор: upload, текст, 5 шрифтів, колір, розмір, вирівнювання, шари, undo/redo, autosave, DPI, прев'ю.
- Кошик, checkout, картка/банківський переказ, історія замовлень, рахунок PDF.
- B2B: реквізити, бібліотека векторних логотипів, пробний зразок, персоналізація списком імен.
- Автор: публікація, fork, скарги, версії, статистика й винагорода.
- Модерація: дизайни, замовлення, скарги.
- Адмінка: каталог, замовлення, друк, користувачі, аудит, дашборд, винагороди авторів.
- Акаунт: профіль, аватар, видалення акаунта, відновлення пароля, опційний Google-вхід.

Публічні сторінки кешуються на 60 секунд, приватні не кешуються.

## Локально

Потрібен backend на `http://localhost:8787`.

```bash
bun install
bun run dev
```

Frontend: `http://localhost:5173`. Vite проксіює `/api` на backend.

Опційний Google-вхід вмикається змінною `VITE_GOOGLE_CLIENT_ID`. Без неї кнопка не показується.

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

## Команда

Склад на момент релізу v1.0.2.

| Учасник | Роль |
| --- | --- |
| Владислав Майданюк | PM/PO |
| Євгеній Цасюк | BA |
| Артем Сириця | UX/UI |
| Роман Кордибан | Tech Lead, Scrum Master |
| Микита Павлюк | Frontend |
| Богдан Луханін | Backend |
| Влад Курашев | Backend |
| Артем Приутеса | QA |
