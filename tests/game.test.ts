import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BIRD_RENDER_SCALE,
  CAMERA_SPEED,
  classifyDelivery,
  collidesWithHazard,
  createGameState,
  DESTINATION_WORLD_X,
  dropPresent,
  DROP_OFFSET_X,
  getInputState,
  INVULNERABILITY_SECONDS,
  LEVEL_DURATION_SECONDS,
  MAX_CAMERA_X,
  MAX_HEARTS,
  ROOF_Y,
  scoreForDelivery,
  setPaused,
  TARGET_WIDTH,
  updateGame,
  updatePlayer,
} from '../src/game.ts'
import type { Hazard, Player } from '../src/game.ts'

const idle = { up: false, down: false, left: false, right: false }
function makeHazard(
  kind: Hazard['kind'],
  worldX: number,
  y: number,
): Hazard {
  const collisionBox =
    kind === 'bird'
      ? {
          left: -26 * BIRD_RENDER_SCALE,
          right: 26 * BIRD_RENDER_SCALE,
          top: -11 * BIRD_RENDER_SCALE,
          bottom: 11 * BIRD_RENDER_SCALE,
        }
      : kind === 'building'
        ? { left: -63, right: 63, top: -178, bottom: 0 }
        : kind === 'rooftop'
          ? { left: -34, right: 34, top: -25, bottom: 25 }
          : { left: -39, right: 39, top: -28, bottom: 28 }
  return {
    id: 1,
    kind,
    worldX,
    y,
    amplitude: 0,
    frequency: 0,
    phase: 0,
    triggered: false,
    collisionBox,
  }
}

test('keyboard input maps QAOP and arrow keys to independent axes', () => {
  assert.deepEqual(getInputState(new Set(['q', 'arrowleft'])), {
    up: true,
    down: false,
    left: true,
    right: false,
  })
  assert.deepEqual(getInputState(new Set(['a', 'p'])), {
    up: false,
    down: true,
    left: false,
    right: true,
  })
  assert.deepEqual(getInputState(new Set(['arrowdown', 'arrowright'])), {
    up: false,
    down: true,
    left: false,
    right: true,
  })
})

function atRoof(worldX: number) {
  return { worldX, y: ROOF_Y - 1, velocityY: 100 }
}

test('four-direction movement accelerates, brakes, and respects playfield bounds', () => {
  const game = createGameState()
  const player = game.player
  const before = player.x

  updatePlayer(player, { ...idle, right: true }, 0.1)
  assert.ok(player.x > before)
  assert.ok(player.velocityX > 0)

  const movingX = player.x
  updatePlayer(player, idle, 0.02)
  assert.ok(player.x > movingX)
  assert.ok(player.velocityX < 200)

  updatePlayer(player, { ...idle, left: true, up: true }, 8)
  assert.equal(player.x, 110)
  assert.equal(player.y, 105)

  updatePlayer(player, { ...idle, right: true, down: true }, 8)
  assert.equal(player.x, 700)
  assert.equal(player.y, 395)
})

test('diagonal movement is normalised to the same maximum speed as straight movement', () => {
  const straight: Player = {
    x: 400,
    y: 250,
    velocityX: 0,
    velocityY: 0,
    slowSeconds: 0,
    invulnerableSeconds: 0,
  }
  const diagonal = { ...straight }

  updatePlayer(straight, { ...idle, right: true }, 1)
  updatePlayer(diagonal, { ...idle, right: true, up: true }, 1)

  assert.ok(Math.abs(Math.hypot(diagonal.velocityX, diagonal.velocityY) - 275) < 0.01)
  assert.ok(Math.abs(Math.hypot(diagonal.velocityX, diagonal.velocityY) - straight.velocityX) < 0.01)
})

test('fixed-step movement is stable at different frame rates', () => {
  const thirtyFps = createGameState()
  const sixtyFps = createGameState()
  thirtyFps.hazards.forEach((hazard) => (hazard.triggered = true))
  sixtyFps.hazards.forEach((hazard) => (hazard.triggered = true))

  for (let frame = 0; frame < 30; frame += 1) {
    updateGame(thirtyFps, 1 / 30, { ...idle, right: true })
  }
  for (let frame = 0; frame < 60; frame += 1) {
    updateGame(sixtyFps, 1 / 60, { ...idle, right: true })
  }

  assert.ok(Math.abs(thirtyFps.player.x - sixtyFps.player.x) < 0.1)
  assert.ok(Math.abs(thirtyFps.scroll - sixtyFps.scroll) < 0.1)
})

