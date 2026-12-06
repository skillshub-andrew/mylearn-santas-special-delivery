import {
  BUILDING_VARIANTS,
  createBuildingCollisionBoxes,
  createLondonStreetLayout,
} from './londonStreet.ts'

export const GAME_WIDTH = 1000
export const GAME_HEIGHT = 560
export const GROUND_Y = 510
export const SANTA_X = 220
export const DROP_OFFSET_X = 42
export const ROOF_Y = 424
export const TARGET_WIDTH = 190
export const DESTINATION_WORLD_X = 11100
export const TARGET_SCREEN_CENTER = 600
export const MAX_CAMERA_X =
  DESTINATION_WORLD_X + TARGET_WIDTH / 2 - TARGET_SCREEN_CENTER
export const LEVEL_WORLD_LENGTH = MAX_CAMERA_X + GAME_WIDTH
export const FINISH_GATE_WORLD_X = MAX_CAMERA_X + 890
export const DESTINATION_SIGN_WORLD_X = DESTINATION_WORLD_X - 460
export const LEVEL_DURATION_SECONDS = 90
export const CAMERA_SPEED = MAX_CAMERA_X / LEVEL_DURATION_SECONDS
export const MAX_HEARTS = 3
export const INVULNERABILITY_SECONDS = 1.5
export const DROP_COOLDOWN = 0.55
export const MAX_ACTIVE_PRESENTS = 3
export const BIRD_RENDER_SCALE = 1.1
export const PLAYER_RENDER_SCALE = 0.65
export const PLAYER_HITBOX_HALF_WIDTH = 39 * (PLAYER_RENDER_SCALE / 0.9)
export const PLAYER_HITBOX_HALF_HEIGHT = 26 * (PLAYER_RENDER_SCALE / 0.9)
export const PLAYER_CRASH_DURATION = 0.62
export const FINAL_CRASH_SECONDS = 1.15

const PLAYER_MIN_X = 110
const PLAYER_MAX_X = 700
const PLAYER_MIN_Y = 75
const PLAYER_MAX_Y = 440
const PLAYER_SPEED = 275
const PLAYER_ACCELERATION = 1050
const PLAYER_DECELERATION = 1250
const GRAVITY = 720
const FIXED_STEP = 1 / 60
export interface InputState {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
}

export interface Player {
  x: number
  y: number
  velocityX: number
  velocityY: number
  slowSeconds: number
  invulnerableSeconds: number
  crashSeconds: number
}

export interface Present {
  worldX: number
  y: number
  velocityY: number
}

export type HazardKind =
  | 'cloud'
  | 'bird'
  | 'rooftop'
  | 'building'
  | 'tree'
  | 'chimney'

export interface CollisionBox {
  left: number
  right: number
  top: number
  bottom: number
}

export interface Hazard {
  id: number
  kind: HazardKind
  worldX: number
  y: number
  amplitude: number
  frequency: number
  phase: number
  triggered: boolean
  collisionBoxes: CollisionBox[]
  buildingVariant?: number
  buildingSeed?: number
  renderScale?: number
  parentBuildingSeed?: number
  touching?: boolean
  bird?: BirdState
  treeImpact?: { remaining: number; direction: number }
  roofImpactAt?: number
}

export type BirdState =
  | { status: 'flying' }
  | { status: 'falling'; velocityY: number; angle: number; wing: number }

export interface GameEffect {
  worldX: number
  y: number
  age: number
  duration: number
  type: 'delivery' | 'miss' | 'hit' | 'cloud'
}

export type DeliveryGrade = 'perfect' | 'successful' | 'assisted' | 'miss'

export interface GameState {
  player: Player
  targetX: number
  scroll: number
  elapsedSeconds: number
  progress: number
  phase: 'introduction' | 'journey' | 'final approach'
  paused: boolean
  levelComplete: boolean
  gameOver: boolean
  score: number
  deliveries: number
  hearts: number
  lastDropSeconds: number
  feedback: string
  feedbackSeconds: number
  presents: Present[]
  hazards: Hazard[]
  effects: GameEffect[]
  finalCrashSeconds: number
}

export function getInputState(keys: ReadonlySet<string>): InputState {
  return {
    up: keys.has('arrowup') || keys.has('q'),
    down: keys.has('arrowdown') || keys.has('a'),
    left: keys.has('arrowleft') || keys.has('o'),
    right: keys.has('arrowright') || keys.has('p'),
  }
}

