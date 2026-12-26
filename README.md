# KCET Smart Canteen

Campus food ordering for the KCET Canteen and KCET Smart Canteen: students browse and order, staff run orders and the self-checkout kiosk, and management handles menu, staff accounts and sales reports.

## Run

```
npm install
npm run dev
```

Open the address shown in the terminal. `npm run dev` also starts the local backend (`server/api.mjs`), which saves data in `data/db.json`. Delete that file to reset the app.

## Checks

```
npx tsc --noEmit
npm test
npm run build
```

## Layout

- `src/routes`: student home, kiosk and management pages
- `src/components/canteen`: screens and widgets
- `src/lib`: shared rules and the browser client for the backend
- `server/api.mjs`: local backend (accounts, orders, stock, staff, reports)

Test logins are in `DEVELOPMENT_TEST_ACCOUNTS.md`. Installing on phones needs HTTPS or localhost; see `PWA_NOTIFICATIONS.md`.

## Limits

The backend is for demos and local use: one JSON file, no HTTPS, and it runs only under `npm run dev`. Push notifications are not implemented.
