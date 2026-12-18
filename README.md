# FieldSync

Field agents can log shop visits even when reception drops. FieldSync saves each visit on the phone, then syncs it when the connection returns. The dashboard shows today’s visits and which ones still need to upload.

## Quick start

Use Node.js 22.23.1 and an Expo SDK 58 compatible version of Expo Go.

```sh
npm install
npm start
```

Scan the QR code with Expo Go or press **a** to open an Android emulator.

**A fresh clone starts in Mock mode.** No account or database server is needed. Mock uploads are simulated and provide no cloud backup. Check the dashboard badge to see which backend is active.

## Try an offline visit

1. In Mock mode, open **Developer testing** and turn on **Simulate offline**.
2. Tap **New Visit**, enter a shop name, choose an outcome and save. The visit should appear as **Pending**.
3. Turn off **Simulate offline** while connected. Watch the status change to **Synced**.

To test a failed upload, select **Failure** before reconnecting. Once the visit shows **Failed**, select **Success** and tap **Retry**.

## Choose a backend

Copy [.env.example](.env.example) to `.env` if you don’t have one. Leave just one `EXPO_PUBLIC_BACKEND` line active. Each mode keeps its own visits, so switch back to see earlier records.

<details>
<summary><strong>MongoDB on your computer</strong> · Android over USB</summary>

Set `EXPO_PUBLIC_BACKEND=mongodb`. Start MongoDB locally, run `npm run server` and leave that terminal open. Check [API health](http://127.0.0.1:4100/health).

Connect an Android device with USB debugging authorized. In a second terminal, run

```sh
adb reverse tcp:4100 tcp:4100
npm start -- --clear
```

After the first upload, look for `fieldsync.visits` in MongoDB Compass. The local API has no authentication. Keep it private and use sample data.

</details>

<details>
<summary><strong>Firebase</strong> · Anonymous sign-in and Cloud Firestore</summary>

1. Register a web app in Firebase, enable Anonymous sign-in and create a Firestore database in production mode.
2. Comment out MongoDB in `.env`. Uncomment `EXPO_PUBLIC_BACKEND=firebase` and the six Firebase settings. Fill them from the web app configuration. These values are public. Never include private keys.
3. Review [firestore.rules](firestore.rules). Deploying replaces existing rules, so merge them first if you share the project. With the Firebase CLI installed, replace `YOUR_PROJECT_ID` and run

```sh
firebase login
firebase deploy --only firestore:rules --project YOUR_PROJECT_ID
npm start -- --clear
```

Each user’s visits live under `users/{uid}/visits/{visitId}`. Clearing app data can erase unsent visits and the anonymous identity needed to access cloud records.

</details>

To return to the demo, set `EXPO_PUBLIC_BACKEND=mock` and restart with `npm start -- --clear`. If the badge stays the same, check whether your terminal overrides `.env`.

## How syncing works

Built with React Native, Expo and TypeScript. [SQLite](src/visits.ts) stores each visit, its unique ID and retry schedule. **“Visit saved safely.”** means the local save succeeded.

The [sync worker](src/sync.ts) recovers interrupted uploads on launch and retries temporary failures after 2, 4, 8, 16, 32 and then 60 seconds. Reusing the same ID prevents duplicates. **Sync All** includes earlier days.

Sync runs while the app is open. I prioritized reliable recovery after restarts. The next improvement would be background uploads when Android or iOS allows them.

## Tests

```sh
npm test
npm run typecheck
```

All 16 tests and TypeScript checks passed. The local MongoDB connection was verified.

The signed Android 1.0.0 APK launched offline on an Android 16 emulator without Expo Go. After a forced restart, the sample visit was still visible as **Pending**. The APK and signing keys are kept outside Git.

In a live Firebase check, an anonymous user could read their own visit path. Firestore blocked the same user from reading another user’s path. The check wrote no visits. Uploads from a phone still need testing.

Codex helped build the screens, offline storage and backend adapters, then write and run the tests.