export type GameEvent =
  | { type: 'delivery'; grade: Exclude<DeliveryGrade, 'miss'>; score: number; deliveries: number }
  | { type: 'miss' }
  | { type: 'hit'; hearts: number; hazard: HazardKind }
  | { type: 'cloud'; slowSeconds: number }
  | { type: 'level-complete' }
  | { type: 'game-over' }

const CLOUD_COLLISION_BOXES: CollisionBox[] = [
  { left: -39, right: 39, top: -28, bottom: 28 },
]
const BIRD_COLLISION_BOXES: CollisionBox[] = [
  {
    left: -26 * BIRD_RENDER_SCALE,
    right: 26 * BIRD_RENDER_SCALE,
    top: -11 * BIRD_RENDER_SCALE,
    bottom: 11 * BIRD_RENDER_SCALE,
  },
]
const ROOFTOP_COLLISION_BOXES: CollisionBox[] = [
  { left: -34, right: 34, top: -25, bottom: 25 },
]
const TREE_COLLISION_BOXES: CollisionBox[] = [
  { left: -10, right: 10, top: -122, bottom: -84 },
  { left: -21, right: 21, top: -91, bottom: -47 },
  { left: -31, right: 31, top: -54, bottom: -15 },
  { left: -7, right: 7, top: -18, bottom: 0 },
]
const CHIMNEY_COLLISION_BOXES: CollisionBox[] = [
  { left: -15, right: 15, top: -37, bottom: 8 },
]

const HAZARD_LAYOUT: Array<
  Omit<Hazard, 'id' | 'triggered'>
> = [
  { kind: 'cloud', worldX: 1050, y: 205, amplitude: 0, frequency: 0, phase: 0, collisionBoxes: CLOUD_COLLISION_BOXES },
  { kind: 'bird', worldX: 1570, y: 175, amplitude: 44, frequency: 1.8, phase: 1.73, collisionBoxes: BIRD_COLLISION_BOXES },
  { kind: 'bird', worldX: 2610, y: 270, amplitude: 53, frequency: 1.5, phase: 5.19, collisionBoxes: BIRD_COLLISION_BOXES },
  { kind: 'cloud', worldX: 3130, y: 285, amplitude: 0, frequency: 0, phase: 6.92, collisionBoxes: CLOUD_COLLISION_BOXES },
  { kind: 'bird', worldX: 3650, y: 190, amplitude: 47, frequency: 1.7, phase: 8.65, collisionBoxes: BIRD_COLLISION_BOXES },
  { kind: 'cloud', worldX: 4630, y: 195, amplitude: 0, frequency: 0, phase: 12.11, collisionBoxes: CLOUD_COLLISION_BOXES },
  { kind: 'bird', worldX: 5120, y: 265, amplitude: 50, frequency: 1.6, phase: 13.84, collisionBoxes: BIRD_COLLISION_BOXES },
  { kind: 'bird', worldX: 6100, y: 180, amplitude: 42, frequency: 1.9, phase: 17.3, collisionBoxes: BIRD_COLLISION_BOXES },
  { kind: 'cloud', worldX: 6590, y: 275, amplitude: 0, frequency: 0, phase: 19.03, collisionBoxes: CLOUD_COLLISION_BOXES },
  { kind: 'bird', worldX: 7080, y: 240, amplitude: 39, frequency: 1.7, phase: 20.76, collisionBoxes: BIRD_COLLISION_BOXES },
  { kind: 'rooftop', worldX: 7530, y: 398, amplitude: 0, frequency: 0, phase: 22.49, collisionBoxes: ROOFTOP_COLLISION_BOXES },
  { kind: 'bird', worldX: 8020, y: 220, amplitude: 40, frequency: 1.6, phase: 24.22, collisionBoxes: BIRD_COLLISION_BOXES },
  { kind: 'cloud', worldX: 8510, y: 275, amplitude: 0, frequency: 0, phase: 25.95, collisionBoxes: CLOUD_COLLISION_BOXES },
  { kind: 'bird', worldX: 9000, y: 200, amplitude: 40, frequency: 1.7, phase: 27.68, collisionBoxes: BIRD_COLLISION_BOXES },
  { kind: 'rooftop', worldX: 9490, y: 398, amplitude: 0, frequency: 0, phase: 29.41, collisionBoxes: ROOFTOP_COLLISION_BOXES },
  { kind: 'bird', worldX: 9980, y: 265, amplitude: 36, frequency: 1.6, phase: 31.14, collisionBoxes: BIRD_COLLISION_BOXES },
]

