# Tesla commute live

A live web app for commuting between Berlin (Ostkreuz, or wherever you are) and the Tesla Gigafactory in Grünheide.

- **Best way / RE1 via Fangschleuse / S3 via Erkner**: live journeys with delays, platforms, changes and cancellations
- **Live buses & shuttles** at Fangschleuse or Erkner for the next 60 minutes
- **Live map**: estimated position of your train (blue) plus every train and bus on the corridor right now
- **Use my location**: plans the route from where you are standing
- **Install app**: adds it to your home screen (Android/Chrome: Install button; iPhone: Share → Add to Home Screen)
- Refreshes every 45 seconds

Data: public VBB feed `v6.vbb.transport.rest` (free, no key, 100 requests/minute), falling back to `v6.bvg.transport.rest` and `v6.db.transport.rest`. Tesla's own shift buses only appear if they are in the public VBB timetable.

## Put it online with GitHub + Vercel (free)

1. On github.com, create a new repository, e.g. `tesla-commute-live`.
2. Upload every file from this folder (keep the `icons` folder): **Add file → Upload files**, then **Commit**.
3. On vercel.com, sign in with GitHub → **Add New… → Project** → pick the repository → **Deploy**. No build settings are needed (Framework preset: Other).
4. Open the `https://….vercel.app` link on your phone and tap **Install app**.

Every time you change a file on GitHub, Vercel redeploys automatically and the installed app picks up the new version.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The whole app |
| `manifest.webmanifest` | App name, colours and icons for installing |
| `sw.js` | Service worker: makes it installable and opens offline (live data always comes fresh from the network) |
| `icons/` | App icons |
| `api/alerts.js` | Takes alerts from the phone and keeps each one in a Vercel queue until its time |
| `api/push.js` | Called by the queue: checks the train once more, then sends the alert |
| `lib/alerts.js` | Rules shared by both. Alert texts are encrypted on the phone; there is no database |
| `vercel.json` | Makes sure the service worker always updates |