test('present drops use world coordinates and enforce a cooldown', () => {
  const game = createGameState()
  game.scroll = 500
  assert.equal(dropPresent(game), true)
  assert.equal(game.presents[0]?.worldX, 500 + game.player.x + DROP_OFFSET_X)
  assert.equal(game.presents[0]?.y, game.player.y + 17)
  assert.equal(dropPresent(game), false)

  updateGame(game, 0.56)
  assert.equal(dropPresent(game), true)

  setPaused(game, true)
  assert.equal(dropPresent(game), false)
})

test('delivery grades distinguish perfect, successful, assisted, and missed drops', () => {
  const center = DESTINATION_WORLD_X + TARGET_WIDTH / 2
  assert.equal(classifyDelivery(center), 'perfect')
  assert.equal(classifyDelivery(center + 40), 'successful')
  assert.equal(classifyDelivery(center + 80), 'assisted')
  assert.equal(classifyDelivery(center + 100), 'miss')
  assert.deepEqual(
    [
      scoreForDelivery('perfect'),
      scoreForDelivery('successful'),
      scoreForDelivery('assisted'),
    ],
    [150, 100, 50],
  )
})

test('hazard collision bounds use the scaled player hitbox', () => {
  const bird = makeHazard('bird', 100, 200)
  assert.equal(collidesWithHazard(100, 200, bird, 200), true)
  assert.equal(collidesWithHazard(190, 200, bird, 200), true)
  assert.equal(collidesWithHazard(192, 200, bird, 200), false)
  assert.equal(collidesWithHazard(100, 247, bird, 200), true)
  assert.equal(collidesWithHazard(100, 249, bird, 200), false)
  assert.equal(collidesWithHazard(100, 280, bird, 200), false)
})

test('solid building collision boxes catch impacts from either side and above', () => {
  const building = makeHazard('building', 300, 468)
  assert.equal(collidesWithHazard(199, 350, building, 468), true)
  assert.equal(collidesWithHazard(401, 350, building, 468), true)
  assert.equal(collidesWithHazard(300, 265, building, 468), true)
  assert.equal(collidesWithHazard(300, 263, building, 468), false)
})

test('solid buildings use world coordinates while the camera scrolls', () => {
  const game = createGameState()
  game.scroll = 1000
  game.hazards = [
    makeHazard('building', game.scroll + game.player.x - 5 + 20, 468),
  ]
  game.player.y = 350

  const events = updateGame(game, 0.02)

  assert.equal(events[0]?.type, 'hit')
  if (events[0]?.type === 'hit') {
    assert.equal(events[0].hazard, 'building')
  }
  assert.equal(game.hearts, MAX_HEARTS - 1)
  assert.match(game.feedback, /Building collision/)
})

test('successful deliveries award grade-based points only at the destination', () => {
  const game = createGameState()
  game.presents.push(atRoof(DESTINATION_WORLD_X + TARGET_WIDTH / 2))
  const [delivery] = updateGame(game, 0.02)

  assert.deepEqual(delivery, {
    type: 'delivery',
    grade: 'perfect',
    score: 150,
    deliveries: 1,
  })
  assert.equal(game.levelComplete, false)
  assert.equal(game.presents.length, 0)
  assert.match(game.feedback, /Perfect/)
})

test('ordinary successful deliveries award 100 points', () => {
  const game = createGameState()
  game.presents.push(
    atRoof(DESTINATION_WORLD_X + TARGET_WIDTH / 2 + 40),
  )

  const [delivery] = updateGame(game, 0.02)
  assert.equal(delivery?.type, 'delivery')
  if (delivery?.type === 'delivery') {
    assert.equal(delivery.grade, 'successful')
    assert.equal(delivery.score, 100)
  }
})

test('assisted delivery scores lower and misses do not score', () => {
  const game = createGameState()
  const center = DESTINATION_WORLD_X + TARGET_WIDTH / 2
  game.presents.push(atRoof(center + 80))
  const assisted = updateGame(game, 0.02)
  assert.equal(assisted[0]?.type, 'delivery')
  assert.equal(game.score, 50)

  game.presents.push(atRoof(center + 130))
  const missed = updateGame(game, 0.02)
  assert.deepEqual(missed, [{ type: 'miss' }])
  assert.equal(game.score, 50)
  assert.match(game.feedback, /Missed/)
})

test('bird hits remove a heart once and grant 1.5 seconds of invulnerability', () => {
  const game = createGameState()
  game.hazards = [
    {
      ...makeHazard('bird', game.player.x - 5, game.player.y),
    },
  ]

  const firstHit = updateGame(game, 0.02)
  assert.equal(firstHit[0]?.type, 'hit')
  assert.equal(game.hearts, MAX_HEARTS - 1)
  assert.ok(game.player.invulnerableSeconds > 1.4)

  game.hazards.push(
    makeHazard(
      'rooftop',
      game.scroll +
      game.player.x -
      5 +
      CAMERA_SPEED * (INVULNERABILITY_SECONDS + 0.75),
      game.player.y,
    ),
  )
  const protectedHit = updateGame(game, INVULNERABILITY_SECONDS / 2)
  assert.equal(protectedHit.some((event) => event.type === 'hit'), false)
  assert.equal(game.hearts, MAX_HEARTS - 1)

  updateGame(game, INVULNERABILITY_SECONDS)
  assert.equal(game.hearts, MAX_HEARTS - 2)
})

