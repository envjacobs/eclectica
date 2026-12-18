# eclectica
#### {...}
"""
https://envjacobs.github.io/eclectica/
"""

## Project structure

The site stays static and can be served directly by GitHub Pages. `index.html` contains the page markup, `styles.css` contains the application styles, and `js/bootstrap.js` loads the native JavaScript modules in `js/` in dependency order. The modules share the existing app state through the browser global scope, so load order is intentional.

## Orientations and metrons

`js/app-01-core-and-data.js` owns the canonical game-orientation catalog, the immutable 94-row/14-axis normalized matrix, N/D/O morphology unions, archive-inclusion and live-playability checks, and the deck-detail metrics. The matrix supplies each mapped orientation's normalized N/O baseline; the curated D signature remains a deviation from that baseline. The Information page and deck inspector consume the shared catalog and evaluation helpers through the browser global scope.

The Information page's Orientation Palette Tester combines selected orientations and shows additional orientations whose N/D/O signatures are covered by that union. This is a morphology comparison, not a format-specific legality ruling.

## Firebase rules

The app uses Firestore rules for account data, chunked cloud profiles, public decks, and administrator-only shared format changes. If a cloud profile cannot be decoded, the signed-in user can download the stored profile and its chunks before explicitly restoring data from this browser. Custom printing images are stored in Firebase Storage under the signed-in user's account. Deploy the updated Firestore rules (required for chunked profile reads/writes) and Storage rules with:

```powershell
firebase deploy --only firestore:rules,storage --project eclectica-676ae
```
