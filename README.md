# Ash & Laurel: The Twenty Crowns

A turn-based gladiator RPG for Android phones and tablets. One hopeful, twenty
tournaments, eighty duels between the dust and the throne.

You make a gladiator, read what the opponent is about to do, and choose your
moment. Three qualifiers and a champion stand between you and each crown. Defeat
costs a small healer's fee and nothing else.

- No ads, no accounts, no network. The only permission is vibration.
- Every picture is drawn in code and every sound is synthesised at run time. There are no image, audio or font files apart from the launcher icon.
- Android 7.0 (API 24) and newer. Portrait.

![Title, the quarter, a champion bout, a champion's card and the smithy](docs/screens.jpg)

Download the signed APK: [ash-and-laurel-1.0.1.apk](dist/ash-and-laurel-1.0.1.apk) (checksum in `dist/SHA256SUMS`).

## Playing

| Action | What it does |
| --- | --- |
| Quick strike | Reliable, returns 6 stamina. Range 1. |
| Heavy strike | Costs 24 stamina, hits hard, cracks a raised shield. A miss leaves you off balance and the reply lands a third harder. Range 1. |
| Arrow | Any range, limited arrows (more with Finesse). |
| Ember bolt | 10 spirit, never misses, slips past armor. |
| Mend | 14 spirit for health. |
| Tonic | Restores 55% of your health. Two per bout, five in the bag. |
| Advance / Retreat | Move between range 1 and 3 with your guard up. |
| Brace | Returns 24 stamina and 5 spirit, softens the next hit by 62%. Bracing a heavy strike leaves them open. |

The strip under the arena always shows the opponent's next move and its likely
damage. The two numbers on an attack button are average damage and chance to hit.
On Android, the back gesture closes dialogs, pauses a bout, or steps back a
screen. With a keyboard, 1 to 9 act and Escape goes back.

## iPhone and iPad

The same game runs on iOS 16 and newer from `ios/`: a small Swift app around the web files the Android app bundles.
It is not on the App Store. Install the `.ipa` with [SideStore](https://sidestore.io), AltStore or Sideloadly, which
sign it with your own Apple ID. With a free Apple ID the signature lasts 7 days, and SideStore and AltStore renew it.

On iPhone and iPad there is no back gesture: Back and Pause are the on-screen
buttons (Escape with a keyboard).

The `iOS` workflow builds the `.ipa` on a GitHub Mac (artifact `ash-and-laurel-ipa`), checks it and plays the game in an iPhone
simulator. It has not been tried on a physical iPhone yet.

## Building

JDK 17 or newer (CI uses 21) and the Android SDK with platform 36.

```
./gradlew assembleDebug      # installable straight away
./gradlew assembleRelease    # R8-shrunk; signed if a keystore is configured
```

Release signing is read from `keystore/signing.properties` (`storeFile`,
`storePassword`, `keyAlias`, `keyPassword`), which is not in the repository.
Without it the release APK is unsigned.

The game also runs in a desktop browser: open
`app/src/main/assets/www/index.html`. Saves then go to localStorage and there is
no vibration.

## Layout

```
app/src/main/java/.../MainActivity.java    full-screen WebView, insets, back, lifecycle
app/src/main/java/.../AndroidBridge.java   storage, vibration, keep-awake, exit
app/src/main/assets/www/
  index.html, css/style.css
  js/data.js       names, prose, the look of each arena
  js/logic.js      the rules: pure, seeded, runs in Node
  js/art.js        drawing helpers, emblems, weapons
  js/fighter.js    the articulated gladiator, costumes and poses
  js/scenery.js    the twenty arenas and their crowds
  js/arena.js      animation, particles, projectiles, event playback
  js/audio.js      synthesised music and effects
  js/icons.js      interface icons
  js/platform.js   Android bridge or browser fallback
  js/ui.js, screens.js, battle.js, main.js   interface, screens, combat, boot and routing
tests/             node --test
tools/sim.js       plays the campaign with bots and prints win rates
tools/play.js      plays the real page in Chromium with touch and takes screenshots
tools/audio-check.js  renders every sound offline and checks levels
tools/make-icon.js    regenerates the launcher icon
tools/sheet.html, stages.html   contact sheets of fighters and arenas
```

## Checking

```
node --test tests/*.test.js
node tools/sim.js 200 --per-bout
node tools/play.js            # needs Playwright; set PLAYWRIGHT to its path
```

All balance numbers live in `TUNE`, `opponent()` and `preview()` in `logic.js`.
Change them, then run the simulation.

The release APK has been checked by building, signature verification and a full
play-through of the same web files in headless Chromium at phone and tablet
sizes. It was built on a machine with no emulator, so reports from real devices
are welcome.

## Origins

Ash & Laurel began as a browser game in the MAGGA arcade collection. This is its
Android edition, rebuilt for touch with new art, sound and rules additions. All
names, art and audio are original to this project.
