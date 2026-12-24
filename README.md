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

Lists live in Firestore (Firebase project `xmas-wheel-701a2`): `lists/{id}` holds a name and
`lists/{id}/movies/{id}` its movies. Any list can be created (empty or as a copy), renamed or deleted, and so
can its movies. Changes show up on every device. Knocked-out movies, cheat mode and which list is showing stay
on each device. If Firestore can't be reached, each device uses the lists it last had, and sends its changes
later. A device that hasn't picked or played a list shows the newest one.

There is no sign-in: anyone with the address can change or delete lists, within the limits in
`firestore.rules`. Publishing the site doesn't publish the rules: after changing them, paste the file into the
Firebase console, under Firestore Database, Rules.

The first visit after this was published copies the list from `years/2026/movies` to "Christmas 2026". Once
that has happened, the last rule and the copying in `makeFirstList` can go.
