# eclectica
#### {...}
"""
https://envjacobs.github.io/eclectica/
"""

## Project structure

The site stays static and can be served directly by GitHub Pages. `index.html` contains the page markup, `styles.css` contains the application styles, and `js/bootstrap.js` loads the native JavaScript modules in `js/` in dependency order. The modules share the existing app state through the browser global scope, so load order is intentional.
When changing application modules, update the version query on the bootstrap script in `index.html` so browsers request the matching module versions.

The deckslot selector chooses the active deck, and the Board selector in the deckbuilder chooses where cards are displayed and added. Shared decks are read-only; exit the shared view or open a deckslot from the vault to return to your own decks.

Ouroboros point projections recalculate costs at the projected Archive size. They retain existing copies and model added cards as distinct cards with the current game and value mix, rather than assuming every addition is another copy.

Preferred printings apply sitewide, except when searching for a specific printing or choosing a different printing for an archive. All printings remain available in the card inspector. Same-named Pokémon cards are one card with each set release as a printing (with that printing's own stats and text). Star Wars: Unlimited cards are matched by name and subtitle, and Hyperspace art is a selectable printing.

The Export window can also download a names-only `.txt` (optionally grouped by source game), a full `.txt` that re-imports into ECG with quantities, sets and chosen printings, and a visual spoiler (use "Save as PDF" in the print dialog). Names-only files omit quantities and the Maybeboard. Orientation palettes can be copied and pasted between the Deckbuilder and the Orientation Palette Tester.

Hearthstone cards use HearthstoneJSON's rendered printing images. When an image fails, the app looks up the same printing's English Blizzard-hosted image using the card ID and the public `WCIchigo/hsguru-data` image catalog. If neither image loads, the generated card placeholder is displayed.

HearthstoneJSON images and the Blizzard-hosted fallbacks are fitted to their card bounds, and Warpforge artwork is shown without a cross-origin mask. Warpforge text scales with the card tile.

Conquest images use ConquestDB's image host. Previously saved cards using its old GitHub image URLs are corrected when displayed; custom printing URLs are left unchanged.

## Kryptik

The Kryptik TCG has no online card database, so this repository hosts its own. `kryptik/cards.json` holds every card's printed name, set, collector number, type line, cost, stats, rules text, and rarity, transcribed from the card images in `kryptik/cards/`. Image files are named `CG_Kryptik_{G|W|A}_{###}_{Name}.png` (G: Genesis, W: Wicked Prophecy, A: Atonement).

Cost symbols are stored as `W` (White), `K` (Black), `U` (Blue), `G` (Green), `O` (Orange), `C` (colourless), `X`, or a number. A `copyLimit` field records cards whose text overrides the 3-copy limit (`0` means any number). The built-in "Kryptik Constructed" deck format requires at least 60 Mainboard cards, allows 3 copies of a card, and allows a 15-card Sideboard.

## Orientations and metrons

`js/app-01-core-and-data.js` owns the canonical game-orientation catalog, the immutable 99-row/14-axis normalized matrix, N/D/O morphology unions, archive-inclusion and live-playability checks, and the deck-detail metrics. The matrix supplies each mapped orientation's normalized N/O baseline; the curated D signature remains a deviation from that baseline. The Information page and deck inspector consume the shared catalog and evaluation helpers through the browser global scope.

The Information page's Orientation Palette Tester combines selected orientations and shows additional orientations whose N/D/O signatures are covered by that union. This is a morphology comparison, not a format-specific legality ruling.

Kryptik's soul-colour signatures come from a textual analysis of its cards. Each card counts toward each of its colours; an axis is N when at least 10% of a colour's cards have that effect, D from 3% to under 10%, and O below 3%. "Destroy target 11 year card" counts as Direct Damage, the generic hourglass clause is ignored, and Colorless has no orientation.

The Star Wars: Unlimited catalog uses the browser-accessible Unlimited Damage card feed, with SWU-DB as a fallback. The feed is maintained by its publisher and may lag behind the source.

## Firebase rules

The app uses Firestore rules for account data, chunked cloud profiles, public decks, and administrator-only shared format changes. If a cloud profile cannot be decoded, the signed-in user can download the stored profile and its chunks before explicitly restoring data from this browser. Custom printing images are stored in Firebase Storage under the signed-in user's account. Deploy the updated Firestore rules (required for chunked profile reads/writes) and Storage rules with:

```powershell
firebase deploy --only firestore:rules,storage --project eclectica-676ae
```
