# Окіл на Vercel

Спочатку випустіть сумісний API з `/readyz` за інструкцією `docs/render-deploy.md` у бекенді. Потім перевірте нову production-збірку фронтенду й перемкніть власний домен на перевірену версію.

## Локально

```powershell
bun install --frozen-lockfile
bun run test run src/tests/chatSocket.test.tsx src/tests/chatUrl.test.ts
$env:VITE_BACKEND_URL = "http://127.0.0.1:8000"
bun run build
bun run preview
```

Для локальної збірки перед запуском задайте `VITE_BACKEND_URL` на тестовий API, `VITE_MAPBOX_TOKEN` та інші потрібні змінні з `.env.example`. Якщо задано `VITE_CHAT_WS_URL`, він має вказувати на відповідний `/ws/chat`. Додайте точний origin preview до `CORS_ORIGINS` на API. В іншому терміналі виконайте `bun run smoke http://localhost:4173 http://127.0.0.1:8000`, підставивши фактичні адреси.

## Staged production

1. Запишіть URL поточної збірки та власний production-домен. У **Settings → Environments → Production → Branch Tracking** вимкніть **Auto-assign Custom Production Domains**. Перевірте Production Environment Variables. Staged-збірка використовує production-дані. Для першої репетиції використовуйте окремий Vercel-проєкт і тестовий API.
2. Після злиття в production-гілку відкрийте **Deployments → Staged**. Для ручного випуску з прив'язаного CLI замість Git-деплою виконайте `vercel deploy --prod --skip-domain`. Використовуйте унікальну адресу саме цієї збірки. Стандартний домен `<project>-<scope>.vercel.app` може показувати нову версію до Promote. Перевіряйте стару версію за власним доменом.
3. Збережіть у `CORS_ORIGINS` чинні production-адреси та додайте точний origin staged-збірки без кінцевого слеша. Цей список перевіряє також WebSocket. Дочекайтеся застосування конфігурації API.
4. Запустіть перевірку в корені фронтенду з Node.js 22+ і Bun. Підставте фактичні URL.

```powershell
$green = "https://<unique-deployment>.vercel.app"
$api = "https://<api-host>"
bun run smoke $green $api
```

Очікуйте два повідомлення OK. Скрипт перевіряє сторінку, JS, готовність API, CORS та непорожній список оцінених гексів. Якщо Vercel вимагає авторизацію, відкрийте збірку в авторизованому браузері й перевірте ці запити через Network. Переконайтеся, що сторінка належить Околу, а JS завантажується з `/assets/`.

5. У браузері перевірте, що карта завантажилася, гекс відкривається й показує оцінку. У Network перевірте фактичну адресу запитів API. Відкрийте чат, дочекайтеся відповіді й залиште вкладку відкритою. На тестовому Render запустіть повторний деплой. Після закриття старого сокета перевірте в Network → WS, що новий `/ws/chat` надсилає `session.open` з поточним токеном, отримує `session.ready` та відновлює історію. Надішліть ще одне питання. Не публікуйте токен у логах.
6. Якщо перевірки пройшли, виберіть **Promote** для цього deployment або виконайте `vercel promote $green`. Перевірте статус Current, власний домен та повторіть smoke-тест із production-адресою. Приберіть тимчасовий origin із `CORS_ORIGINS` після завершення перевірок.

## Відкат

До Promote залиште стару версію на власному домені й виправте помилку. Після Promote виберіть **Instant Rollback** на попередню збірку. Якщо треба відкотити обидві частини, спочатку поверніть фронтенд, потім API. Повторіть smoke-тест на власному домені й перевірте чат. Для старого API без `/readyz` перевірте карту та чат вручну.

[Staged production](https://vercel.com/docs/deployments/promoting-a-deployment) · [Instant Rollback](https://vercel.com/docs/instant-rollback)
