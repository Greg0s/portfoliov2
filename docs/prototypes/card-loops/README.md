# Card loops: recording the cards' previews

Each card of the ring can play a short muted loop that tours its product (main spec §7.3). This folder records one
**frame by frame** from the project's own app, then edits it into the covers' frame. Nothing is a screen recording:
every loop is perfectly smooth at 60 frames per second and comes out the same at each run.

## How a loop is made

1. **The app runs locally**, with real data where it can (Lyrix: its dev server and its Worker, which fetch the
   lyrics and covers from LRCLIB and Deezer). Each project's repository describes how, in its
   `docs/portfolio-preview.md` (the shared brief asks for it).
2. **`record-<project>.cjs`** opens it in Chromium twice, a computer (1440 × 1121 at ×1.5) and a phone (376 × 822 at
   ×2), freezes each page's clock (`page.clock`) and animations (CDP `Animation.setPlaybackRate(0)`), and advances
   them by 1/60 s between two screenshots. It types, clicks with a drawn cursor, scrolls with eased curves, and drives
   hidden players for the multiplayer parts. Frames go to `frames/` (`d_*.png`, `m_*.png`).
3. **`compose.cjs`** edits the frames into the covers' frame (`compose.html`): the computer alone, with a camera that
   moves in on the action; the window morphing into the phone for the phone's part (variant A, chosen by Grégoire on
   30 November 2026), then back. Writes `alt-A/`.
4. **`close-loop.py A`** cross-fades the last 0.6 s into the first frame (`alt-A-f/`).
5. **`encode.sh <slug>`** writes the four files the card plays into `public/videos/cards/` (1120 and 720 px, AV1 and
   H.264, 600 KB at most each, checked by `pnpm budgets`).
6. **`cover.cjs`** renders the first frame at 2560 × 1440: the project's cover, so that the card's picture is the
   loop's first frame.

The storyboard (about 15 s): the main action and its satisfying moment on the computer, the phone for another facet,
then a last facet on the computer and a gesture back to a state that looks like the start, for a discreet cross-fade.
One thing moves at a time; typing at one letter per 80 ms; never a hard cut.

## Lyrix

```sh
npm install
# in the Lyrix repository: npx vite --port 5173, and npx wrangler dev --config worker/wrangler.toml --var SIMILARITY_SAMPLE:1
node preplay-lyrix.cjs      # fills the archives' collection (state.json)
node record-lyrix.cjs       # 14 s of frames, both devices
node compose.cjs A frames   # the edit, 15.3 s
python3 close-loop.py A
./encode.sh lyrix
node cover.cjs              # then save cover-final.png as src/content/projects/lyrix/cover.jpg (JPEG, quality 90)
```

