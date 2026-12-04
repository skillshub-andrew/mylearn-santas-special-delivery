import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  BIRD_RENDER_SCALE,
  CAMERA_SPEED,
  classifyDelivery,
  collidesWithHazard,
  createGameState,
  createHazards,
  DESTINATION_WORLD_X,
  DESTINATION_SIGN_WORLD_X,
  dropPresent,
  DROP_OFFSET_X,
  FINAL_CRASH_SECONDS,
  FINISH_GATE_WORLD_X,
  GROUND_Y,
  getInputState,
  INVULNERABILITY_SECONDS,
  LEVEL_DURATION_SECONDS,
  MAX_CAMERA_X,
  MAX_HEARTS,
  PLAYER_CRASH_DURATION,
  PLAYER_HITBOX_HALF_HEIGHT,
  PLAYER_HITBOX_HALF_WIDTH,
  PLAYER_RENDER_SCALE,
  ROOF_Y,
  scoreForDelivery,
  setPaused,
  STREET_BUILDINGS,
  TARGET_WIDTH,
  updateGame,
  updatePlayer,
} from '../src/game.ts'
import type { Hazard, Player } from '../src/game.ts'
import { BUILDING_VARIANTS } from '../src/londonStreet.ts'

const idle = { up: false, down: false, left: false, right: false }
function makeHazard(
  kind: Hazard['kind'],
  worldX: number,
  y: number,
): Hazard {
  const template = createHazards().find((hazard) => hazard.kind === kind)
  assert.ok(template, `missing ${kind} hazard template`)
  return {
    ...template,
    worldX,
    y,
    amplitude: 0,
    frequency: 0,
    phase: 0,
    triggered: false,
  }
}

function makeBuildingHazard(variantIndex: number): Hazard {
  const building = createHazards().find(
    (hazard) =>
      hazard.kind === 'building' && hazard.buildingVariant === variantIndex,
  )
  assert.ok(building, `missing building variant ${variantIndex}`)
  return { ...building, worldX: 300, y: GROUND_Y }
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
  assert.equal(player.y, 75)

  updatePlayer(player, { ...idle, right: true, down: true }, 8)
  assert.equal(player.x, 700)
  assert.equal(player.y, 440)
})

test('diagonal movement is normalised to the same maximum speed as straight movement', () => {
  const straight: Player = {
    x: 400,
    y: 250,
    velocityX: 0,
    velocityY: 0,
    slowSeconds: 0,
    invulnerableSeconds: 0,
    crashSeconds: 0,
  }
  const diagonal = { ...straight }

  updatePlayer(straight, { ...idle, right: true }, 1)
  updatePlayer(diagonal, { ...idle, right: true, up: true }, 1)

  assert.ok(Math.abs(Math.hypot(diagonal.velocityX, diagonal.velocityY) - 275) < 0.01)
  assert.ok(Math.abs(Math.hypot(diagonal.velocityX, diagonal.velocityY) - straight.velocityX) < 0.01)
})