const STREET_LAYOUT = createLondonStreetLayout(
  DESTINATION_WORLD_X - TARGET_WIDTH / 2 - 160,
)
export const STREET_BUILDINGS = STREET_LAYOUT.buildings

export function createHazards(): Hazard[] {
  const hazards: Hazard[] = STREET_BUILDINGS.map((building) => {
    const variant = BUILDING_VARIANTS[building.variantIndex]
    if (!variant) {
      throw new Error(`Unknown London building variant: ${building.variantIndex}`)
    }
    return {
      id: 0,
      kind: 'building',
      worldX: building.worldX,
      y: GROUND_Y,
      amplitude: 0,
      frequency: 0,
      phase: 0,
      triggered: false,
      collisionBoxes: createBuildingCollisionBoxes(variant),
      buildingVariant: building.variantIndex,
      buildingSeed: building.seed,
    }
  })

  for (const gap of STREET_LAYOUT.treeGaps) {
    hazards.push({
      id: 0,
      kind: 'tree',
      worldX: gap.worldX,
      y: GROUND_Y,
      amplitude: 0,
      frequency: 0,
      phase: 0,
      triggered: false,
      collisionBoxes: TREE_COLLISION_BOXES.map((box) => ({
        left: box.left * gap.scale,
        right: box.right * gap.scale,
        top: box.top * gap.scale,
        bottom: box.bottom * gap.scale,
      })),
      renderScale: gap.scale,
    })
  }

  for (const building of STREET_BUILDINGS) {
    const variant = BUILDING_VARIANTS[building.variantIndex]
    if (!variant) {
      throw new Error(`Unknown London building variant: ${building.variantIndex}`)
    }
    const roofOffset =
      variant.roofline === 'mansard' ? -29
        : variant.roofline === 'stepped' ? -20
          : variant.roofline === 'shop' ? 7
            : null
    if (roofOffset === null) {
      continue
    }
    hazards.push({
      id: 0,
      kind: 'chimney',
      worldX: building.worldX,
      y: GROUND_Y - variant.height + roofOffset,
      amplitude: 0,
      frequency: 0,
      phase: 0,
      triggered: false,
      collisionBoxes: CHIMNEY_COLLISION_BOXES.map((box) => ({ ...box })),
      parentBuildingSeed: building.seed,
    })
  }

  for (const layout of HAZARD_LAYOUT) {
    hazards.push({
      id: 0,
      ...layout,
      collisionBoxes: layout.collisionBoxes.map((box) => ({ ...box })),
      triggered: false,
      bird: layout.kind === 'bird' ? { status: 'flying' } : undefined,
    })
  }

  return hazards
    .sort((left, right) => left.worldX - right.worldX)
    .map((hazard, id) => ({ ...hazard, id }))
}

export function createGameState(): GameState {
  return {
    player: {
      x: SANTA_X,
      y: 245,
      velocityX: 0,
      velocityY: 0,
      slowSeconds: 0,
      invulnerableSeconds: 0,
      crashSeconds: 0,
    },
    targetX: DESTINATION_WORLD_X,
    scroll: 0,
    elapsedSeconds: 0,
    progress: 0,
    phase: 'introduction',
    paused: false,
    levelComplete: false,
    gameOver: false,
    score: 0,
    deliveries: 0,
    hearts: MAX_HEARTS,
    lastDropSeconds: Number.NEGATIVE_INFINITY,
    feedback: '',
    feedbackSeconds: 0,
    presents: [],
    hazards: createHazards(),
    effects: [],
    finalCrashSeconds: 0,
  }
}

