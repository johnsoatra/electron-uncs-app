# UNCS Electron app: handoff for the next session

Read this first. It records what exists, why it is built that way, what the owner has rejected, and how to test. Facts were verified in the sessions that built this unless marked **unverified**. State as of 2026-12-15.

## 1. What this project is

- Electron 44 desktop shell (electron-vite 6, electron-builder 26, TypeScript) that loads the remote chat site `https://uncs.info/` (redirects to `uncs.vip`) in a `WebContentsView`. It mirrors the owner's Tauri app at `D:\VSCode_Actions\tauri\uncs`; that repo's `HANDOFF.md` is the reference for the behaviours being copied.
- **Windows is the only tested platform.** The custom title bar, Settings menu and updater exist only when `CONFIG.CUSTOM_TITLE_BAR` is true (`process.platform === 'win32'`). See section 8.
- Identifiers: app id `com.uncs.electron.app` (builder `appId` and the AUMID set in `src/main/index.ts`), package and product name `uncs-electron`. Data folder `%APPDATA%\uncs-electron`, install folder `%LOCALAPPDATA%\Programs\uncs-electron`. **Keep them**: renaming resets users' saved window state, permissions and login.
- Installer: NSIS. `npm run build:win` produces `dist\uncs-electron-<version>-setup.exe`, its `.blockmap` and `latest.yml`. The owner builds installers themself.
- Git remote `https://github.com/johnsoatra/electron-uncs-app`, branch `main`. The website source is the owner's repo at WSL path `\\wsl$\Ubuntu-22.04\home\soatra\VSCode_Actions\uncs\apps\uncs-web`. **Read-only reference, do not edit it.**
- Never put the owner's email in package metadata or in requests to outside services.

## 2. Code map

