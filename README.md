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

## Shared movie list

Movies added or removed on one device show up on every other one, through Firestore (Firebase project
`xmas-wheel-701a2`). Knocked-out movies and cheat mode stay on each device. If Firestore can't be reached,
each device keeps its own list. There is no sign-in: anyone with the address can change the list, within the
limits in `firestore.rules`. Publishing the site doesn't publish the rules: after changing them, paste the file
into the Firebase console, under Firestore Database, Rules.