export function updatePlayer(
  player: Player,
  input: InputState,
  deltaSeconds: number,
): void {
  const horizontal = Number(input.right) - Number(input.left)
  const vertical = Number(input.down) - Number(input.up)
  const inputLength = Math.hypot(horizontal, vertical)
  const inputX = inputLength > 0 ? horizontal / inputLength : 0
  const inputY = inputLength > 0 ? vertical / inputLength : 0
  const speedScale = player.slowSeconds > 0 ? 0.62 : 1
  const targetVelocityX = inputX * PLAYER_SPEED * speedScale
  const targetVelocityY = inputY * PLAYER_SPEED * speedScale
  const acceleration = inputLength > 0 ? PLAYER_ACCELERATION : PLAYER_DECELERATION
  const differenceX = targetVelocityX - player.velocityX
  const differenceY = targetVelocityY - player.velocityY
  const differenceLength = Math.hypot(differenceX, differenceY)
  const maxChange = acceleration * deltaSeconds

  if (differenceLength <= maxChange || differenceLength === 0) {
    player.velocityX = targetVelocityX
    player.velocityY = targetVelocityY
  } else {
    player.velocityX += (differenceX / differenceLength) * maxChange
    player.velocityY += (differenceY / differenceLength) * maxChange
  }

  player.x = clamp(
    player.x + player.velocityX * deltaSeconds,
    PLAYER_MIN_X,
    PLAYER_MAX_X,
  )
  player.y = clamp(
    player.y + player.velocityY * deltaSeconds,
    PLAYER_MIN_Y,
    PLAYER_MAX_Y,
  )
  if (player.slowSeconds > 0) {
    player.slowSeconds = Math.max(0, player.slowSeconds - deltaSeconds)
  }
  if (player.invulnerableSeconds > 0) {
    player.invulnerableSeconds = Math.max(
      0,
      player.invulnerableSeconds - deltaSeconds,
    )
  }
  if (player.crashSeconds > 0) {
    player.crashSeconds = Math.max(0, player.crashSeconds - deltaSeconds)
  }
}

export function classifyDelivery(
  presentWorldX: number,
  destinationWorldX = DESTINATION_WORLD_X,
): DeliveryGrade {
  const offset = Math.abs(presentWorldX - (destinationWorldX + TARGET_WIDTH / 2))
  if (offset <= 22) {
    return 'perfect'
  }
  if (offset <= 57) {
    return 'successful'
  }
  if (offset <= 92) {
    return 'assisted'
  }
  return 'miss'
}

export function scoreForDelivery(
  grade: Exclude<DeliveryGrade, 'miss'>,
): number {
  switch (grade) {
    case 'perfect':
      return 150
    case 'successful':
      return 100
    case 'assisted':
      return 50
  }
}

export function getHazardY(hazard: Hazard, elapsedSeconds: number): number {
  return (
    hazard.y +
    (hazard.amplitude > 0
      ? Math.sin(elapsedSeconds * hazard.frequency + hazard.phase) *
        hazard.amplitude
      : 0)
  )
}

export function collidesWithHazard(
  playerX: number,
  playerY: number,
  hazard: Hazard,
  hazardY: number,
  margin = 0,
): boolean {
  return hazard.collisionBoxes.some((box) => {
    const left = hazard.worldX + box.left
    const right = hazard.worldX + box.right
    const top = hazardY + box.top
    const bottom = hazardY + box.bottom
    return (
      playerX + PLAYER_HITBOX_HALF_WIDTH + margin > left &&
      playerX - PLAYER_HITBOX_HALF_WIDTH - margin < right &&
      playerY + PLAYER_HITBOX_HALF_HEIGHT + margin > top &&
      playerY - PLAYER_HITBOX_HALF_HEIGHT - margin < bottom
    )
  })
}

export function dropPresent(state: GameState): boolean {
  if (
    state.paused ||
    state.levelComplete ||
    state.gameOver ||
    state.finalCrashSeconds > 0 ||
    state.elapsedSeconds - state.lastDropSeconds < DROP_COOLDOWN ||
    state.presents.length >= MAX_ACTIVE_PRESENTS
  ) {
    return false
  }
  state.lastDropSeconds = state.elapsedSeconds
  state.presents.push({
    worldX: state.scroll + state.player.x + DROP_OFFSET_X,
    y: Math.min(state.player.y + 17, ROOF_Y - 1),
    velocityY: 80,
  })
  state.feedback = 'Gift away!'
  state.feedbackSeconds = 1
  return true
}