| File                                                                                          | Role                                                                                                                                                             |
| --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/constants/config.ts`                                                                     | `CONFIG` (default export, `as const`): colours, sizes, limits, `UPDATE_CHECK_MS`. Imported by main and by the sandboxed site preload. Always use `CONFIG.NAME`.  |
| `src/constants/env.ts`, `.env.example`                                                        | `ENV` (default export, `as const`): `APP_URL` and `APP_DOMAINS` (a `string[]`) from `process.env`. Always use `ENV.NAME`. See "Environment values" in section 3. |
| `src/main/index.ts`                                                                           | `createWindow`, window-state file, the site view, single instance, wiring of everything below.                                                                   |
| `src/main/notifications.ts`                                                                   | `notify:show` IPC, icon download and cache, Windows toast XML, taskbar flash.                                                                                    |
| `src/main/updater.ts`                                                                         | `electron-updater` driver and the `update:state` / `update:install` IPC.                                                                                         |
| `src/main/settings/permissions/permissions.ts`                                                | Permission store (`permissions.json`), request and check handlers.                                                                                               |
| `src/main/settings/permissions/permissionPrompt.ts`                                           | The "wants to use your camera" bubble (a `WebContentsView`).                                                                                                     |
| `src/main/settings/permissions/permissionsMenu.ts`                                            | The Settings popup window opened by the gear.                                                                                                                    |
| `src/main/settings/others.ts`                                                                 | Non-permission settings store (`others.json`), currently only `flashIcon`.                                                                                       |
| `src/main/utils/index.ts`                                                                     | `focusWindow`, `loadPage`, `isAppUrl`, `openExternally`.                                                                                                         |
| `src/preload/index.ts`                                                                        | Title bar page API: `titleBar` (menu) and `updater`. Types in `index.d.ts`.                                                                                      |
| `src/preload/menu.ts`, `prompt.ts`                                                            | Popup and prompt APIs (`permissionsMenu`, `permissionPrompt`).                                                                                                   |
| `src/preload/site.ts`                                                                         | Runs in the site: overrides `showNotification`. Exposes nothing on `window`.                                                                                     |
| `src/renderer/index.html`, `src/renderer/src/renderer.ts`                                     | The 32 px title bar page: logo, title, Update button, gear, divider.                                                                                             |
| `src/renderer/menu.html`, `prompt.html` + `src/renderer/src/{menu,prompt}.ts`, `assets/*.css` | Settings popup and permission prompt pages.                                                                                                                      |
| `build/installer.nsh`, `electron-builder.yml`                                                 | Installer behaviour and build and publish config.                                                                                                                |
| `.github/workflows/release.yml`                                                               | Manual "Release" workflow.                                                                                                                                       |
| `eslint.config.mjs`, `.prettierrc.yaml`, `tsconfig*.json`, `electron.vite.config.ts`          | Tooling. New preload or page entries must be added to `electron.vite.config.ts`, which also inlines `.env` into the main bundle.                                 |

## 3. How the important features work

**Window and title bar.** `titleBarStyle: 'hidden'` plus `titleBarOverlay` draws the native minimise, maximise and close buttons over a 32 px custom bar (`#202020`, white symbols). The bar is a page (`index.html`) in the main window's own webContents; the site is a `WebContentsView` below it, laid out on `contentView` `bounds-changed`. `nativeTheme.themeSource` is `dark`; the site is forced light with `debugger.attach('1.3')` and `Emulation.setEmulatedMedia`. Bounds are saved to `window-state.json` on close and restored only if still on a display (minimum 900x600). Title bar buttons must match the native caption states, so use the CSS variables `--caption-hover` and `--caption-pressed` (measured `#3e3e3e` and `#5a5a5a` on the bar). A 1 px divider separates the gear from the native buttons; its margin comes from `env(titlebar-area-*)`.

**Settings menu (the gear).** The gear is **Settings**, not "Permissions". `permissionsMenu.ts` opens a frameless dark child `BrowserWindow`, hidden until needed. It closes on blur, move, resize and minimise, and `CONFIG.REOPEN_GUARD_MS` (300 ms) stops the click that closed it from reopening it. Arrow keys and Esc work. Sections: **Permissions** (Notifications, Camera, Microphone, Sound, Reset permissions) and **Others** (Flash icon). State is pushed as the merged `{...permissions, ...others}`. IPC `permissions:toggle` handles keys of both stores; `permissions:reset` resets permissions only. **When a row is added, update `CONFIG.MENU_HEIGHT`** (headings 28 px, items 32 px, separator 9 px, 10 px padding and border; now 267).

**Permissions** (`permissions.json`: `{notifications, camera, microphone, sound, blocked:{camera, microphone}}`). Defaults: notifications on, the rest off. Sound uses `setAudioMuted`. Notifications has no prompt, because Electron's check handler is boolean only. Camera and microphone follow the Tauri semantics: Allow turns it on; Block saves "blocked" and later requests are denied without asking; X or Esc denies once and asks again later; unticking in the menu counts as blocked; Reset restores defaults and clears blocked.

**Permission prompt.** A transparent `WebContentsView` above the site at its top-left (`CONFIG.PROMPT_*`) shows "host wants to / Use your camera [and microphone]" with Allow, Block and X. Concurrent identical requests share one bubble. The `prompt:answer` IPC is accepted only from that view, and focus returns to the site afterwards.

**Notifications.** `src/preload/site.ts` uses `contextBridge.executeInMainWorld` to override `ServiceWorkerRegistration.prototype.showNotification` and `getNotifications`. SVG data-URI avatars are drawn to a 128 px PNG on a canvas and relative icon URLs are made absolute, then `notify:show` goes to main. Main accepts it only from the site's main frame on a trusted http(s) domain. `iconFile` takes a `data:image/png` or fetches an http(s) URL with `net.fetch` (cookies only for trusted domains, 10 s timeout, 5 MB cap, PNG or JPG magic check) and caches it in `userData/notification-icons/<sha1>.png|jpg`. The Windows toast is built from XML with `<image placement="appLogoOverride" hint-crop="circle">`, so the group avatar shows round. A click focuses the window and dispatches a `message` event on `navigator.serviceWorker` with the notification `data`, as the Tauri app does. The Notifications toggle suppresses the toast and the flash.

**Taskbar flash.** After a toast, if Flash icon is on and the window is not focused **or is minimised**, `flashFrame(true)` runs. The window's `focus` event calls `flashFrame(false)`, and turning the setting off also stops it. Why: Electron's flash is count-based (about four flashes, then the button stays lit), and without the stop it lasted about 5.3 s past focus (measured). Now the stop runs about 90 ms after focus, but Windows 11 itself fades the highlight for about 1.4 to 2 s (a plain WinForms window does the same). `isFocused()` can still return true for an already minimised window, which is why `isMinimized()` is checked too.

**Single instance.** `app.requestSingleInstanceLock()` (the lock follows the userData folder) and `second-instance` calls `focusWindow`. A second launch exits in about 150 ms and restores a minimised window.

**Self-update** (`updater.ts`, `electron-updater`).

- Config: the `publish` block in `electron-builder.yml` (provider github, owner `johnsoatra`, repo `electron-uncs-app`, `releaseType: release`) is baked into the app. The repo must be public, because the app has no token.
- Flow: runs only in a **packaged** build (`npm run dev` never checks) and only with the custom title bar. It checks immediately when the window is created, with no delay, then every `CONFIG.UPDATE_CHECK_MS` (30 min). `autoDownload` is off. When a newer version exists the title bar shows a dark gray **Update** button left of the gear (tooltip "Update to vX.Y.Z"). A click sends `update:install` (sender checked, only accepted while a version is available), the button shows "Updating N%", then "Restarting…" while `quitAndInstall(true, true)` runs the NSIS installer silently and relaunches. A failed download returns the button to "Update" so it can be retried (**unverified**, the error path was never exercised).
- **Not signed.** There is no certificate and no private key in this project. Updates are checked by the sha512 in `latest.yml` over HTTPS only, so a compromised GitHub account could ship a bad update (Tauri's minisign key prevented that). Options, not implemented: a Windows code-signing certificate (`WIN_CSC_LINK`, `WIN_CSC_KEY_PASSWORD`, `publisherName`) or an own Ed25519 signature checked before `quitAndInstall`.
- **Release steps:** bump `version` in `package.json` (`npm version X --no-git-tag-version`), commit and push to `main`, then run the "Release" workflow from the GitHub Actions tab. The "Create release" step makes tag `v<version>` and the release at the built commit, then `electron-builder --win --publish always` uploads the installer, blockmap and `latest.yml`. The tag comes from `package.json`. The app only offers a version higher than the installed one.
- **History:** the first run failed inside electron-builder (422 "Published releases must have a valid tag", with two publishers both creating the release). The "Create release" step is the fix. It is **unverified**, because the workflow has not completed on GitHub yet. To remove a wrong release and tag: `gh release delete vX.Y.Z --cleanup-tag --yes`.
- Apps installed before the updater existed cannot update. The first release containing it must be installed by hand once.

**Environment values** (`src/constants/env.ts`, `.env.example`, `electron.vite.config.ts`).

- `APP_URL` (the site to load) and `APP_DOMAINS` (comma separated trusted hosts, split into a `string[]`) live in `.env`, not in `CONFIG`. `.env.example` is the committed template (`.gitignore` already ignores `.env` and `.env.*` and re-includes `.env.example`). The owner creates `.env` themself by copying it. **Never create `.env` for them.**
- `electron.vite.config.ts` reads **every** entry of `.env` with Node's `util.parseEnv` and passes each one to `main.define` as `process.env.<NAME>`. There is no key list and no name prefix, so a new variable only needs a line in `.env`, one in `.env.example` and a field in `ENV`. Electron-vite's own `import.meta.env` is not used, because it only exposes `VITE_`-style prefixes and would need a typing file (the owner rejected that).
- This is **build time only**. The values are written into `out/main/index.js` and so into the installer. The installed app never reads `.env` (electron-builder excludes it from the package), and `process.env.X` elsewhere stays a normal runtime lookup. Put only non-secret values in `.env`, because anything in it ends up readable in the asar.
- `.env` must exist for `npm run dev` and every build: a missing file stops the config with ENOENT. CI gets it from the `cp .env.example .env` step in `release.yml` (unverified on GitHub). Change a value for a release by editing that step or the template.
- `env.ts` falls back to `''` and `[]` when a variable is missing, so a forgotten variable shows as a blank window and a refused redirect, not as a crash.
- Verified: a build from the `.env.example` values contains `APP_URL: "https://uncs.info/"` and `"uncs.info,uncs.vip".split(",")` in `out/main/index.js`, and a launch with an isolated profile loaded the site and landed on `uncs.vip/auth/login`.

**Installer** (`build/installer.nsh`). Not one-click. The user chooses the folder (default per-user, `%LOCALAPPDATA%\Programs\uncs-electron`). The uninstall confirm page has a "Delete the application data" checkbox (off by default), drawn by `un.ConfirmShow`. The finish page has "Run uncs-electron" and "Create desktop shortcut", both ticked (`customFinishPage` with its own copy of electron-builder's `StartApp`; `MUI_FINISHPAGE_SHOWREADME` is repurposed for the shortcut), and `createDesktopShortcut` is false. The uninstaller removes the desktop shortcut. Silent updates skip all pages. Verified: after an update the user data and both shortcuts are still there.

## 4. Decisions already made. Do not redo or re-propose

- The gear is **Settings**; Permissions and Others are sections inside it, each with a heading.
- The Update button is **dark gray** (idle `rgba(255,255,255,.08)`, hover and pressed use the caption variables) and **text only**. Blue and red were tried and rejected; the owner removed the arrow icon.
- The first update check has no delay; the interval starts after it.
- Layout: `src/main/settings/` (`permissions/` and `others.ts`) and `src/main/utils/` live inside `main` because they use Electron or Node APIs; `src/constants/` stays shared at `src/`. Do not move them out again.
- The site never sees Electron or Node. The site preload only replaces the notification methods, and the popup and prompt IPC handlers check who sent the message.
- The toast icon is the **group avatar** (circle), not the active group.
- Keep `com.uncs.electron.app` (see section 1).
- The custom title bar is Windows only.
- Environment values: the template is `.env.example` (not `.sample`), `ENV` lives in `src/constants/env.ts`, **all** of `.env` is loaded with no key list or prefix, and there is no typing file for `process.env`.

## 5. How the owner likes to work (learned behaviour)

- **Code style:** no comments in new code; no blank lines inside functions; `type` declarations right after the imports; semicolons everywhere, including type members; constants as `CONFIG.NAME` with **no destructuring** ("no destruct, just use `.` directly"). Keep it minimal and do not add structure that was not asked for. Prettier is `semi: true`, single quotes, width 100, trailing commas.
- **Read rejection reasons literally.** A short reason is the instruction. The owner also edits proposed changes before accepting them (they removed the Update button's icon), so re-read the file and keep their version.
- **"Just answer, no actions"** means no edits and no builds.
- **Do not overclaim.** Test, then say plainly what was and was not verified. Prefer measured evidence and screenshots.
- Write all the code first, then run one combined test. Do not test after every small edit. Fix any problems one at a time afterwards.
- For heavy options (a new dependency, a big rewrite) give a recommendation and ask once; the owner usually picks the simplest.
- The owner edits files while the session runs. If a file changed on disk, treat that as current and never revert it.
- **Do not commit or push unless asked.**
- **Never touch the installed `uncs-electron` or its data folder.** Test with an isolated `--user-data-dir`, and for installers use a different appId, productName and name.
- Do not take the owner's focus or cursor. Prefer CDP and window messages. Send real mouse or keyboard input only after verifying the app is the foreground window and topmost at the point. Tests that launch the app still bring a window up, so say so afterwards.
- Screenshots: crop to the needed region only (toast corner, taskbar strip, title bar end).

## 6. Known gaps and backlog

- **Release workflow unverified** on GitHub (see the history note in section 3). The updater is verified against a local server standing in for GitHub, **not** against a real GitHub release. To verify for real: publish 1.0.0, install it by hand, publish 1.0.1, and open the installed app.
- Unsigned installer and updater (section 3). The installer shows SmartScreen's unknown publisher warning.
- **Unverified:** a real toast click opening the right chat; a real chat message producing a toast with its avatar; avatar URLs that need login (cookies are sent only for trusted domains); the installed build's toast header (a dev run shows "Electron").
- macOS and Linux (section 8). DPI other than 100% is untested. The divider is about 1 px off from the native button zone. If the owner says the gear's hover looks too dark, set `--caption-hover` to `rgba(255, 255, 255, 0.26)`.
- The taskbar highlight fade after focus (1.4 to 2 s) is Windows' own. Only hiding and re-adding the taskbar button would remove it, and that flickers.
- The icon cache in `userData/notification-icons` is never pruned.
- Red badge overlay on the taskbar icon: not implemented (postponed in the Tauri app too).
- Template leftovers: the `ipcMain.on('ping')` demo handler in `index.ts` (the only lint warning, `no-console`), unused `src/renderer/assets/{base.css,electron.svg,wavy-lines.svg}`, the template `README.md`, and `dev-app-update.yml` (points at example.com).

## 7. Build and test recipes

- Checks: `npm run typecheck`, `npx eslint src electron.vite.config.ts` (expect the one warning above), `npx prettier --check .`, `npx electron-vite build`. Dev: `npm run dev`. Installer: `npm run build:win`. All of the builds need a `.env`.
- **Build without creating `.env`** (it is the owner's file): copy `electron.vite.config.ts` to a temporary `electron.vite.tmpenv.config.ts` in the project root with `.env` replaced by `.env.example`, run `npx electron-vite build -c electron.vite.tmpenv.config.ts`, then delete the copy. Check `out/main/index.js` for `APP_URL`.
- **Drive the app without the site UI.** After `npx electron-vite build`, run `node_modules/electron/dist/electron.exe .` from the project root with `--user-data-dir=<scratch folder>`, `--remote-debugging-port=<p>` and optionally `--inspect=<q>`. `http://127.0.0.1:<p>/json` lists four pages: the title bar (`index.html`), the Settings popup (`menu.html`, hidden until opened), the prompt (`prompt.html`) and the site (`https://…`). Node 22 has `fetch` and `WebSocket`, so a small script can call `Runtime.evaluate`, `Input.dispatchMouseEvent` and `Page.captureScreenshot` on each page.
- Useful calls: in the site, `ServiceWorkerRegistration.prototype.showNotification.call(null, 'title', {body:'x', icon:'<url or data URI>'})`. In the title bar, `document.getElementById('settings').click()` opens the menu, and popup rows are `[data-key=…]`.
- **Main-process access** through the `--inspect` port: `process.mainModule.require('electron')`. Find the main window with `getAllWindows().find((w) => w.webContents.getURL().includes('index.html'))`, because index 0 is the hidden popup. Wrap `flashFrame` to log calls, or send `webContents.send('update:state', {status:'available', version:'1.0.1', percent:0})` (also `downloading`, `installing`, `none`) to preview the Update button without a release.
- **Screenshots:** `PrintWindow` on the main window handle in Windows PowerShell, then crop. For the taskbar flash, capture the taskbar strip and count pink pixels against a baseline (the app's own icon is red).
- Minimise from another process with `SendMessage(WM_SYSCOMMAND 0x112, SC_MINIMIZE 0xF020)`. Remember the minimised-but-focused quirk in section 3.
- **Real update test without a release** (done once, end to end): copy `electron-builder.yml` to a temporary config in the project root (delete it afterwards) with a throwaway `appId`, `productName` and `win.executableName`, `publish: {provider: generic, url: http://127.0.0.1:8099}` and `directories.output` pointing at a scratch folder. Build twice with `--publish never --config.extraMetadata.name=<name> --config.extraMetadata.version=1.0.0`, then `1.0.1`, into separate folders. Install v1 silently (`<setup>.exe /S`), serve the v2 folder from a Node static server that supports `Range` (the blockmap download), launch the installed exe with `--remote-debugging-port`, wait for `#update` to be visible, click it, then poll the exe's ProductVersion, a marker file in its data folder, both shortcuts and the Uninstall registry `DisplayVersion`. Clean up with its `Uninstall <name>.exe /S` and delete its data folder.
- Gotchas learned: an output folder outside the project makes electron-builder package the project's `dist/` (test installers grew to 362 MB); the build leaves an empty `%LOCALAPPDATA%\Programs\<name>` folder; `/D=` with forward slashes leaves the installer's Install button disabled, so use backslashes; when a test script changes a port, replace every occurrence.
- Stop dev instances by path only: `Get-Process | Where-Object { $_.Path -eq '<project>\node_modules\electron\dist\electron.exe' }`. Never stop `uncs-electron.exe`, which is the owner's installed copy.
- Do not toggle camera or microphone permissions on the owner's real profile. Test with the isolated user data folder.

## 8. macOS and Linux

Not started. `build:mac`, `build:linux` and the mac entitlements come from the template. On those platforms `CUSTOM_TITLE_BAR` is false, so there is no custom title bar, Settings menu or updater, and the Windows toast XML is not used. The permission prompt, notification handling and single instance are wired before that check and still run, but this is untested. macOS auto-update would need an Apple Developer ID signature (the config has `notarize: false`). The WKWebView findings in the Tauri handoff do not apply: Electron uses Chromium.
