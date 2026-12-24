# Christmas movie wheel

A family wheel for picking tonight's movie: each spin knocks out the movie it lands on, and the last
one left wins. React and Vite, static, no server. Made for https://x-mas.play.deneaultlabs.com.

```bash
npm ci
npm run dev      # local
npm test
npm run build    # writes dist/, which any static host can serve at any path
```

The movies are in `src/game.ts`. "Edit movies" in the app changes them for that browser only.

The background is [a snowy forest path](https://unsplash.com/photos/snowy-forest-path-illuminated-by-warm-string-lights-4IXCwCaj1gY)
by Vitalijs Barilo on Unsplash (Unsplash License). The wreath is drawn by `art/paint.js`; `node art/render.mjs` redraws it.

## Shared movie lists

Each year has its own list in Firestore (Firebase project `xmas-wheel-701a2`), at `years/{year}/movies/{id}`.
Adding, renaming, removing or clearing on one device shows up on every other one. Knocked-out movies and cheat
mode stay on each device. If Firestore can't be reached, each device uses the last list it had, and sends its
changes later.

From January 1, **Edit movies** offers to start the new year with an empty list. Earlier lists can still be
picked and played, but not changed.

There is no sign-in: anyone with the address can change the current list, within the limits in
`firestore.rules`. Publishing the site doesn't publish the rules: after changing them, paste the file into the
Firebase console, under Firestore Database, Rules.

The first visit after this was published copies the 2026 list from the old `movies` collection. Once that has
happened, `moveFirstYear`, `firstList` and the last rule can go.
