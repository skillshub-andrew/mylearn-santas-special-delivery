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
