# Робота з API у фронтенді

Джерело істини для endpoint-ів — `des-docs/openapi.yaml`. Тут лише те, як фронтенд із ними працює.

## Дві точки входу

| Де виконується | Файл | Використання |
| --- | --- | --- |
| Сервер | `src/lib/server/api.ts` → `apiFetch(event, path)` | `+page.server.ts`, `+page.ts` з `ssr = true` |
| Браузер | `src/lib/api.ts` → `api<T>(path, init)` | події, форми, CSR-сторінки |

Обидві ходять лише на відносний `/api`. У dev це проксі Vite на `localhost:8787`, у production — service binding `API` на Worker `des-backend` (ADR-0006). Абсолютні URL бекенду в коді не використовуються.

`apiFetch` не додає cookies й заголовків від імені користувача. Тому приватні сторінки рендеряться на клієнті: вони беруть дані через `api()` з access token у пам'яті.

## Сесія

- `POST /auth/login` повертає `accessToken`; він живе в пам'яті модуля `src/lib/api.ts`.
- Refresh token — `HttpOnly; Secure; SameSite=Lax` cookie, яку ставить бекенд. `localStorage` не використовується.
- `refreshAccessToken()` викликається один раз після `401`, далі запит повторюється. Паралельні виклики ділять один `fetch`.
- `src/lib/session.svelte.ts` тримає `session.user` і `session.restored`. `restoreSession()` виконується в `+layout.svelte` при монтуванні.

## Помилки

`ApiError` містить `status`, `code`, `details`, `requestId`. Показуй `code` для логіки, `message` — для тексту, `requestId` — для підтримки. Коди стабільні, тексти ні (PRODUCT_SPEC 7.2).

## Правила

- Ціну, знижку й доставку рахує бекенд (`POST /cart/quote`). Клієнт їх не дублює.
- Ролі й права — з `permissions` у профілі; кнопки ховаються за `session.has(permission)`, бекенд перевіряє повторно.
- Нові типи — в `#lib/catalog.ts`, `#lib/auth.ts` або новий модуль домену; не тримай їх у компонентах.
- Новий endpoint: тип → виклик через `api`/`apiFetch` → стан помилки з `code` і `requestId` → тест на чисту логіку, якщо вона є.

## Перевірка

`bun run check` (типи й Svelte), `bun test` (чисті функції), `bun run build`.
