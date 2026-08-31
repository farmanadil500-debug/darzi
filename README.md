# Darzi — دَرزی

Tailor-shop app for Pakistan. Bilingual (Urdu RTL / English), phone-only sign-in,
three roles, and **local-first**: every screen works with no signal and syncs when
the connection returns.

- **Firebase project:** `technext96-tailor-app`
- **Package / bundle ID:** `com.technext96.darzi`

## Architecture

| Concern | Choice | Why |
| --- | --- | --- |
| Database | Cloud Firestore via `@react-native-firebase/firestore` | The **native** SDK has a durable on-device cache (`persistence: true`). Reads, writes and queries all work offline. The `firebase` JS SDK is memory-only on React Native and cannot be local-first. |
| Auth | Firebase Phone Auth (native) | Play Integrity on Android, silent APNs on iOS — no reCAPTCHA webview. |
| Timestamps | Client epoch-ms numbers | `serverTimestamp()` reads back as `null` on the writing device until the server acks, which would misorder rows created offline. |
| Writes | Fire-and-forget | Firestore applies writes to the local cache synchronously; the returned promise only settles on server ack, which never happens offline. Awaiting it would hang every handler. |
| Order numbers | Server-reconciled sequence | Offline orders are created with `seq: null` and show a *draft* tag. `reconcileOrderSeq` assigns real numbers via a transaction on `shops/{id}.seq` as soon as any device is online, so two offline devices can never mint the same `#1256`. |

> **This app cannot run in Expo Go.** Native Firebase requires a development build.

## Data model

```
shops/{shopId}              name, ownerPhone, ownerUid, prices{}, smsTemplate, seq
  ├ branches/{id}           name, sub
  ├ customers/{id}          name, phone, naap{}
  ├ workers/{id}            name, phone, role, rate, openingWeek
  ├ orders/{id}             seq, cust, garment, items[], workerKey, status, dueAt,
  │                         price, advance, naap{}, style{}, log[], donePieces{}
  ├ payments/{id}           cust, orderId, amt, method, at
  ├ khaata/{id}             cust, label, amount, paid
  ├ expenses/{id}           key, amt, at
  ├ wageLog/{id}            worker, amt, orderId, at      (piece work earned)
  └ wagePayments/{id}       worker, amt, at               (cash paid out)

phoneIndex/{+92…}  → { shopId, role, refId, uid }   invitation / login lookup
users/{uid}        → { phone, shopId, role, refId } the caller's identity
```

Measurements (*naap*) are stored as integer **quarter-inches**, so `166` renders as
`41½`. The karigar queue and all reports are derived from `orders` — no extra
collections, so they stay correct offline.

## Remaining Firebase console setup

The config files are in place, but phone auth will **not** work until these are done:

1. **Android SHA-1 + SHA-256 fingerprints** — the current `google-services.json` has
   an empty `oauth_client` array, which means no fingerprints are registered.
   Android phone auth fails without them.
   ```bash
   eas credentials          # read the debug + release fingerprints
   ```
   Add both to Firebase → Project settings → Android app, then **re-download
   `google-services.json`** and replace the one in the repo root.
2. **iOS APNs auth key (.p8)** — upload under Project settings → Cloud Messaging.
   Without it, iOS falls back to a reCAPTCHA webview.
3. **Test phone numbers** — Authentication → Sign-in method → Phone → *Phone numbers
   for testing*. Add e.g. `+92 300 4567890 / 123456` so development doesn't send
   real SMS.
4. **Firestore database** — create it in **production mode**, region `asia-south1`
   (Mumbai). The region is permanent.
5. **Blaze plan** — required for real SMS volume. Spark is fine while only test
   numbers are used.

## Deploy the security rules

Rules are the only thing enforcing shop isolation — deploy them before any real use.

```bash
npm i -g firebase-tools
firebase login
npm run rules:deploy
```

They enforce:
- A user only ever reads/writes their own `users/{uid}`, and cannot self-promote.
- `phoneIndex/{phone}` is readable **only** by the person who owns that number
  (`request.auth.token.phone_number == phone`) and is never listable — so a shop's
  customer list can't be enumerated by guessing numbers.
- A karigar can update only orders assigned to them, and only
  `donePieces` / `status` / `log`.
- A customer sees only their own customer doc, orders, payments and khaata.

## Build and run

```bash
npm install

# One-time: create a development build (Expo Go will not work)
npx eas build --profile development --platform android
# install the APK, then:
npx expo start --dev-client
```

Checks:

```bash
npm run typecheck
npm run lint
```

## Notes on this build

- **OTP is 6 digits.** The design mock showed a 4-box `0000` field; Firebase always
  issues 6, so the input was widened.
- **Due dates are real timestamps.** The design used fixed labels (`fri`, `mon`,
  `eid`); this stores `dueAt` and derives *Today / Tomorrow / 2 days late ⚠️ / Fri 17*
  at render time, in the active language with Urdu-Indic digits.
- **"Switch account" is owner-only.** In the mock any karigar could switch to any
  other karigar. Here an owner may *view as* one of their karigars (they already
  have full shop access); a karigar sees only their own queue and a Log out button.
- **The demo-account shortcuts from the mock are gone.** They sent an SMS to numbers
  you may not own. Use Firebase test numbers instead (step 3 above).
- **Sign-in requires network** — SMS verification cannot happen offline. Once signed
  in, the resolved identity is cached so cold starts work offline.
- `google-services.json` and `GoogleService-Info.plist` are **committed on purpose**.
  They are public client config, not secrets — access is gated by the Firestore
  rules and the SHA fingerprints. Keeping them tracked means EAS builds work with
  no extra secret plumbing.
- Web is not a supported target (native Firebase has no web implementation); the
  `web` script and config were removed.
"# darzi" 