test('snow clouds slow Santa without dealing damage', () => {
  const game = createGameState()
  game.hazards = [
    makeHazard('cloud', game.player.x - 5, game.player.y),
  ]
  const events = updateGame(game, 0.02)

  assert.equal(events[0]?.type, 'cloud')
  assert.ok(game.player.slowSeconds > 2)
  assert.equal(game.hearts, MAX_HEARTS)
})

test('hazards outside the forgiving collision bounds do not cause damage', () => {
  const game = createGameState()
  game.hazards = [
    makeHazard('bird', game.player.x + 120, game.player.y - 100),
  ]
  const events = updateGame(game, 0.02)

  assert.equal(events.some((event) => event.type === 'hit'), false)
  assert.equal(game.hearts, MAX_HEARTS)
})

test('pause freezes movement, hazards, elapsed time, and world progress', () => {
  const game = createGameState()
  setPaused(game, true)
  const pausedState = {
    x: game.player.x,
    elapsedSeconds: game.elapsedSeconds,
    scroll: game.scroll,
  }

  assert.deepEqual(updateGame(game, 30, { ...idle, right: true }), [])
  assert.equal(game.player.x, pausedState.x)
  assert.equal(game.elapsedSeconds, pausedState.elapsedSeconds)
  assert.equal(game.scroll, pausedState.scroll)

  setPaused(game, false)
  updateGame(game, 0.1)
  assert.ok(game.scroll > pausedState.scroll)
})

test('the route takes about 90 seconds and requires both the finish and a delivery', () => {
  const game = createGameState()
  game.hazards.forEach((hazard) => (hazard.triggered = true))

  updateGame(game, LEVEL_DURATION_SECONDS - 0.1)
  assert.ok(game.progress < 1)
  assert.equal(game.levelComplete, false)

  updateGame(game, 0.1)
  assert.equal(game.progress, 1)
  assert.equal(game.scroll, MAX_CAMERA_X)
  assert.equal(game.levelComplete, false)
  assert.ok(Math.abs(game.elapsedSeconds - LEVEL_DURATION_SECONDS) < 0.02)

  game.player.x =
    DESTINATION_WORLD_X +
    TARGET_WIDTH / 2 -
    game.scroll -
    DROP_OFFSET_X
  assert.equal(dropPresent(game), true)
  updateGame(game, 0.7)
  assert.equal(game.deliveries, 1)
  assert.equal(game.levelComplete, true)
  assert.equal(game.feedback, 'London delivery complete!')
  assert.deepEqual(updateGame(game, 1), [])
})

test('a delivery before the end does not complete the run', () => {
  const game = createGameState()
  game.hazards.forEach((hazard) => (hazard.triggered = true))
  game.presents.push(atRoof(DESTINATION_WORLD_X + TARGET_WIDTH / 2))
  updateGame(game, 0.02)

  assert.equal(game.deliveries, 1)
  assert.equal(game.levelComplete, false)
  assert.ok(game.progress < 1)
})

test('a failed run can be restarted with clean state', () => {
  const game = createGameState()
  game.hearts = 0
  updateGame(game, 0.02)
  assert.equal(game.gameOver, true)

  const restarted = createGameState()
  assert.equal(restarted.hearts, MAX_HEARTS)
  assert.equal(restarted.score, 0)
  assert.equal(restarted.deliveries, 0)
  assert.equal(restarted.scroll, 0)
  assert.equal(restarted.gameOver, false)
  assert.deepEqual(restarted.presents, [])
})

test('hazards are deterministic and spaced to avoid stacked collisions', () => {
  const first = createGameState().hazards
  const second = createGameState().hazards
  assert.deepEqual(first, second)
  assert.ok(
    first.every(
      (hazard, index) =>
        index === 0 || hazard.worldX - first[index - 1]!.worldX >= 600,
    ),
  )
  assert.deepEqual(
    new Set(first.map((hazard) => hazard.kind)),
    new Set(['cloud', 'bird', 'rooftop', 'building']),
  )
})

test('world progression uses the same camera distance as the London destination', () => {
  const game = createGameState()
  game.hazards.forEach((hazard) => (hazard.triggered = true))
  updateGame(game, LEVEL_DURATION_SECONDS)

  assert.equal(game.scroll, MAX_CAMERA_X)
  assert.equal(game.targetX, DESTINATION_WORLD_X - MAX_CAMERA_X)
  assert.equal(game.progress, 1)
})
