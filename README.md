# eclectica
#### {...}
"""
https://envjacobs.github.io/eclectica/
"""

## Project structure

The site stays static and can be served directly by GitHub Pages. `index.html` contains the page markup, `styles.css` contains the application styles, and `js/bootstrap.js` loads the native JavaScript modules in `js/` in dependency order. The modules share the existing app state through the browser global scope, so load order is intentional.
When changing application modules, update the version query on the bootstrap script in `index.html` so browsers request the matching module versions.

The deckslot selector chooses the active deck, and the Board selector in the deckbuilder chooses where cards are displayed and added. Shared decks are read-only; exit the shared view or open a deckslot from the vault to return to your own decks.

Hearthstone cards use HearthstoneJSON's rendered printing images. When those images fail, the app looks up English Blizzard-hosted images using the card IDs from HearthstoneJSON and the public `WCIchigo/hsguru-data` image catalog. It tries the selected printing first, then labels any alternative printing; if no image loads, the generated card placeholder is displayed.

Conquest images use ConquestDB's image host. Previously saved cards using its old GitHub image URLs are corrected when displayed; custom printing URLs are left unchanged.

## Orientations and metrons

`js/app-01-core-and-data.js` owns the canonical game-orientation catalog, the immutable 94-row/14-axis normalized matrix, N/D/O morphology unions, archive-inclusion and live-playability checks, and the deck-detail metrics. The matrix supplies each mapped orientation's normalized N/O baseline; the curated D signature remains a deviation from that baseline. The Information page and deck inspector consume the shared catalog and evaluation helpers through the browser global scope.

The Information page's Orientation Palette Tester combines selected orientations and shows additional orientations whose N/D/O signatures are covered by that union. This is a morphology comparison, not a format-specific legality ruling.

Yu-Gi-Oh! Attributes describe orientation identity, not metron access. Their approximate MtG parallels are LIGHT/White, WATER/Blue, DARK/Black, FIRE/Red, EARTH/Green, and WIND/Colorless (not generic). These parallels do not equate their morphology signatures.

The Star Wars: Unlimited catalog uses the browser-accessible Unlimited Damage card feed, with SWU-DB as a fallback. The feed is maintained by its publisher and may lag behind the source.

## Firebase rules

The app uses Firestore rules for account data, chunked cloud profiles, public decks, and administrator-only shared format changes. If a cloud profile cannot be decoded, the signed-in user can download the stored profile and its chunks before explicitly restoring data from this browser. Custom printing images are stored in Firebase Storage under the signed-in user's account. Deploy the updated Firestore rules (required for chunked profile reads/writes) and Storage rules with:

```powershell
firebase deploy --only firestore:rules,storage --project eclectica-676ae
```