export function updateGame(
  state: GameState,
  deltaSeconds: number,
  input: InputState = EMPTY_INPUT,
): GameEvent[] {
  if (state.paused || state.levelComplete || state.gameOver) {
    return []
  }

  const events: GameEvent[] = []
  let remaining = Math.max(deltaSeconds, 0)
  while (remaining > 0) {
    const delta = Math.min(remaining, FIXED_STEP)
    remaining -= delta
    if (state.finalCrashSeconds > 0) {
      updateFinalCrash(state, delta, events)
    } else {
      updateStep(state, delta, input, events)
    }
    if (state.levelComplete || state.gameOver) {
      break
    }
  }
  return events
}

function updateStep(
  state: GameState,
  delta: number,
  input: InputState,
  events: GameEvent[],
): void {
  const previousWorldX = state.scroll + state.player.x - 5
  const previousY = state.player.y
  state.elapsedSeconds += delta
  updatePlayer(state.player, input, delta)
  updateWorldProgress(state, delta)
  updateEffects(state, delta)
  updateTreeImpacts(state, delta)
  updatePresents(state, delta, events)
  updateFallingBirds(state, delta)
  updateHazards(state, events, previousWorldX, previousY)

  if (state.hearts <= 0) {
    state.finalCrashSeconds = FINAL_CRASH_SECONDS
    state.feedback = 'Final crash!'
    state.feedbackSeconds = FINAL_CRASH_SECONDS
    return
  }

  if (state.progress >= 1 && state.deliveries > 0) {
    state.levelComplete = true
    state.feedback = 'London delivery complete!'
    state.feedbackSeconds = Number.POSITIVE_INFINITY
    events.push({ type: 'level-complete' })
    return
  }

  if (state.feedbackSeconds > 0 && Number.isFinite(state.feedbackSeconds)) {
    state.feedbackSeconds = Math.max(0, state.feedbackSeconds - delta)
    if (state.feedbackSeconds === 0) {
      state.feedback = ''
    }
  }
}

function updateFinalCrash(
  state: GameState,
  delta: number,
  events: GameEvent[],
): void {
  state.elapsedSeconds += delta
  state.finalCrashSeconds = Math.max(0, state.finalCrashSeconds - delta)
  state.player.crashSeconds = Math.max(0, state.player.crashSeconds - delta)
  state.player.invulnerableSeconds = Math.max(
    0,
    state.player.invulnerableSeconds - delta,
  )
  updateEffects(state, delta)
  updateTreeImpacts(state, delta)
  updateFallingBirds(state, delta)

  if (state.finalCrashSeconds === 0) {
    state.gameOver = true
    state.feedback = 'Santa needs a rest — try the route again!'
    state.feedbackSeconds = Number.POSITIVE_INFINITY
    events.push({ type: 'game-over' })
  }
}

function updateWorldProgress(state: GameState, delta: number): void {
  state.scroll = Math.min(state.scroll + CAMERA_SPEED * delta, MAX_CAMERA_X)
  state.progress = state.scroll / MAX_CAMERA_X
  state.targetX = DESTINATION_WORLD_X - state.scroll
  state.phase =
    state.progress < 0.16
      ? 'introduction'
      : state.progress < 0.78
        ? 'journey'
        : 'final approach'
}

function updatePresents(
  state: GameState,
  delta: number,
  events: GameEvent[],
): void {
  for (let index = state.presents.length - 1; index >= 0; index -= 1) {
    const present = state.presents[index]
    if (!present) {
      continue
    }
    const previousY = present.y
    present.velocityY += GRAVITY * delta
    present.y += present.velocityY * delta

    if (previousY < ROOF_Y && present.y >= ROOF_Y) {
      const grade = classifyDelivery(present.worldX)
      if (grade === 'miss') {
        state.feedback = 'MISSED! TRY THE MO ROOFTOP AGAIN'
        state.feedbackSeconds = 2
        state.effects.push({
          worldX: present.worldX,
          y: ROOF_Y,
          age: 0,
          duration: 0.45,
          type: 'miss',
        })
        events.push({ type: 'miss' })
      } else {
        const points = scoreForDelivery(grade)
        state.score += points
        state.deliveries += 1
        state.feedback =
          grade === 'perfect'
            ? `PERFECT DROP! +${points}`
            : grade === 'assisted'
              ? `JUST MADE IT! +${points}`
              : `SPECIAL DELIVERY! +${points}`
        state.feedbackSeconds = 2.4
        state.effects.push({
          worldX: DESTINATION_WORLD_X + TARGET_WIDTH / 2,
          y: ROOF_Y - 6,
          age: 0,
          duration: 0.8,
          type: 'delivery',
        })
        events.push({
          type: 'delivery',
          grade,
          score: state.score,
          deliveries: state.deliveries,
        })
      }
      state.presents.splice(index, 1)
      continue
    }

    if (present.y > GAME_HEIGHT + 24) {
      state.presents.splice(index, 1)
    }
  }
}

