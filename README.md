# CarePoint

CarePoint is a responsive appointment and prescription portal for patients, families, and clinicians. The original Stitch export is in [stitch_carepoint_appointment_booking_system](stitch_carepoint_appointment_booking_system/).

## Run locally

Use Node.js 22 or later and PostgreSQL. The included Docker Compose configuration starts a PostgreSQL database on the local machine. An existing PostgreSQL database works too. Set `DATABASE_URL` in `.env` to point to it.

1. Copy `.env.example` to `.env` using `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` on macOS or Linux.
2. Run the following commands from the project directory.

   ```sh
   docker compose up -d postgres
   npm ci
   npx prisma generate
   npm run db:deploy
   npm run db:seed
   npm run dev
   ```

3. Open [CarePoint on your computer](http://127.0.0.1:3000). Try a narrow browser viewport to see the mobile layout. Local demo sign-in works on loopback in development with `LOCAL_DEMO=true`. The seed requires this setting and inserts only fictional records.

## Try the demo

On the Vercel site, choose **Try the demo** on the sign-in page or open `/demo`. The hosted demo uses the parent and clinician numbers below without requiring a database or SMS provider. Demo changes stay in the current browser. To issue a prescription for a demo booking, open the clinician sign-in in a second tab in the same browser so both tabs share the fictional visit.

The local demo continues to use the seeded PostgreSQL database. The second parent is available in the local demo.

Both accounts use code `123456`. Choose **US +1** when entering the number.

| Role | Sign-in number |
| --- | --- |
| Maya Patel, parent | 202 555 0101 |
| Dr. Emily Chen, clinician | 202 555 0102 |
| Jamie Morgan, a second parent | 202 555 0103 |

1. Sign in as Maya. Choose **Pediatrics**, open **Dr. Emily Chen**, and select an available date and time.
2. Choose **Leo Patel** or add a child under **Who is this visit for?** Confirm the booking and select **View on calendar**. Note the date in the clinic time zone.
3. In a separate browser profile or private window, open the sign-in page, select **Clinician workspace**, and sign in as Dr. Emily Chen. Set **Schedule date** to the booked date and open the child’s visit.
4. Add a fictional medicine row, save the draft, preview, and select **Issue prescription**. The visit moves to **Past** in the patient portal, and the issued prescription becomes visible.
5. Return to Maya’s session, open **Prescriptions**, select the new prescription, and choose **Download PDF**.

## Real SMS and clinic setup

- Configure a PostgreSQL `DATABASE_URL` and run `npm run db:deploy`. Set `CLINIC_TIME_ZONE` to the clinic’s IANA time zone, such as `Asia/Kolkata`. Run `npm run build` and `npm run start` for production.
- Real SMS requires a Twilio account SID, auth token, and Verify service SID. Set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, and `TWILIO_VERIFY_SERVICE_SID` on the server. Use HTTPS in production for the secure session cookie. Demo OTP is disabled in production. See [Twilio Verify](https://www.twilio.com/docs/verify/api/verification-check).
- Maintain real departments, doctor profiles, and schedules through a trusted database connection. A weekly window uses weekday values `0`–`6` starting Sunday and minutes from local midnight in 30-minute increments. A date exception replaces that day’s windows with an array such as `[{"startMinute":540,"endMinute":720}]`. An empty array closes the day. Slot selection is open up to 60 days ahead.
- Assign a clinician from a trusted server environment using `npm run db:assign-clinician -- <doctor-id> <E.164-phone>` before the clinician first signs in. Patients signing up through the app receive patient access. A clinician can work only with visits assigned to their linked doctor profile.
- OTP limits apply per phone and across the service. To add per-client limits, set `OTP_CLIENT_IP_HEADER` to a header your reverse proxy overwrites with the verified client address.

PostgreSQL’s partial unique index reserves each doctor and start time for at most one active visit. Rescheduling validates availability and updates the original visit in the same transaction. The patient detail and PDF endpoints use the same prescription ownership check.

## Deploy on Vercel

Set the project’s **Root Directory** to the repository root, where `package.json` and `vercel.json` live. The checked-in configuration uses the **Next.js** framework preset, runs `npm run build`, and lets Vercel detect the build output. In **Settings → Build and Deployment**, turn off any custom **Output Directory** override so the dashboard also uses the framework default.

For real clinic workflows, set `DATABASE_URL` to a PostgreSQL database reachable from Vercel and apply the migrations with `npm run db:deploy`. Configure the Twilio Verify variables above for SMS sign-in. The browser demo runs at `/demo`.

## Verify

```sh
npm run lint
npm run typecheck
npm run build
```

Use a dedicated local demo database with the migrations and seed applied for the browser and API tests. They create fictional visits and prescriptions and reset verification state for the demo test numbers.

```sh
npx playwright install chromium
npm run test:e2e
```

Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use a compatible Chromium browser already installed. The tests cover the end-to-end flow on desktop and mobile, OTP errors and limits, ownership and role checks, a direct database uniqueness check, simultaneous booking requests, failed-reschedule rollback, and release of cancelled slots.
