# SaurinkuData Web

Next.js web app for SaurinkuData customers, support, finance and admin staff.

## Requirements

- Node.js 20 or newer
- The SaurinkuData API running (default `http://localhost:3000/api/v1`)

## Setup

1. Copy the environment template:

   ```bash
   cp .env.example .env.local
   ```

2. Set `NEXT_PUBLIC_API_URL` to your API base URL, including `/api/v1`.

3. Install packages:

   ```bash
   npm install
   ```

## Run

```bash
npm run dev
```

Open `http://localhost:3001`.

## Build

```bash
npm run build
npm run start
```

## Checks

```bash
npm run lint
npx tsc --noEmit
```

## Admin and staff pages

- `/admin/funding-methods`: turn funding methods on or off.
- `/admin/funding-fee`: view the wallet funding fee.
- `/admin/coupons`: create, report, export and print coupons.
- `/admin/support`: support tickets, customer lookup and the Monnify pending funding check.
- `/admin/reconciliation`: purchase reconciliation.