test('Santa rendering and collision bounds are reduced proportionally', () => {
  const scaleRatio = PLAYER_RENDER_SCALE / 0.9
  assert.ok(scaleRatio >= 0.7 && scaleRatio <= 0.75)
  assert.ok(Math.abs(PLAYER_HITBOX_HALF_WIDTH / 39 - scaleRatio) < 0.001)
  assert.ok(Math.abs(PLAYER_HITBOX_HALF_HEIGHT / 26 - scaleRatio) < 0.001)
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

test('dropping from the expanded lower flight area still crosses the roof', () => {
  const game = createGameState()
  game.player.y = 440

  assert.equal(dropPresent(game), true)
  assert.equal(game.presents[0]?.y, ROOF_Y - 1)
  game.presents[0]!.worldX = DESTINATION_WORLD_X + TARGET_WIDTH / 2
  const events = updateGame(game, 0.02)

  assert.equal(events[0]?.type, 'delivery')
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
  const horizontalLimit =
    26 * BIRD_RENDER_SCALE + PLAYER_HITBOX_HALF_WIDTH
  assert.equal(collidesWithHazard(100 + horizontalLimit - 0.1, 200, bird, 200), true)
  assert.equal(collidesWithHazard(100 + horizontalLimit + 0.1, 200, bird, 200), false)
  const verticalLimit = 11 * BIRD_RENDER_SCALE + PLAYER_HITBOX_HALF_HEIGHT
  assert.equal(collidesWithHazard(100, 200 + verticalLimit - 0.1, bird, 200), true)
  assert.equal(collidesWithHazard(100, 200 + verticalLimit + 0.1, bird, 200), false)
  assert.equal(collidesWithHazard(100, 280, bird, 200), false)
})

test('every foreground building variant has side and roof collision bounds', () => {
  const buildings = createHazards().filter((hazard) => hazard.kind === 'building')
  assert.equal(buildings.length, STREET_BUILDINGS.length)
  assert.ok(buildings.length >= 40)

  const encounteredVariants = new Set<number>()
  for (const [index, building] of buildings.entries()) {
    const streetBuilding = STREET_BUILDINGS[index]
    assert.ok(streetBuilding)
    assert.equal(building.worldX, streetBuilding.worldX)
    assert.equal(building.buildingVariant, streetBuilding.variantIndex)
    const variantIndex = building.buildingVariant
    assert.notEqual(variantIndex, undefined)
    if (variantIndex === undefined) {
      continue
    }
    encounteredVariants.add(variantIndex)
    assert.ok(building.collisionBoxes.length > 1)

    const variant = BUILDING_VARIANTS[variantIndex]
    assert.ok(variant)
    const sideX = building.worldX + variant.width / 2 - 3
    const leftSideX = building.worldX - variant.width / 2 + 3
    const facadeY =
      GROUND_Y - variant.height / 2 + PLAYER_HITBOX_HALF_HEIGHT + 5
    assert.equal(
      collidesWithHazard(sideX + PLAYER_HITBOX_HALF_WIDTH - 0.1, facadeY, building, GROUND_Y),
      true,
    )
    assert.equal(
      collidesWithHazard(sideX + PLAYER_HITBOX_HALF_WIDTH + 0.1, facadeY, building, GROUND_Y),
      false,
    )
    assert.equal(
      collidesWithHazard(leftSideX - PLAYER_HITBOX_HALF_WIDTH + 0.1, facadeY, building, GROUND_Y),
      true,
    )
    assert.equal(
      collidesWithHazard(leftSideX - PLAYER_HITBOX_HALF_WIDTH - 0.1, facadeY, building, GROUND_Y),
      false,
    )
    const roofTop = Math.min(...building.collisionBoxes.map((box) => box.top))
    const roofPeakY = GROUND_Y + roofTop
    assert.equal(
      collidesWithHazard(building.worldX, roofPeakY, building, GROUND_Y),
      true,
    )
    assert.equal(
      collidesWithHazard(
        building.worldX,
        roofPeakY - PLAYER_HITBOX_HALF_HEIGHT - 0.1,
        building,
        GROUND_Y,
      ),
      false,
    )
  }
  assert.equal(encounteredVariants.size, BUILDING_VARIANTS.length)
})

test('building layouts vary, leave open stretches, and keep MO approach clear', () => {
  const buildings = createHazards().filter((hazard) => hazard.kind === 'building')
  const heights = new Set<number>()
  const widths = new Set<number>()
  const gaps: number[] = []
  for (const [index, building] of buildings.entries()) {
    const variant = BUILDING_VARIANTS[building.buildingVariant ?? -1]
    assert.ok(variant)
    heights.add(variant.height)
    widths.add(variant.width)
    const next = buildings[index + 1]
    if (next) {
      const nextVariant = BUILDING_VARIANTS[next.buildingVariant ?? -1]
      assert.ok(nextVariant)
      gaps.push(
        next.worldX -
          nextVariant.width / 2 -
          (building.worldX + variant.width / 2),
      )
    }
  }
  assert.ok(Math.max(...heights) <= 150)
  assert.ok(heights.size >= 8)
  assert.ok(widths.size >= 8)
  assert.ok(gaps.some((gap) => gap >= 180))
  assert.ok(gaps.some((gap) => gap > 0 && gap <= 80))
  assert.ok(buildings.at(-1)!.worldX < DESTINATION_WORLD_X - 200)
})

test('trees are varied, collidable, and placed in open street gaps', () => {
  const hazards = createHazards()
  const buildings = hazards.filter((hazard) => hazard.kind === 'building')
  const trees = hazards.filter((hazard) => hazard.kind === 'tree')
  assert.ok(trees.length >= 10)
  assert.ok(new Set(trees.map((tree) => tree.renderScale)).size >= 5)

  for (const tree of trees) {
    assert.ok(tree.collisionBoxes.length > 0)
    const previous = buildings
      .filter((building) => building.worldX < tree.worldX)
      .at(-1)
    const next = buildings.find((building) => building.worldX > tree.worldX)
    assert.ok(previous && next)
    const previousVariant = BUILDING_VARIANTS[previous.buildingVariant ?? -1]
    const nextVariant = BUILDING_VARIANTS[next.buildingVariant ?? -1]
    assert.ok(previousVariant && nextVariant)
    const treeLeft = tree.worldX + Math.min(...tree.collisionBoxes.map((box) => box.left))
    const treeRight = tree.worldX + Math.max(...tree.collisionBoxes.map((box) => box.right))
    assert.ok(treeLeft > previous.worldX + previousVariant.width / 2)
    assert.ok(treeRight < next.worldX - nextVariant.width / 2)
    assert.equal(
      collidesWithHazard(tree.worldX, GROUND_Y - 70, tree, GROUND_Y),
      true,
    )
  }
})

test('Christmas trees and chimneys have visible collision bounds', () => {
  const tree = makeHazard('tree', 300, GROUND_Y)
  const chimney = makeHazard('chimney', 500, 380)
  assert.equal(collidesWithHazard(300, GROUND_Y - 70, tree, GROUND_Y), true)
  assert.equal(collidesWithHazard(300, GROUND_Y - 170, tree, GROUND_Y), false)
  assert.equal(collidesWithHazard(500, 380, chimney, 380), true)
  assert.equal(collidesWithHazard(500, 380 + PLAYER_HITBOX_HALF_HEIGHT + 9, chimney, 380), false)
  assert.equal(collidesWithHazard(500, 380, chimney, 380), true)
})

test('every chimney is attached to its parent roof in world space', () => {
  const hazards = createHazards()
  const chimneys = hazards.filter((hazard) => hazard.kind === 'chimney')
  assert.ok(chimneys.length >= 3)
  for (const chimney of chimneys) {
    const parent = hazards.find(
      (hazard) =>
        hazard.kind === 'building' &&
        hazard.buildingSeed === chimney.parentBuildingSeed,
    )
    assert.ok(parent)
    const variant = BUILDING_VARIANTS[parent.buildingVariant ?? -1]
    assert.ok(variant)
    const roofOffset =
      variant.roofline === 'mansard' ? -29
        : variant.roofline === 'stepped' ? -20
          : variant.roofline === 'shop' ? 7
            : null
    assert.notEqual(roofOffset, null)
    assert.equal(chimney.worldX, parent.worldX)
    assert.equal(chimney.y, GROUND_Y - variant.height + roofOffset!)
    for (const scroll of [0, parent.worldX - 200, parent.worldX + 200]) {
      assert.equal(chimney.worldX - scroll, parent.worldX - scroll)
    }
  }
})

test('overlapping a building and its chimney causes only one hit', () => {
  const game = createGameState()
  const chimney = game.hazards.find(
    (hazard) => hazard.kind === 'chimney' && hazard.worldX > 1000,
  )!
  const building = game.hazards.find(
    (hazard) =>
      hazard.kind === 'building' &&
      hazard.buildingSeed === chimney.parentBuildingSeed,
  )!
  game.hazards = [building, chimney]
  game.scroll = Math.max(0, building.worldX - 250)
  game.player.x = building.worldX - game.scroll + 5
  game.player.y = chimney.y
  const events = updateGame(game, 0.02)
  assert.equal(events.filter((event) => event.type === 'hit').length, 1)
  assert.equal(game.hearts, MAX_HEARTS - 1)
  assert.equal(chimney.triggered, false)
  assert.equal(building.triggered, false)
})

test('tree and chimney impacts each remove exactly one heart', () => {
  for (const [kind, y] of [
    ['tree', GROUND_Y - 50],
    ['chimney', 380],
  ] as const) {
    const game = createGameState()
    game.player.y = y
    game.hazards = [
      makeHazard(
        kind,
        game.scroll + game.player.x - 5,
        kind === 'tree' ? GROUND_Y : y,
      ),
    ]

    const events = updateGame(game, 0.02)

    assert.equal(events.filter((event) => event.type === 'hit').length, 1)
    assert.equal(game.hearts, MAX_HEARTS - 1)
    assert.ok(game.player.crashSeconds > 0)
    assert.ok(game.effects.some((effect) => effect.type === 'hit'))
    updateGame(game, PLAYER_CRASH_DURATION)
    assert.equal(game.player.crashSeconds, 0)
    assert.equal(game.hearts, MAX_HEARTS - 1)
  }
})

test('solid buildings use world coordinates while the camera scrolls', () => {
  const game = createGameState()
  game.scroll = 1000
  const building = makeBuildingHazard(6)
  building.worldX = game.scroll + game.player.x - 5 + 20
  game.hazards = [building]
  game.player.y = GROUND_Y - BUILDING_VARIANTS[6]!.height / 2

  const events = updateGame(game, 0.02)

  assert.equal(events[0]?.type, 'hit')
  if (events[0]?.type === 'hit') {
    assert.equal(events[0].hazard, 'building')
  }
  assert.equal(game.hearts, MAX_HEARTS - 1)
  assert.equal(game.feedback, 'SLEIGH TROUBLE!')
})

test('buildings stay solid and can be hit again after separation and recovery', () => {
  for (const variantIndex of [2, 3, 6, 10]) {
    const game = createGameState()
    const building = makeBuildingHazard(variantIndex)
    const variant = BUILDING_VARIANTS[variantIndex]!
    building.worldX = 400
    game.hazards = [building]
    game.player.x = building.worldX - variant.width / 2 - PLAYER_HITBOX_HALF_WIDTH + 5
    game.player.y = 440

    const first = updateGame(game, 0.1, { ...idle, right: true })
    assert.equal(first.filter((event) => event.type === 'hit').length, 1)
    assert.equal(game.hearts, MAX_HEARTS - 1)
    assert.equal(building.triggered, false)
    assert.equal(
      collidesWithHazard(game.scroll + game.player.x - 5, game.player.y, building, building.y),
      false,
    )
    updateGame(game, 0.4, { ...idle, right: true })
    assert.equal(game.hearts, MAX_HEARTS - 1)

    game.player.y = 200
    game.player.velocityX = 0
    game.player.velocityY = 0
    updateGame(game, INVULNERABILITY_SECONDS + 0.1)
    assert.equal(building.triggered, false)
    assert.equal(game.player.invulnerableSeconds, 0)
    game.scroll = 0
    game.player.x = building.worldX - variant.width / 2 - PLAYER_HITBOX_HALF_WIDTH + 5
    game.player.y = 440
    const second = updateGame(game, 0.1, { ...idle, right: true })
    assert.equal(second.filter((event) => event.type === 'hit').length, 1)
    assert.equal(game.hearts, MAX_HEARTS - 2)
    assert.equal(building.triggered, false)
  }
})

test('building sides and rooftops block movement during scrolling at different frame rates', () => {
  for (const step of [1 / 30, 1 / 60]) {
    for (const approach of ['left', 'right', 'roof'] as const) {
      const game = createGameState()
      game.scroll = 500
      const building = makeBuildingHazard(2)
      const variant = BUILDING_VARIANTS[2]!
      building.worldX = 900
      game.hazards = [building]
      if (approach === 'roof') {
        game.player.x = building.worldX - game.scroll + 5
        game.player.y = GROUND_Y - variant.height - PLAYER_HITBOX_HALF_HEIGHT - 4
      } else {
        game.player.x =
          building.worldX - game.scroll + 5 +
          (approach === 'left' ? -1 : 1) *
            (variant.width / 2 + PLAYER_HITBOX_HALF_WIDTH + 8)
        game.player.y = 440
      }
      const input =
        approach === 'roof' ? { ...idle, down: true }
          : approach === 'left' ? { ...idle, right: true }
            : { ...idle, left: true }
      const events = []
      for (let frame = 0; frame < 0.3 / step; frame += 1) {
        events.push(...updateGame(game, step, input))
      }
      assert.equal(events.filter((event) => event.type === 'hit').length, 1)
      assert.equal(building.triggered, false)
      assert.equal(
        collidesWithHazard(game.scroll + game.player.x - 5, game.player.y, building, building.y),
        false,
        `${approach} at ${step}`,
      )
    }
  }
})

test('compound roof and facade overlap resolves without trapping Santa', () => {
  for (const [variant, x, y] of [[0, 380, 395], [0, 400, 425], [6, 400, 380]] as const) {
    const game = createGameState()
    const building = makeBuildingHazard(variant)
    building.worldX = 400
    game.hazards = [building]
    game.player.x = x
    game.player.y = y
    updateGame(game, 1 / 60)
    assert.equal(
      collidesWithHazard(game.scroll + game.player.x - 5, game.player.y, building, building.y),
      false,
    )
    assert.equal(game.hearts, MAX_HEARTS - 1)
  }
})

test('diagonal movement remains collision-safe as camera and player move', () => {
  const game = createGameState()
  game.scroll = 500
  game.player.y = 265
  game.hazards = [
    makeHazard(
      'tree',
      game.scroll + game.player.x - 5 + 245,
      GROUND_Y,
    ),
  ]

  const events = updateGame(game, 0.9, {
    ...idle,
    right: true,
    down: true,
  })

  assert.equal(events.filter((event) => event.type === 'hit').length, 1)
  assert.equal(game.hearts, MAX_HEARTS - 1)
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
  assert.equal(game.feedback, 'PERFECT DROP! +150')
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
  assert.match(game.feedback, /MISSED/)
})

test('ordinary building rooftops never award MO delivery points, including after restart', () => {
  for (const game of [createGameState(), createGameState()]) {
    for (const building of STREET_BUILDINGS) {
      game.presents.push(atRoof(building.worldX))
      const events = updateGame(game, 0.02)
      assert.deepEqual(events.filter((event) => event.type === 'delivery'), [])
    }
    assert.equal(game.score, 0)
    assert.equal(game.deliveries, 0)
    assert.ok(game.effects.every((effect) => effect.type !== 'delivery'))
  }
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

test('a hit bird stops flapping, falls under gravity, cannot hit again, and is removed', () => {
  const game = createGameState()
  const bird = makeHazard('bird', game.player.x - 5, game.player.y)
  game.hazards = [bird]
  const hit = updateGame(game, 1 / 60)
  assert.equal(hit.filter((event) => event.type === 'hit').length, 1)
  assert.equal(bird.bird?.status, 'falling')
  if (bird.bird?.status !== 'falling') {
    assert.fail('bird did not start falling')
  }
  const initialY = bird.y
  const wing = bird.bird.wing
  const angle = bird.bird.angle
  setPaused(game, true)
  updateGame(game, 1)
  assert.equal(bird.y, initialY)
  setPaused(game, false)
  const fallingEvents = updateGame(game, 0.3)
  assert.ok(bird.y > initialY)
  assert.ok(bird.bird.velocityY > 0)
  assert.ok(bird.bird.angle > angle)
  assert.equal(bird.bird.wing, wing)
  assert.equal(fallingEvents.some((event) => event.type === 'hit'), false)
  assert.equal(game.hearts, MAX_HEARTS - 1)
  updateGame(game, 2)
  assert.equal(game.hazards.includes(bird), false)
})

test('a bird struck during invulnerability falls without additional damage', () => {
  const game = createGameState()
  game.player.invulnerableSeconds = 1
  const bird = makeHazard('bird', game.player.x - 5, game.player.y)
  game.hazards = [bird]
  const events = updateGame(game, 0.02)
  assert.equal(events.some((event) => event.type === 'hit'), false)
  assert.equal(game.hearts, MAX_HEARTS)
  assert.equal(bird.bird?.status, 'falling')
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

test('the full hazard route stays navigable and completes with a final gift', () => {
  const game = createGameState()
  let dropped = false
  for (let frame = 0; frame < LEVEL_DURATION_SECONDS * 60; frame += 1) {
    const time = game.elapsedSeconds
    const input =
      time < 1.8
        ? { ...idle, up: true }
        : time >= 86.8
          ? { ...idle, right: true }
          : idle
    updateGame(game, 1 / 60, input)
    if (!dropped && game.elapsedSeconds >= 89.1) {
      dropped = dropPresent(game)
    }
    if (game.levelComplete || game.gameOver) {
      break
    }
  }

  assert.equal(dropped, true)
  assert.equal(game.levelComplete, true)
  assert.equal(game.gameOver, false)
  assert.equal(game.deliveries, 1)
  assert.equal(game.hearts, MAX_HEARTS)
  assert.ok(Math.abs(game.elapsedSeconds - LEVEL_DURATION_SECONDS) < 0.02)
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
  game.hearts = 1
  game.hazards = [
    makeHazard('bird', game.player.x - 5, game.player.y),
  ]
  updateGame(game, 0.02)
  assert.equal(game.hearts, 0)
  assert.equal(game.gameOver, false)
  assert.ok(game.finalCrashSeconds > 0)

  const restarted = createGameState()
  assert.equal(restarted.hearts, MAX_HEARTS)
  assert.equal(restarted.score, 0)
  assert.equal(restarted.deliveries, 0)
  assert.equal(restarted.scroll, 0)
  assert.equal(restarted.gameOver, false)
  assert.deepEqual(restarted.presents, [])
})

test('the final crash pauses, then completes before game over', () => {
  const game = createGameState()
  game.hearts = 1
  game.hazards = [
    makeHazard('tree', game.player.x - 5, GROUND_Y),
  ]
  game.player.y = GROUND_Y - 50

  const hit = updateGame(game, 0.02)
  assert.equal(hit[0]?.type, 'hit')
  assert.equal(game.hearts, 0)
  assert.equal(game.gameOver, false)

  setPaused(game, true)
  const remaining = game.finalCrashSeconds
  updateGame(game, FINAL_CRASH_SECONDS)
  assert.equal(game.finalCrashSeconds, remaining)
  assert.equal(game.gameOver, false)

  setPaused(game, false)
  const end = updateGame(game, FINAL_CRASH_SECONDS)
  assert.equal(game.gameOver, true)
  assert.equal(game.finalCrashSeconds, 0)
  assert.equal(end.at(-1)?.type, 'game-over')
})

test('hazards are deterministic and spaced to avoid stacked collisions', () => {
  const first = createGameState().hazards
  const second = createGameState().hazards
  assert.deepEqual(first, second)
  const airborne = first.filter(
    (hazard) =>
      hazard.kind !== 'building' &&
      hazard.kind !== 'tree' &&
      hazard.kind !== 'chimney',
  )
  assert.ok(
    airborne.every(
      (hazard, index) =>
        index === 0 || hazard.worldX - airborne[index - 1]!.worldX >= 450,
    ),
  )
  assert.deepEqual(
    new Set(first.map((hazard) => hazard.kind)),
    new Set(['cloud', 'bird', 'rooftop', 'building', 'tree', 'chimney']),
  )
  assert.equal(airborne[1]!.worldX - airborne[0]!.worldX, 520)
  assert.ok(airborne.filter((hazard) => hazard.worldX > CAMERA_SPEED * 65 + 700).length >= 3)
  assert.ok(airborne.at(-1)!.worldX < DESTINATION_WORLD_X - 1000)
})

test('struck trees stay solid, animate once during invulnerability, and recover', () => {
  const game = createGameState()
  const tree = makeHazard('tree', 300, GROUND_Y)
  game.hazards = [tree]
  game.player.x = 275
  game.player.y = GROUND_Y - 70
  const events = updateGame(game, 0.1, { ...idle, right: true })
  assert.equal(events.filter((event) => event.type === 'hit').length, 1)
  assert.equal(tree.triggered, false)
  assert.ok(tree.treeImpact)
  const remaining = tree.treeImpact.remaining
  updateGame(game, 0.3, { ...idle, right: true })
  assert.equal(game.hearts, MAX_HEARTS - 1)
  assert.ok(tree.treeImpact && tree.treeImpact.remaining < remaining)
  assert.equal(game.hazards.includes(tree), true)
  updateGame(game, 0.8)
  assert.equal(tree.treeImpact, undefined)
  assert.equal(collidesWithHazard(tree.worldX, GROUND_Y - 70, tree, GROUND_Y), true)
})

test('tree impact animation is paused and does not trigger on an invulnerable hit', () => {
  const game = createGameState()
  const tree = makeHazard('tree', game.player.x - 5, GROUND_Y)
  game.player.y = GROUND_Y - 70
  game.player.invulnerableSeconds = 1
  game.hazards = [tree]
  updateGame(game, 0.02)
  assert.equal(game.hearts, MAX_HEARTS)
  assert.equal(tree.treeImpact, undefined)

  game.player.y = 200
  game.player.invulnerableSeconds = 0
  updateGame(game, 0.02)
  game.player.x = tree.worldX - game.scroll + 5
  game.player.y = GROUND_Y - 70
  updateGame(game, 0.02)
  assert.ok(tree.treeImpact)
  setPaused(game, true)
  const remaining = tree.treeImpact.remaining
  updateGame(game, 1)
  assert.equal(tree.treeImpact.remaining, remaining)
})

test('destination sign precedes the office and finish arch clears its right edge', () => {
  assert.ok(DESTINATION_SIGN_WORLD_X < DESTINATION_WORLD_X - 200)
  assert.ok(FINISH_GATE_WORLD_X - 100 > DESTINATION_WORLD_X + TARGET_WIDTH)
  assert.ok(FINISH_GATE_WORLD_X + 100 <= MAX_CAMERA_X + 1000)
})

test('world progression uses the same camera distance as the London destination', () => {
  const game = createGameState()
  game.hazards.forEach((hazard) => (hazard.triggered = true))
  updateGame(game, LEVEL_DURATION_SECONDS)

  assert.equal(game.scroll, MAX_CAMERA_X)
  assert.equal(game.targetX, DESTINATION_WORLD_X - MAX_CAMERA_X)
  assert.equal(game.progress, 1)
})
