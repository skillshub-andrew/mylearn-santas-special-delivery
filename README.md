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