The archive days and the words the script plays (24 and 22 November 2026, today's song for the room) are tied to the
day it ran: a new run picks the days and words again (a Worker started with `--var DEV_REVEAL_LYRICS:1` on another
port gives the answers).

## Siemens

No capture of the real tool may be shown, so `siemens.html` draws the whole loop from its time: a 3D robot cell
(three.js from the site's `node_modules`) that deposits metal for 2 s, then shrinks into the "Digital twin" panel of a
generic monitoring dashboard ("Process Monitor", no brand, labelled "Illustration"): live sensors and an alert, a layer
scanned and stacked, a node added to the configuration; then the panel grows back into the robot. Every motion of the
cell repeats within the 15 s, so the last frame is the first: no cross-fade.

```sh
node record-drawn.cjs siemens        # renders/siemens/ at 1920 × 1080, 60 fps (FROM and TO split the frames between runs)
AV1_D=53 H264_D=34 ./encode.sh siemens renders/siemens   # its 3D and live curves need a higher CRF to fit
node record-drawn.cjs siemens cover  # cover-final.png, saved as src/content/projects/siemens/cover.jpg (JPEG, quality 90)
```


## Obaine

Recorded from Obaine's own front (Vue), which Grégoire sent on 30 November 2026 and which stays out of this repository.
Its API is answered in the browser by `mock-obaine.cjs`: the 8 athletes of its code, first names and photos only, with
their presentations empty (nothing invented about real people). The hero's GIF is held on its first image, and the
video players, which can't load, show the athlete's portrait under a play button.

```sh
# in Obaine's front: npm install --legacy-peer-deps --ignore-scripts, then npx vite --port 8001
OBAINE_APP=<that folder> node record-obaine.cjs   # frames-obaine/, both devices
node compose.cjs A frames-obaine -obaine obaine   # the edit, 15.3 s, into alt-A-obaine/
python3 close-loop.py A-obaine
AV1_D=52 H264_D=32 ./encode.sh obaine alt-A-obaine-f
node cover.cjs frames-obaine obaine               # cover-final.png, saved as src/content/projects/obaine/cover.jpg (JPEG, quality 90)
```

## Perfmanager

Only the screenshots already public may be shown, so `perfmanager.html` edits them into the app's own frame from its
time: the "Revue de direction" screenshot is the frame, a drawn cursor clicks the sidebar, and each page slides in where
the content was (the process map, an indicator whose chart draws itself, a project whose figures count up, the
documentation), then back to the review: the last frame is the first, no cross-fade. The camera moves in gently on the
chart and the figures only; people's names are blurred. The screenshots stay out of the repository: copy them from
Grégoire into `.design-assets/perfmanager/` (`qualite_3.jpg`, `qualite_1.png`, `metrologie_6.png`, `projet_2.png`,
`qualite_7.png`).

```sh
node record-drawn.cjs perfmanager        # renders/perfmanager/, 12.1 s
./encode.sh perfmanager renders/perfmanager
node record-drawn.cjs perfmanager cover  # cover-final.png, saved as src/content/projects/perfmanager/cover.jpg (JPEG, quality 90)
```

## What we play?

Filmed from its own site, following the script its repository wrote (`docs/portfolio-preview.md`): the computer picks
2, 6 then 3 players, « Pick for us » draws a game; off camera the drawer closes, then the 3D glasses switch the page to
2D, « music » goes into the search, the glasses switch back to 3D and the logo brings the page back to 4 players. The phone draws its own game on the 3 players' page. A seeded
`Math.random` gives the same draws on every take. Build and serve What we play? first, from its repository:

```sh
BUILD_DAY=2026-11-30 pnpm run build && pnpm run preview   # in the what-we-play repository, port 4173
node record-whatweplay.cjs                      # frames-whatweplay/, the computer's part 2 from frame 336
node compose.cjs A frames-whatweplay -wwp whatweplay   # 15.5 s, into alt-A-wwp/
python3 close-loop.py A-wwp
AV1_D=55 H264_D=35 AV1_M=45 H264_M=30 ./encode.sh what-we-play alt-A-wwp-f
node cover.cjs frames-whatweplay whatweplay     # cover-final.png, saved as src/content/projects/what-we-play/cover.jpg (JPEG, quality 90)
```

## Littérature & Combinatoire

Filmed from its live site (https://combimac.oulico.fr), its texts coming from its own API, on Grégoire's script of
1 December 2026: the sonnets, « Conserver » and one verse kept while every other changes; a tale, two choices picked; the
phone generates two narrations; then the bristols, shuffled 18 times off camera so that words already cross the page,
and clicked four times on camera. The sonnets answer a click on a verse only once a mode is chosen; the bristols' page
sends every click to the exhibition's screens, so the recording blocks its Socket.io library. The draws come from the
server, so every take differs.

```sh
node record-combimac.cjs                        # frames-combimac/: sonnets 0-131, tale 132-299, bristols from 300
node compose.cjs A frames-combimac -cm combimac # 13.6 s, into alt-A-cm/
python3 dissolve.py A-cm 132 18                 # 0.3 s dissolve from the sonnets into the tale
python3 close-loop.py A-cm
AV1_D=45 H264_D=29 ./encode.sh litterature-combinatoire alt-A-cm-f
node cover.cjs frames-combimac combimac         # cover-final.png, saved as src/content/projects/litterature-combinatoire/cover.jpg (JPEG, quality 90)
```

## SNCF Wrapped

Filmed from its own app run locally, with a fictional export made by its own script (the `lyon` profile): the landing,
« Voir mon récap », the file chosen in the import sheet, the 2026 recap and the kilometres; the phone, what it cost (the
months' bars) and the destinations; then « Ta France, version rails », whose map draws itself, and the terminus's share
card going Story, 4:5, Carré, and « Quitter » back to the landing the loop starts from. The app's clock is paused
between frames, so its scripted glides from stop to stop are filmed whole. Never a real export: it holds its owner's identity, address and phone number.

```sh
npm ci && npm run sample -- lyon.csv --profile lyon && npx vite --port 5173   # in the sncf-wrapped repository
SNCF_CSV=<path to lyon.csv> node record-sncf.cjs  # frames-sncf/, the computer's part 2 from frame 396
node compose.cjs A frames-sncf -sn sncf           # 15 s, into alt-A-sn/
python3 close-loop.py A-sn
AV1_D=48 H264_D=31 ./encode.sh sncf-wrapped alt-A-sn-f
node cover.cjs frames-sncf sncf                   # cover-final.png, saved as src/content/projects/sncf-wrapped/cover.jpg (JPEG, quality 90)
```
