# Portfolio backend

Express API for portfolio data and contact-form delivery. Contact messages are
stored in Neon Postgres and sent to the configured inbox through Resend. Sender
IP addresses are retained only as keyed hashes for submission rate limiting.

## Local development

1. Copy `.env.example` to `.env` and provide real values.
2. Make the variables available to the process (or configure them in your IDE).
3. From the repository root, run `npm run start:back`.

The API is served at `http://localhost:3000/api`. `GET /api/health` can be used
as a health check.

## Deploy to Vercel

1. Import this repository as a new Vercel project.
2. Set **Root Directory** to `Backend` and keep Vercel's Express framework
   detection/build settings. The checked-in `vercel.json` also pins the
   framework to Express so Vercel does not expect a static `public` directory.
3. Keep **Include source files outside of the Root Directory in the Build Step**
   enabled because the API imports shared models and translations from `Common`.
4. Connect Neon to this project so it provides `DATABASE_URL`.
5. Add `RESEND_API_KEY`, `CONTACT_FROM_EMAIL`, `IP_HASH_SECRET`,
   `CRON_SECRET`, and `ALLOWED_ORIGINS` in the project's environment
   variables.
   `CONTACT_TO_EMAIL` is optional and can override the default recipient,
   `contact@synapseengineering.dev`.
6. Verify the sender domain in Resend and deploy.

`CONTACT_FROM_EMAIL` must use the verified sender domain. Set
`ALLOWED_ORIGINS` to the frontend origins allowed to call the API, separated by
commas (include preview origins only if you want previews to submit messages).
`https://synapseengineering.dev` and `https://www.synapseengineering.dev` are
always allowed; use the environment variable for local, preview, or additional
origins.
Use at least 32 random bytes for `IP_HASH_SECRET` and keep it stable; changing
it resets the identity used by the submission limiter. The API creates the
`contact_messages` table and its rate-limit index on the first submission.
The limiter identifies visitors by the IP address reported by trusted
proxies only. Vercel counts as one proxy by default; when hosting elsewhere,
set `TRUST_PROXY_HOPS` to the number of reverse proxies in front of the API
(`0` when it is exposed directly).

## Retention of contact messages

The privacy policy shared by every Synapse Engineering app
(`https://auth.synapseengineering.dev/terms#privacy`) keeps contact messages
at most three years after the last exchange. Every day at 03:00 UTC, Vercel Cron calls
`GET /api/maintenance/purge-contact-messages` (see `vercel.json`), which
deletes the rows of `contact_messages` created more than three years ago.

- Vercel sends `Authorization: Bearer <CRON_SECRET>`. Set `CRON_SECRET` to a
  random value of at least 16 characters, or the route answers `503` and
  nothing is purged; any other caller gets `401`.
- Cron jobs run on production deployments only, once a day on the Hobby
  plan, at some point within the scheduled hour. Vercel does not retry a
  failed run, so check the function logs for `Maintenance route:` lines; the
  next day's run deletes whatever a missed one left.
- To run it by hand: `curl -H "Authorization: Bearer $CRON_SECRET"
  https://<backend-project>.vercel.app/api/maintenance/purge-contact-messages`.
- The copies sent to the inbox through Resend are not covered: delete them
  from the mailbox on the same schedule.

After deployment, replace `apiUrl` in
`portfolio/src/environments/environment.production.ts` with
`https://<backend-project>.vercel.app/api`, then deploy the frontend.
