# Word Ninja – Android controls and equipment visuals patch

This patch intentionally does **not** add monster AI or change monster behavior.

## Changes

- Replaced the separate left/right touch buttons with an analog virtual joystick.
- Added pointer capture and a dead zone so the joystick remains responsive when a finger moves outside its base.
- The joystick resets on pointer release/cancel, lost pointer capture, and window blur.
- Kept the jump and interact controls.
- Character sprite texture keys now include equipped head, mask, necklace, armor, gloves, boots, and weapon identity.
- The sprite generator draws visible cosmetic layers for each supported equipment slot; equipment changes refresh the in-world sprite and HUD portrait.
- Added regression tests for mobile joystick handling and equipment visuals.

## Verification

- `npm run check`: passed.
- Targeted tests for world movement, skill visuals, joystick and equipment rendering: passed.
- Full `npm test`: 34/35 passed. One pre-existing test still fails: `native Android mode uses bundled vocabulary and exposes offline dictionary search` because the current source does not implement the `isOfflineAndroidApp` state hook expected by that test. This is separate from the joystick and equipment changes.

## Run

```powershell
npm install
npm run check
npm test
npm start
```
