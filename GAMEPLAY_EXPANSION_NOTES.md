# Word Ninja – gameplay and learning UX expansion

This update builds on the supplied `Word-Ninja-Mobile-Equipment-Fix.zip` source. It does not add monster AI or alter server-side combat rules, rewards, equipment stats, player saves, or vocabulary data.

## Added in this update

- Added a compact combat learning HUD with live combo streak, answer accuracy, and correct/answered progress.
- Combo badge receives a stronger visual state at a 3-answer streak.
- Failed/expired server-authoritative answers now refresh the HUD immediately, so accuracy/progress do not lag behind the reveal card.
- Reveal copy now distinguishes timeout from an incorrect typed answer and reminds the learner to review the word, meaning, and example.
- Added a regression test for the new combat HUD.

## Existing systems intentionally preserved

- No monster AI, chase, aggro, or behavior changes.
- No changes to server-authoritative answer validation, damage, defeat, respawn, or rewards.
- No changes to inventory ownership, equipment stats, character appearance layers, or player progression.
- Existing Android joystick and equipment-visual patch is retained.

## Verification

- `npm run check`: passed (42 JavaScript files).
- `npm test`: 35 passed, 1 failed. The remaining failure is the pre-existing Android offline dictionary integration test: it expects `isOfflineAndroidApp`, `WNOfflineDictionary.enrich`, and the offline dictionary panel to be wired into `state.js` / `panels.js`. This update does not claim that offline dictionary integration is complete.

## Run

```powershell
npm install
npm run check
npm test
npm start
```
