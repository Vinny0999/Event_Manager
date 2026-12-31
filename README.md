# EventManager

Find events, book tickets and run the door. A full-stack web app built with Angular, Express and MongoDB.

- **Going:** browse and filter events, book free and paid tickets, keep them in a wallet with entry codes, add them to a calendar, cancel for a refund.
- **Organizing:** create events with several ticket types, watch sales, see the guest list, check people in.
- **Administering:** manage people, events and categories.

## Try it in two commands

You need Node.js 20.19+, 22.12+ or 24+. You don't need MongoDB: the demo runs on a temporary database filled with sample events. The first run downloads MongoDB (about 160 MB on disk).

```bash
npm run setup
npm run demo
```

Open http://localhost:4200 and sign in with one of these:

| Role | Email | Password |
| --- | --- | --- |
| Attendee | user@eventmanager.com | User123! |
| Organizer | organizer@eventmanager.com | Organizer123! |
| Admin | admin@eventmanager.com | Admin123! |

Everything you change in the demo disappears when you stop it.

## Run it with your own database

1. Copy `backend/.env.example` to `backend/.env` and set `MONGODB_URI` and `JWT_SECRET`.
2. Optional: load the sample data. **This deletes everything already in that database.**
   ```bash
   npm --prefix backend run seed
   ```
3. Start both apps:
   ```bash
   npm run dev
   ```

### Payments

| Situation | What happens to paid tickets |
| --- | --- |
| Stripe keys are set | Card payments through Stripe. Point a webhook for `payment_intent.succeeded`, `payment_intent.payment_failed` and `charge.dispute.created` at `/api/payments/webhook`. |
| No keys, development | A demo checkout that is clearly labelled and charges nothing. |
| No keys, production | Paid tickets can't be bought. Free ones still work. |

Unpaid orders hold their seats for 15 minutes, then release them.

### Email

Without mail settings, development prints verification and password reset emails to the API's console. Set the `EMAIL_*` values to send them.

## Tests

```bash
npm test
```

The API tests run against a real, temporary MongoDB. Stripe webhook signatures are checked for real, and calls to Stripe itself are replaced.

## Going live

```bash
npm --prefix frontend run build
NODE_ENV=production npm --prefix backend start
NG_ALLOWED_HOSTS=your-domain.com API_ORIGIN=http://localhost:3000 npm --prefix frontend run serve:ssr
```

The web server listens on port 4000 and passes `/api` and `/uploads` on to `API_ORIGIN`, so browsers only ever use one address. Set `FRONTEND_URL` for the API, because links in emails use it. In production the API won't start without a `JWT_SECRET`.

## How it's organized

```
backend/
  routes/       What each address accepts, and who may use it
  services/     The rules: seats, payments, refunds, accounts
  models/       What is stored
  middleware/   Sign-in, validation, uploads, rate limits, errors
  config/       Every setting, read in one place
frontend/src/app/
  core/         Data types, API access, session, dates and prices
  shared/       Pieces used across pages: pass, cards, artwork, motion, form fields
  layout/       Navigation, footer, messages
  features/     One folder per page, each loaded on demand
frontend/src/styles/   Design tokens, buttons and fields, motion
```

Events without a photo get artwork drawn from their category and title (`shared/artwork.ts`). Dates always show in the event's own time zone. All motion respects the system's reduced motion setting.

## API

Every answer has the shape `{ success, message?, data?, errors? }`.

| Address | Purpose |
| --- | --- |
| `/api/auth` | Register, sign in, refresh, verify email, reset password |
| `/api/users` | Profile, password, saved events, statistics |
| `/api/events` | Browse, create and edit events, guest lists |
| `/api/tickets` | Buy, cancel, check in |
| `/api/payments` | Stripe and demo payments, refunds, webhook |
| `/api/categories` | Event categories |
| `/api/admin` | Overview, people, events, tickets, analytics |

## Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## License

MIT