function updateHazards(
  state: GameState,
  events: GameEvent[],
  previousWorldX: number,
  previousY: number,
): void {
  for (const hazard of state.hazards) {
    if (
      hazard.triggered ||
      hazard.bird?.status === 'falling' ||
      hazard.worldX < state.scroll - 120
    ) {
      continue
    }
    if (hazard.worldX > state.scroll + GAME_WIDTH + 120) {
      continue
    }

    const hazardY = getHazardY(hazard, state.elapsedSeconds)
    const playerWorldX = state.scroll + state.player.x - 5
    const solid =
      hazard.kind === 'building' ||
      hazard.kind === 'chimney' ||
      hazard.kind === 'tree'
    if (
      solid &&
      hazard.touching &&
      !collidesWithHazard(playerWorldX, state.player.y, hazard, hazardY, 1)
    ) {
      hazard.touching = false
    }
    const collided = collidesWithHazard(
      playerWorldX,
      state.player.y,
      hazard,
      hazardY,
    )

    if (hazard.kind === 'cloud') {
      if (collided) {
        hazard.triggered = true
        state.player.slowSeconds = 2.2
        state.feedback = 'Snow cloud! Santa is slowed.'
        state.feedbackSeconds = 1.5
        state.effects.push({
          worldX: hazard.worldX,
          y: hazardY,
          age: 0,
          duration: 0.7,
          type: 'cloud',
        })
        events.push({ type: 'cloud', slowSeconds: 2.2 })
      }
      continue
    }

    if (!collided) {
      continue
    }

    const newContact = !solid || !hazard.touching
    if (solid) {
      hazard.touching = true
      resolveSolidCollision(state, hazard, hazardY, previousWorldX, previousY)
    } else if (hazard.kind === 'bird') {
      hazard.y = hazardY
      hazard.amplitude = 0
      hazard.bird = {
        status: 'falling',
        velocityY: 0,
        angle: 0,
        wing: Math.sin(state.elapsedSeconds * 10 + hazard.phase) * 5,
      }
    } else {
      hazard.triggered = true
    }

    if (newContact && (hazard.kind === 'building' || hazard.kind === 'rooftop' || hazard.kind === 'chimney')) {
      hazard.roofImpactAt = state.elapsedSeconds
      if (hazard.kind === 'chimney' && hazard.parentBuildingSeed !== undefined) {
        const parent = state.hazards.find((other) =>
          other.kind === 'building' && other.buildingSeed === hazard.parentBuildingSeed)
        if (parent) parent.roofImpactAt = state.elapsedSeconds
      }
    }
    if (newContact && state.player.invulnerableSeconds <= 0) {
      if (hazard.kind === 'tree') {
        hazard.treeImpact = {
          remaining: 1,
          direction: playerWorldX <= hazard.worldX ? 1 : -1,
        }
      }
      state.hearts = Math.max(0, state.hearts - 1)
      state.player.invulnerableSeconds = INVULNERABILITY_SECONDS
      state.player.crashSeconds = PLAYER_CRASH_DURATION
      state.feedback = 'SLEIGH TROUBLE!'
      state.feedbackSeconds =
        state.hearts === 0 ? FINAL_CRASH_SECONDS : PLAYER_CRASH_DURATION
      state.effects.push({
        worldX: playerWorldX,
        y: state.player.y,
        age: 0,
        duration: state.hearts === 0 ? FINAL_CRASH_SECONDS : PLAYER_CRASH_DURATION,
        type: 'hit',
      })
      events.push({ type: 'hit', hearts: state.hearts, hazard: hazard.kind })
    }
  }
}

function updateTreeImpacts(state: GameState, delta: number): void {
  for (const hazard of state.hazards) {
    if (hazard.treeImpact) {
      hazard.treeImpact.remaining = Math.max(0, hazard.treeImpact.remaining - delta)
      if (hazard.treeImpact.remaining === 0) {
        delete hazard.treeImpact
      }
    }
  }
}

