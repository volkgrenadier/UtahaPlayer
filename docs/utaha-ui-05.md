# Utaha UI 05 implementation

## Baseline and scope

This change is based only on `utaha` at `46f99ec64e345a56fc4ac7f7834fcfd77ff534ab`; it does not merge `master`. It brings the previously reviewed UI 05 implementation candidate into application source rather than embedding the HTML prototype.

- Fix navigation settings icon using `SettingsOutlinedIcon` with a non-shrinking 20px box.
- Add a frameless title bar, fixed-purpose native window commands, and a close/unload confirmation bridge.
- Add light/dark/system themes, density and reduced-motion preferences, settings import/export, and configurable application-scoped shortcuts.
- Keep playback-first music navigation, the existing shared music session and floating mini-player; add full-window focus presentation and data-only custom layouts.
- Add a component-based layout editor, presets, history, layer/property controls, validation, persistence and runtime binding to shared playback.
- Wrap the existing video player with presentation controls and a cascading context menu, snapshots, time stepping, A-B loop, bookmarks, frame comparison and independent contact-sheet sampling.
- Reuse the existing Konva photo editor for captured images through optional save/overwrite props. Captures have a separate copy-only save endpoint; the original library save/overwrite endpoint is not weakened.

There are 34 complete candidate source files and three targeted integrations: `package.json` main entry, the additive `desktopUI` preload bridge, and optional save behavior in `PhotoEditor.js`. Dependencies and the lockfile are unchanged. Existing `src/main.js`, `MusicPlayerContext.js`, `component/Player/*` and the underlying `VideoPlayer` files remain untouched.

## Entrypoints and persistence

The package main entry is now `src/desktop.js`. It registers `main/desktopUI.js` before loading the existing `main.js`. The preload keeps `electronFeatures` intact and exposes only fixed-purpose methods in `desktopUI`.

UI preferences live in the separate, versioned `utaha-ui-v1` electron-store file. Existing media/library and music/video configuration remains owned by the original main process. Layout imports are schema-validated data, not HTML, CSS or executable JavaScript. Global OS hotkeys, tray and startup registration are not implemented.

## Validation performed before committing

The implementation candidate was checked with standalone Node runners in the preparation environment:

- 22 settings/layout/window-configuration assertions passed.
- 9 native-boundary assertions passed using mocked Electron, image-decoding and atomic-write interfaces.
- 27 candidate JavaScript/JSX files passed syntax/TypeScript-transpile checks. These are not TypeScript type checks, module resolution, SCSS compilation or a production build.
- All 34 uploaded complete source files were checked against locally calculated Git blob hashes. The integrations were reviewed separately against the pinned baseline.

**Not performed:** dependency installation, full project Jest, ESLint, production build, actual React/Electron integration, Windows DPI/Snap/resizing acceptance or release packaging. The environment could not resolve GitHub from its shell and did not have the project dependencies. Do not treat these limited checks or earlier prototype browser tests as full application acceptance.

Existing UI tests may require intentional expectation updates for changed labels, element structure and command behavior. Do not remove tests or relax assertions merely to obtain a passing run. The old browser-media fallback has not been extended into a native-desktop substitute for the new persistence and export APIs.

## Integration review priorities

1. Run the project tests, lint and build, then exercise native window buttons, close protection, restoring/maximizing, keyboard focus, DPI and operating-system resizing.
2. Confirm music continues across ordinary navigation, mode changes and layout editing; mini-player hover/touch/focus/slider interactions must remain intact.
3. Check original video playlist, imports/transcode notifications, resume state and UI-adapter event synchronization with actual media.
4. Confirm screenshots, capture editing, canceled saves, copy-only capture protection and independent sampling never overwrite source media or disturb current playback.
5. Check layout editing/applying/saving, theme synchronization (including MUI overlays) and shortcut scope/conflict behavior in the real application.

```bash
npm test -- --watchAll=false --runInBand
npx eslint src --ext .js --max-warnings=0
npm run build
# In separate terminals for desktop acceptance:
npm start
npm run electron
```

## Capability and security limits

Video step commands are time-based, not exact original-frame navigation. Captures use browser-decoded presentation frames, capped at 4096px on the longest edge and 16 megapixels. Exact-frame indexing, original-color/HDR export and keyframe indexing remain separate future work.

The original `webSecurity: false` setting is inherited unchanged and remains security debt; the new API sender checks are not a complete remediation of the application security model. The frameless surface remains opaque/resizable; rounded CSS chrome is not a guarantee of native rounded corners on every OS. No installer or release tag is created by this commit.
