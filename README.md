# mylearn-santas-special-delivery

The Gift of Learning: a standalone Phase 1 game prototype featuring a playable
side-scrolling London delivery run. It is separate from the 12 Days of myLearn
application.

## Development

Install dependencies and start the Vite development server:

```sh
npm install
npm run dev
```

The server listens on port 5173 and binds to all network interfaces, so it can
be accessed through GitHub Codespaces port forwarding.

Use **Start game** or **Enter** to start the approximately 90-second London run. Fly Santa in
four directions with **Q/A/O/P** (up/down/left/right) or the **arrow keys**;
movement has momentum, so ease off early when changing direction. **Space**
drops a present, **Escape** pauses/resumes, and **R** restarts. Gifts score more
when they land near the centre of the unique MO rooftop at the end of the route.
Dodge collidable foreground buildings with open flying stretches, moving birds,
varying-height Christmas trees and chimneys; snow clouds slow Santa. Hits cost
one of three hearts and trigger a short knockback, impact burst and protective
glow. Buildings and their rooftop chimneys remain solid after a hit; trees
bend and shed snow before returning upright, and struck birds fall away.
The route builds to denser hazards before the final MO delivery approach.

On a touch-capable phone, rotate to landscape and use the left joystick and
right **DROP** button simultaneously. The same route, scoring and collision
rules apply as on desktop. Rotating to portrait pauses an active run; resume
after returning to landscape.

Run a production build with:

```sh
npm run build
```

Run the gameplay logic checks with:

```sh
npm test
```
## Illustrated landing screen asset

The landing screen now uses live, accessible React buttons for **Play game** and **How to play**.
Its illustrated backdrop is a separate binary artwork file. Place the prepared image at
`public/landing-background.webp` (exact filename) using Codespaces or GitHub's file uploader.
Until that asset is present, the existing animated Canvas scene is retained as a fallback.

Do not export UI text or buttons into the artwork: title, logo, buttons, instructions and
modal are implemented in HTML/CSS. The image is decorative and must remain text-free.

The landing screen uses the image at the same 25:14 aspect ratio as the playfield.
**Play game** continues into the unchanged London game; **How to play** opens a native
accessible dialog with Escape and a close control. Audio and gameplay remain unchanged.

## Illustrated London gameplay (asset pack)

The game supports a complete illustrated gameplay layer with a London backdrop,
four Santa animation poses, three snow-covered London building sprites and a
snowy Christmas tree. These are **decorative assets**, not changes to hitboxes:
physics, collisions, controls, scoring, HUD and the existing festive audio
are unchanged. When an illustration is unavailable, its original Canvas
drawing is retained as a fallback.

**Asset installation:** download `gift-of-learning-game-art.zip` from the
ChatGPT project conversation, put it in the root of this repository, and run:

```sh
unzip -o gift-of-learning-game-art.zip
npm run build
npm test
npm run dev
```

The ZIP extracts exactly nine images under `public/game-art/`. After
visually checking the Codespace preview, commit the nine image files.
The TypeScript source is already committed separately, so don't overwrite it
with old files.

**Home-screen audio:** The original festive soundtrack now plays on the
landing screen after the visitor's first tap, click or keypress (provided
Music is enabled). Browsers usually block sound without a user gesture;
the soundtrack cannot be guaranteed to play immediately when the page loads.
Music, sound effects and volume remain independently controllable.