function updateFallingBirds(state: GameState, delta: number): void {
  for (let index = state.hazards.length - 1; index >= 0; index -= 1) {
    const hazard = state.hazards[index]
    if (hazard?.bird?.status !== 'falling') {
      continue
    }
    hazard.bird.velocityY += 420 * delta
    hazard.y += hazard.bird.velocityY * delta
    hazard.bird.angle += 2.4 * delta
    if (
      hazard.y >= GROUND_Y ||
      hazard.worldX < state.scroll - 120 ||
      hazard.worldX > state.scroll + GAME_WIDTH + 120
    ) {
      state.hazards.splice(index, 1)
    }
  }
}

function resolveSolidCollision(
  state: GameState,
  hazard: Hazard,
  hazardY: number,
  previousWorldX: number,
  previousY: number,
): void {
  const epsilon = 0.05
  const worldX = state.scroll + state.player.x - 5
  const y = state.player.y
  const intervals = (axis: 'x' | 'y'): Array<{ start: number; end: number }> => {
    const ranges = hazard.collisionBoxes.flatMap((box) => {
      const left = hazard.worldX + box.left - PLAYER_HITBOX_HALF_WIDTH
      const right = hazard.worldX + box.right + PLAYER_HITBOX_HALF_WIDTH
      const top = hazardY + box.top - PLAYER_HITBOX_HALF_HEIGHT
      const bottom = hazardY + box.bottom + PLAYER_HITBOX_HALF_HEIGHT
      if (axis === 'x' && y > top && y < bottom) {
        return [{ start: left, end: right }]
      }
      if (axis === 'y' && worldX > left && worldX < right) {
        return [{ start: top, end: bottom }]
      }
      return []
    }).sort((a, b) => a.start - b.start)
    const merged: Array<{ start: number; end: number }> = []
    for (const range of ranges) {
      const last = merged.at(-1)
      if (last && range.start <= last.end) {
        last.end = Math.max(last.end, range.end)
      } else {
        merged.push({ ...range })
      }
    }
    return merged
  }
  const candidates: Array<{ axis: 'x' | 'y'; value: number; distance: number; entered: boolean }> = []
  for (const axis of ['x', 'y'] as const) {
    const current = axis === 'x' ? worldX : y
    const previous = axis === 'x' ? previousWorldX : previousY
    const range = intervals(axis).find((interval) => current > interval.start && current < interval.end)
    if (!range) {
      continue
    }
    for (const [value, entered] of [
      [range.start - epsilon, previous <= range.start],
      [range.end + epsilon, previous >= range.end],
    ] as const) {
      const screenValue = axis === 'x' ? value - state.scroll + 5 : value
      const min = axis === 'x' ? PLAYER_MIN_X : PLAYER_MIN_Y
      const max = axis === 'x' ? PLAYER_MAX_X : PLAYER_MAX_Y
      if (screenValue >= min && screenValue <= max) {
        candidates.push({ axis, value, distance: Math.abs(value - current), entered })
      }
    }
  }
  candidates.sort((a, b) => Number(b.entered) - Number(a.entered) || a.distance - b.distance)
  const correction = candidates[0]
  if (!correction) {
    return
  }
  if (correction.axis === 'x') {
    state.player.x = correction.value - state.scroll + 5
    if ((correction.value - worldX) * state.player.velocityX < 0) {
      state.player.velocityX = 0
    }
  } else {
    state.player.y = correction.value
    if ((correction.value - y) * state.player.velocityY < 0) {
      state.player.velocityY = 0
    }
  }
}

function updateEffects(state: GameState, delta: number): void {
  for (let index = state.effects.length - 1; index >= 0; index -= 1) {
    const effect = state.effects[index]
    if (!effect) {
      continue
    }
    effect.age += delta
    if (effect.age >= effect.duration) {
      state.effects.splice(index, 1)
    }
  }
}

export function setPaused(state: GameState, paused: boolean): void {
  if (state.levelComplete || state.gameOver) {
    return
  }
  state.paused = paused
}

export const EMPTY_INPUT: InputState = {
  up: false,
  down: false,
  left: false,
  right: false,
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value))
}
