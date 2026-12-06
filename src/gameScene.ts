import {
  GAME_HEIGHT,
  GAME_WIDTH,
  GROUND_Y,
  BIRD_RENDER_SCALE,
  DESTINATION_SIGN_WORLD_X,
  FINAL_CRASH_SECONDS,
  FINISH_GATE_WORLD_X,
  getHazardY,
  PLAYER_RENDER_SCALE,
  PLAYER_CRASH_DURATION,
  ROOF_Y,
  TARGET_WIDTH,
} from './game.ts'
import type { GameEffect, GameState, Hazard, Present } from './game.ts'
import { BUILDING_VARIANTS } from './londonStreet.ts'
import type { BuildingVariant } from './londonStreet.ts'
import { illustratedAsset } from './illustratedAssets.ts'

const COLORS = {
  deepBlue: '#00006c',
  blue: '#1739e5',
  aqua: '#87edd2',
  peach: '#fde9d3',
  snow: '#f5f5f0',
  gold: '#ffd35c',
  navy: '#07134d',
}

const DISTANT_TOWERS = [
  { x: -110, width: 68, height: 84 },
  { x: 25, width: 96, height: 126 },
  { x: 182, width: 60, height: 96 },
  { x: 324, width: 104, height: 144 },
  { x: 506, width: 71, height: 101 },
  { x: 656, width: 118, height: 158 },
  { x: 852, width: 62, height: 93 },
  { x: 998, width: 100, height: 132 },
  { x: 1168, width: 78, height: 112 },
  { x: 1334, width: 126, height: 167 },
  { x: 1548, width: 66, height: 91 },
  { x: 1692, width: 112, height: 142 },
  { x: 1884, width: 76, height: 116 },
  { x: 2048, width: 120, height: 154 },
  { x: 2250, width: 72, height: 98 },
  { x: 2408, width: 114, height: 148 },
  { x: 2604, width: 86, height: 122 },
  { x: 2780, width: 122, height: 156 },
  { x: 2988, width: 71, height: 102 },
  { x: 3148, width: 112, height: 139 },
  { x: 3310, width: 82, height: 118 },
  { x: 3482, width: 122, height: 154 },
  { x: 3690, width: 68, height: 90 },
  { x: 3844, width: 104, height: 137 },
  { x: 4022, width: 76, height: 108 },
  { x: 4205, width: 114, height: 149 },
  { x: 4390, width: 83, height: 119 },
  { x: 4570, width: 108, height: 142 },
]

const DISTANT_PARALLAX = 0.27
const TOWER_BRIDGE_WORLD_X = 280
const BIG_BEN_WORLD_X = 750
const LONDON_EYE_WORLD_X = 1230
const START_MARKER_WORLD_X = 68

export function drawGameScene(
  context: CanvasRenderingContext2D,
  state: GameState,
  reducedMotion = false,
): void {
  context.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT)
  const backdrop = illustratedAsset('london-backdrop')
  if (backdrop) context.drawImage(backdrop, 0, 0, GAME_WIDTH, GAME_HEIGHT)
  else drawNightSky(context)
  context.save()
  const finalCrash = state.finalCrashSeconds > 0
  const crashRemaining = finalCrash
    ? state.finalCrashSeconds
    : state.player.crashSeconds
  const crashDuration = finalCrash
    ? FINAL_CRASH_SECONDS
    : PLAYER_CRASH_DURATION
  if (!reducedMotion && crashRemaining > 0) {
    const shake = 6 * (crashRemaining / crashDuration)
    context.translate(
      Math.sin(state.elapsedSeconds * 48) * shake,
      Math.sin(state.elapsedSeconds * 63) * shake * 0.45,
    )
  }
  if (!backdrop) {
    drawStarsAndMoon(context, state.elapsedSeconds)
    drawAurora(context, state.elapsedSeconds)
    drawAtmosphericHaze(context, state.elapsedSeconds)
    drawMountainLayer(context, state.scroll)
    drawDistantCity(context, state.scroll)
    drawBigBen(context, state.scroll)
    drawTowerBridge(context, state.scroll)
    drawLondonEye(context, state.scroll, state.elapsedSeconds, reducedMotion)
  }
  drawHazards(context, state.hazards, state.scroll, state.elapsedSeconds, reducedMotion)
  drawSnowbank(context, state.scroll)
  drawRouteMarkers(context, state.scroll, state.elapsedSeconds)
  drawTarget(context, state.targetX, state.elapsedSeconds)
  drawSnowfall(context, state.elapsedSeconds)
  drawNearSnowfall(context, state.elapsedSeconds, reducedMotion)

  for (const effect of state.effects) {
    drawEffect(context, effect, state.scroll, reducedMotion)
  }
  for (const present of state.presents) {
    drawPresent(context, present, state.elapsedSeconds, state.scroll)
  }
  drawMagicalTrail(context, state.player.x, state.player.y, state.elapsedSeconds, reducedMotion)
  drawSantaIllustratedOrFallback(context, state, reducedMotion)
  context.restore()
}

function drawHazards(
  context: CanvasRenderingContext2D,
  hazards: Hazard[],
  cameraX: number,
  time: number,
  reducedMotion: boolean,
): void {
  for (const hazard of hazards) {
    if (
      hazard.triggered &&
      hazard.kind !== 'building' &&
      hazard.kind !== 'chimney' &&
      hazard.kind !== 'tree'
    ) {
      continue
    }
    const x = hazard.worldX - cameraX
    if (x < -110 || x > GAME_WIDTH + 110) {
      continue
    }
    const y = getHazardY(hazard, time)
    context.save()
    if (hazard.kind === 'cloud') {
      context.globalAlpha = 0.8
      context.fillStyle = '#d8e6ff'
      for (const puff of [
        [-34, 3, 25],
        [-15, -9, 29],
        [12, -4, 33],
        [35, 5, 23],
      ]) {
        context.beginPath()
        context.ellipse(x + puff[0]!, y + puff[1]!, puff[2]!, 23, 0, 0, Math.PI * 2)
        context.fill()
      }
      context.fillStyle = 'rgba(255,255,255,0.82)'
      for (let flake = 0; flake < 5; flake += 1) {
        context.beginPath()
        context.arc(x - 24 + flake * 12, y + 34 + (flake % 2) * 5, 2, 0, Math.PI * 2)
        context.fill()
      }
    } else if (hazard.kind === 'bird') {
      const falling = hazard.bird?.status === 'falling' ? hazard.bird : null
      const wing = falling?.wing ?? Math.sin(time * 10 + hazard.phase) * 5
      context.translate(x, y)
      context.rotate(reducedMotion ? 0 : (falling?.angle ?? 0))
      context.scale(BIRD_RENDER_SCALE, BIRD_RENDER_SCALE)
      context.fillStyle = hazard.id % 2 === 0 ? '#a9bfd2' : '#bac9d6'
      context.strokeStyle = '#132555'
      context.lineWidth = 1.5
      context.beginPath()
      context.moveTo(-8, 0)
      context.lineTo(-23, -5)
      context.lineTo(-20, 2)
      context.lineTo(-24, 5)
      context.lineTo(-7, 5)
      context.closePath()
      context.fill()
      context.stroke()
      context.fillStyle = '#e3eaf0'
      context.beginPath()
      context.ellipse(0, 1, 13, 7, -0.12, 0, Math.PI * 2)
      context.fill()
      context.stroke()
      context.fillStyle = '#9eb6c5'
      context.beginPath()
      context.ellipse(10, -4, 5, 5, 0, 0, Math.PI * 2)
      context.fill()
      context.stroke()
      context.fillStyle = '#7291a5'
      context.beginPath()
      context.ellipse(6, 0, 3, 5, -0.4, 0, Math.PI * 2)
      context.fill()
      context.fillStyle = '#b5c9d8'
      context.beginPath()
      context.moveTo(-4, 0)
      context.quadraticCurveTo(-9, -9 - wing, -18, -8 - wing)
      context.quadraticCurveTo(-17, 0, -7, 5)
      context.quadraticCurveTo(0, 6, 2, 2)
      context.closePath()
      context.fill()
      context.stroke()
      context.strokeStyle = '#6e899e'
      context.lineWidth = 1
      context.beginPath()
      context.moveTo(-12, -3 - wing * 0.6)
      context.lineTo(-7, 3)
      context.moveTo(-8, -4 - wing * 0.6)
      context.lineTo(-3, 3)
      context.stroke()
      context.fillStyle = '#ffd36e'
      context.beginPath()
      context.moveTo(14, -5)
      context.lineTo(20, -3)
      context.lineTo(14, -1)
      context.fill()
      context.fillStyle = '#101b52'
      context.beginPath()
      context.arc(11, -3, 1, 0, Math.PI * 2)
      context.fill()
    } else if (hazard.kind === 'rooftop') {
      context.fillStyle = '#17265e'
      context.fillRect(x - 34, y - 9, 68, 34)
      context.fillStyle = '#253d88'
      context.fillRect(x - 27, y - 23, 54, 15)
      context.fillStyle = '#ffd47c'
      context.fillRect(x - 21, y - 3, 11, 16)
      context.fillRect(x + 9, y - 3, 11, 16)
      context.fillStyle = '#e6f0ff'
      context.fillRect(x - 37, y - 27, 74, 8)
      drawFallingSnow(context,x,y-25,70,hazard.roofImpactAt,time,reducedMotion)
    } else if (hazard.kind === 'tree') {
      const tree = illustratedAsset('snowy-tree')
      if (tree) {
        const scale = hazard.renderScale ?? 1
        context.save()
        context.translate(x, y)
        context.scale(scale, scale)
        const impact = hazard.treeImpact
        if (impact && !reducedMotion) {
          const elapsed = 1 - impact.remaining
          context.rotate(impact.direction * 0.18 * Math.sin(elapsed * 16) * Math.exp(-elapsed * 4))
        }
        context.drawImage(tree, -43, -145, 86, 145)
        context.restore()
        if (impact) drawIllustratedTreeSnow(context, x, y, scale, impact, reducedMotion)
      } else drawChristmasTree(context, x, y, hazard, reducedMotion)
    } else if (hazard.kind === 'chimney') {
      drawChimney(context, x, y, hazard.id, time)
    } else {
      const building = BUILDING_VARIANTS[hazard.buildingVariant ?? -1]
      if (building) {
        const sprites = ['london-house-gable','london-house-low','london-house-wide'] as const
        const artwork = illustratedAsset(sprites[(hazard.buildingVariant ?? 0) % sprites.length])
        if (artwork) {
          context.drawImage(artwork, x - building.width / 2 - 8,
            GROUND_Y - building.height - 35, building.width + 16, building.height + 35)
        } else {
          drawDecorativeBuilding(
            context,
            x - building.width / 2,
            building,
            hazard.buildingSeed ?? hazard.id,
            time,
          )
        }
        drawFallingSnow(context, x, y-building.height-12, building.width,
          hazard.roofImpactAt, time, reducedMotion)
      }
    }
    context.restore()
  }
}

function drawChristmasTree(
  context: CanvasRenderingContext2D,
  x: number,
  baseline: number,
  hazard: Hazard,
  reducedMotion: boolean,
): void {
  const seed = hazard.id
  const scale = hazard.renderScale ?? 1
  const impact = hazard.treeImpact
  const elapsed = impact ? 1 - impact.remaining : 1
  context.save()
  context.translate(x, baseline)
  context.scale(scale, scale)
  if (impact && !reducedMotion) {
    const bend = impact.direction * 0.18 * Math.sin(elapsed * 16) * Math.exp(-elapsed * 4)
    context.rotate(bend)
  }
  const treeBase = 0
  context.fillStyle = '#79523c'
  context.fillRect(-6, treeBase - 23, 12, 23)

  for (const tier of [
    { tip: -130, base: -86, halfWidth: 14 },
    { tip: -97, base: -51, halfWidth: 24 },
    { tip: -62, base: -15, halfWidth: 36 },
  ]) {
    context.fillStyle = seed % 2 === 0 ? '#087b6b' : '#0a705f'
    context.beginPath()
    context.moveTo(0, treeBase + tier.tip)
    context.lineTo(-tier.halfWidth, treeBase + tier.base)
    context.lineTo(tier.halfWidth, treeBase + tier.base)
    context.closePath()
    context.fill()
    context.strokeStyle = '#a8f4e3'
    context.lineWidth = 2
    context.beginPath()
    context.moveTo(0, treeBase + tier.tip + 3)
    context.lineTo(-tier.halfWidth + 3, treeBase + tier.base - 2)
    context.stroke()
    context.strokeStyle = '#f5fbff'
    context.lineWidth = 6
    context.lineCap = 'round'
    context.beginPath()
    context.moveTo(-tier.halfWidth + 4, treeBase + tier.base - 4)
    context.quadraticCurveTo(-tier.halfWidth / 2, treeBase + tier.base - 8, -2, treeBase + tier.base - 4)
    context.moveTo(3, treeBase + tier.base - 3)
    context.quadraticCurveTo(tier.halfWidth / 2, treeBase + tier.base - 7, tier.halfWidth - 4, treeBase + tier.base - 4)
    context.stroke()
  }
  for (let ornament = 0; ornament < 4; ornament += 1) {
    const ornamentY = treeBase - 42 - ornament * 17
    const ornamentX = ornament % 2 === 0 ? -12 : 11
    context.fillStyle = ornament % 2 === seed % 2 ? '#ffd35c' : '#ff7284'
    context.beginPath()
    context.arc(ornamentX, ornamentY, 3.2, 0, Math.PI * 2)
    context.fill()
  }
  context.fillStyle = '#ffd35c'
  context.shadowColor = '#ffd35c'
  context.shadowBlur = 7
  drawFourPointStar(context, 0, treeBase - 132, 5)
  context.restore()
  if (impact) {
    context.save()
    context.fillStyle = '#f5f5f0'
    context.globalAlpha = Math.min(1, impact.remaining * 1.7)
    for (let particle = 0; particle < 28; particle += 1) {
      const spread = (particle % 11) - 5
      const particleX = x + spread * (4 + elapsed * 9) + (reducedMotion ? 0 : impact.direction * elapsed * 17)
      const particleY = baseline - scale * (116 - (particle % 7) * 13) + (reducedMotion ? 0 : elapsed * elapsed * (95 + particle * 11))
      context.beginPath()
      context.arc(particleX, particleY, particle % 4 === 0 ? 4.5 : 2.2, 0, Math.PI * 2)
      context.fill()
    }
    context.restore()
  }
}

function drawChimney(
  context: CanvasRenderingContext2D,
  x: number,
  roofY: number,
  seed: number,
  time: number,
): void {
  context.fillStyle = '#93464e'
  context.fillRect(x - 11, roofY - 28, 22, 36)
  context.fillStyle = '#c46b68'
  context.fillRect(x - 7, roofY - 25, 5, 28)
  context.fillStyle = '#22366f'
  context.fillRect(x - 15, roofY - 35, 30, 7)
  context.fillStyle = '#f5f5f0'
  context.fillRect(x - 16, roofY - 38, 32, 4)
  context.fillStyle = '#f5f5f0'
  for (let puff = 0; puff < 2; puff += 1) {
    const drift = Math.sin(time * 1.7 + seed + puff) * 3
    context.globalAlpha = 0.58 - puff * 0.16
    context.beginPath()
    context.arc(
      x + drift - puff * 4,
      roofY - 47 - puff * 8,
      4 + puff,
      0,
      Math.PI * 2,
    )
    context.fill()
  }
  context.globalAlpha = 1
}

function drawAtmosphericHaze(context: CanvasRenderingContext2D, time: number): void {
  context.save()
  const glow = context.createRadialGradient(490, 424, 30, 490, 424, 515)
  glow.addColorStop(0, 'rgba(255, 169, 130, 0.18)')
  glow.addColorStop(0.42, 'rgba(123, 103, 245, 0.10)')
  glow.addColorStop(1, 'rgba(75, 108, 245, 0)')
  context.fillStyle = glow
  context.fillRect(0, 100, GAME_WIDTH, 410)
  const offset = Math.sin(time * 0.24) * 13
  for (let i = 0; i < 3; i += 1) {
    const x = 210 + i * 320 + offset
    const mist = context.createRadialGradient(x, 373, 3, x, 373, 195)
    mist.addColorStop(0, 'rgba(181, 171, 255, 0.11)')
    mist.addColorStop(1, 'rgba(181, 171, 255, 0)')
    context.fillStyle = mist
    context.fillRect(x - 195, 190, 390, 370)
  }
  context.restore()
}

function drawMagicalTrail(context: CanvasRenderingContext2D, x: number, y: number,
  time: number, reducedMotion: boolean): void {
  context.save()
  context.lineCap = 'round'
  const tail = reducedMotion ? 90 : 190
  for (let ribbon = 0; ribbon < 3; ribbon += 1) {
    context.beginPath()
    context.moveTo(x - 40, y + 24)
    context.bezierCurveTo(x - 80, y + 32 - ribbon * 7,
      x - tail * 0.62, y - 4 + Math.sin(time * 2 + ribbon) * 12,
      x - tail, y + 24 + ribbon * 8 + Math.sin(time * 1.4 + ribbon) * 8)
    context.strokeStyle = ribbon === 0 ? 'rgba(255,215,115,0.82)' :
      ribbon === 1 ? 'rgba(135,237,210,0.62)' : 'rgba(191,135,255,0.48)'
    context.shadowColor = ribbon === 0 ? '#ffcd69' : '#87edd2'
    context.shadowBlur = 16
    context.lineWidth = ribbon === 0 ? 4.1 : 2.4
    context.stroke()
  }
  context.shadowBlur = 12
  for (let i = 0; i < 16; i += 1) {
    const progress = i / 16
    const shimmer = reducedMotion ? 0 : Math.sin(time * 5 + i * 1.3) * 5
    const px = x - 49 - progress * tail
    const py = y + 21 + Math.sin(progress * 8 + time * 2) * 11 + shimmer
    context.globalAlpha = 0.9 - progress * 0.62
    context.fillStyle = i % 4 === 0 ? '#87edd2' : '#ffe5a4'
    context.beginPath()
    context.arc(px, py, i % 5 === 0 ? 3.2 : 1.7, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()
}

function drawNearSnowfall(context: CanvasRenderingContext2D, time: number, reducedMotion: boolean): void {
  context.save()
  for (let index = 0; index < 28; index += 1) {
    const speed = reducedMotion ? 0 : 38 + (index % 7) * 9
    const y = ((time * speed + index * 109) % (GAME_HEIGHT + 48)) - 24
    const x = wrap(index * 227 + (reducedMotion ? 0 : time * (5 + index % 4))
      + Math.sin(time * 0.7 + index * 2) * 16, GAME_WIDTH)
    const r = 1.5 + (index % 4) * 0.65
    context.globalAlpha = 0.26 + (index % 5) * 0.1
    context.fillStyle = '#edf7ff'
    context.beginPath()
    context.arc(x, y, r, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()
}

function drawBuildingFestiveTrim(context: CanvasRenderingContext2D, x: number,
  top: number, building: BuildingVariant, seed: number, time: number): void {
  const width = building.width
  // Warm fairy lights hang below the eaves without changing collision geometry.
  context.save()
  context.strokeStyle = 'rgba(255,214,136,0.75)'
  context.lineWidth = 1.4
  context.beginPath()
  context.moveTo(x + 8, top + 27)
  context.quadraticCurveTo(x + width / 2, top + 36, x + width - 8, top + 27)
  context.stroke()
  const count = Math.max(4, Math.floor(width / 17))
  for (let i = 0; i < count; i += 1) {
    const px = x + 8 + i * ((width - 16) / (count - 1))
    const py = top + 27 + 9 * Math.sin(Math.PI * i / (count - 1))
    const color = (seed + i) % 3 === 0 ? '#87edd2' :
      (seed + i) % 3 === 1 ? '#ffd36e' : '#ffb6c5'
    context.fillStyle = color
    context.shadowColor = color
    context.shadowBlur = (seed + i) % 3 === 0 ? 6 + Math.sin(time * 2 + i + seed) * 2 : 0
    context.beginPath()
    context.ellipse(px, py, 2.4, 3.3, 0, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()
}

function drawNightSky(context: CanvasRenderingContext2D): void {
  const sky = context.createLinearGradient(0, 0, 0, GAME_HEIGHT)
  sky.addColorStop(0, '#020653')
  sky.addColorStop(0.42, COLORS.deepBlue)
  sky.addColorStop(0.78, '#172d96')
  sky.addColorStop(1, '#375cc3')
  context.fillStyle = sky
  context.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT)

  const horizon = context.createLinearGradient(0, 268, 0, 489)
  horizon.addColorStop(0, 'rgba(77, 120, 255, 0)')
  horizon.addColorStop(0.74, 'rgba(88, 130, 255, 0.16)')
  horizon.addColorStop(1, 'rgba(255, 190, 110, 0.15)')
  context.fillStyle = horizon
  context.fillRect(0, 268, GAME_WIDTH, 221)
}

function drawStarsAndMoon(
  context: CanvasRenderingContext2D,
  time: number,
): void {
  for (let index = 0; index < 94; index += 1) {
    const x = (index * 193 + 31) % GAME_WIDTH
    const y = (index * 79 + 19) % 310
    const radius = index % 11 === 0 ? 2 : index % 3 === 0 ? 1.4 : 0.85
    const alpha = 0.43 + (Math.sin(time * 2 + index) + 1) * 0.26

    context.globalAlpha = alpha
    context.fillStyle = index % 8 === 0 ? COLORS.aqua : COLORS.snow
    context.beginPath()
    context.arc(x, y, radius, 0, Math.PI * 2)
    context.fill()

    if (index % 17 === 0) {
      drawFourPointStar(context, x, y, 4 + Math.sin(time + index) * 1.2)
    }
  }
  context.globalAlpha = 1

  const moonGlow = context.createRadialGradient(790, 92, 3, 790, 92, 81)
  moonGlow.addColorStop(0, 'rgba(255, 233, 194, 0.35)')
  moonGlow.addColorStop(0.4, 'rgba(255, 233, 194, 0.13)')
  moonGlow.addColorStop(1, 'rgba(255, 233, 194, 0)')
  context.fillStyle = moonGlow
  context.beginPath()
  context.arc(790, 92, 81, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = COLORS.peach
  context.beginPath()
  context.arc(790, 92, 28, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = 'rgba(196, 146, 117, 0.22)'
  context.beginPath()
  context.arc(782, 84, 5, 0, Math.PI * 2)
  context.arc(800, 99, 3, 0, Math.PI * 2)
  context.fill()
}

function drawFourPointStar(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
): void {
  context.save()
  context.fillStyle = COLORS.snow
  context.shadowColor = COLORS.aqua
  context.shadowBlur = 12
  context.beginPath()
  context.moveTo(x, y - size)
  context.quadraticCurveTo(x + 1, y - 1, x + size, y)
  context.quadraticCurveTo(x + 1, y + 1, x, y + size)
  context.quadraticCurveTo(x - 1, y + 1, x - size, y)
  context.quadraticCurveTo(x - 1, y - 1, x, y - size)
  context.fill()
  context.restore()
}

function drawAurora(
  context: CanvasRenderingContext2D,
  time: number,
): void {
  context.save()
  context.globalAlpha = 0.16 + (Math.sin(time * 0.35) + 1) * 0.035
  context.lineCap = 'round'
  context.shadowColor = COLORS.aqua
  context.shadowBlur = 30

  context.strokeStyle = COLORS.aqua
  context.lineWidth = 19
  context.beginPath()
  context.moveTo(-50, 255)
  context.bezierCurveTo(170, 125, 245, 322, 425, 218)
  context.bezierCurveTo(560, 145, 665, 174, 780, 242)
  context.stroke()

  context.globalAlpha *= 0.62
  context.strokeStyle = '#65a3ff'
  context.lineWidth = 8
  context.beginPath()
  context.moveTo(115, 290)
  context.bezierCurveTo(306, 193, 374, 335, 548, 236)
  context.bezierCurveTo(684, 160, 786, 194, 955, 230)
  context.stroke()
  context.restore()
}

function drawMountainLayer(
  context: CanvasRenderingContext2D,
  scroll: number,
): void {
  context.save()
  context.translate(-scroll * 0.08, 0)
  context.fillStyle = 'rgba(50, 74, 164, 0.52)'
  context.beginPath()
  context.moveTo(-220, 405)
  context.lineTo(-220, 364)
  context.lineTo(-113, 329)
  context.lineTo(-44, 365)
  context.lineTo(52, 324)
  context.lineTo(170, 389)
  context.lineTo(285, 340)
  context.lineTo(405, 381)
  context.lineTo(536, 317)
  context.lineTo(635, 370)
  context.lineTo(756, 328)
  context.lineTo(890, 377)
  context.lineTo(1016, 327)
  context.lineTo(1140, 381)
  context.lineTo(1240, 405)
  context.closePath()
  context.fill()

  context.strokeStyle = 'rgba(199, 222, 255, 0.54)'
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(-220, 405)
  context.lineTo(-113, 329)
  context.lineTo(-44, 365)
  context.lineTo(52, 324)
  context.lineTo(170, 389)
  context.lineTo(285, 340)
  context.lineTo(405, 381)
  context.lineTo(536, 317)
  context.lineTo(635, 370)
  context.lineTo(756, 328)
  context.lineTo(890, 377)
  context.lineTo(1016, 327)
  context.lineTo(1140, 381)
  context.lineTo(1240, 405)
  context.stroke()
  context.restore()
}

function drawDistantCity(
  context: CanvasRenderingContext2D,
  cameraX: number,
): void {
  const baseline = 448
  for (let index = 0; index < DISTANT_TOWERS.length; index += 1) {
    const tower = DISTANT_TOWERS[index]
    if (!tower) {
      continue
    }

    const x = tower.x - cameraX * DISTANT_PARALLAX
    if (x + tower.width < -20 || x > GAME_WIDTH + 20) {
      continue
    }
    const top = baseline - tower.height
    const facade = context.createLinearGradient(x, top, x, baseline)
    facade.addColorStop(0, '#344fa7')
    facade.addColorStop(1, '#162760')
    context.fillStyle = facade
    context.fillRect(x, top, tower.width, tower.height)

    context.fillStyle = '#506cc0'
    context.fillRect(x + 8, top - 5, tower.width - 16, 5)
    context.fillStyle = 'rgba(224, 240, 255, 0.72)'
    context.fillRect(x + 8, top - 5, tower.width - 16, 2)
    if (index % 3 === 1) {
      context.fillStyle = '#506cc0'
      context.beginPath()
      context.moveTo(x + tower.width * 0.4, top)
      context.lineTo(x + tower.width * 0.5, top - 21)
      context.lineTo(x + tower.width * 0.6, top)
      context.closePath()
      context.fill()
    }

    context.fillStyle = 'rgba(255, 207, 123, 0.7)'
    for (let row = 0; row < tower.height / 25; row += 1) {
      for (let column = 0; column < Math.floor(tower.width / 19); column += 1) {
        if ((index + row + column) % 4 !== 0) {
          context.fillRect(x + 8 + column * 18, top + 12 + row * 21, 4, 7)
        }
      }
    }
  }
}

function drawFallingSnow(context: CanvasRenderingContext2D, x: number, roofY: number,
  width: number, impactAt: number | undefined, time: number, reducedMotion: boolean): void {
  if (impactAt === undefined) return
  const age = time - impactAt
  if (age < 0 || age > 1.25) return
  context.save()
  context.fillStyle = '#f3faff'
  context.globalAlpha = Math.min(1, (1.25 - age) * 1.25)
  for (let i = 0; i < 34; i += 1) {
    const spread = ((i * 37) % 101) / 100 - 0.5
    const speed = 65 + (i % 9) * 18
    const px = x + spread * width * (0.75 + age * 0.6)
    const py = roofY - 5 + (reducedMotion ? 0 : age * age * speed)
    context.beginPath()
    context.arc(px, py, i % 6 === 0 ? 4.3 : 2.4, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()
}

function drawDecorativeBuilding(
  context: CanvasRenderingContext2D,
  x: number,
  building: BuildingVariant,
  seed: number,
  time: number,
): void {
  const baseline = GROUND_Y
  const top = baseline - building.height
  const facade = context.createLinearGradient(x, top, x + building.width, baseline)
  facade.addColorStop(0, building.trim)
  facade.addColorStop(0.06, building.wall)
  facade.addColorStop(0.78, building.wall)
  facade.addColorStop(1, '#101a45')
  context.fillStyle = facade
  context.fillRect(x, top, building.width, building.height)

  context.fillStyle = 'rgba(5, 12, 42, 0.36)'
  context.fillRect(x + building.width - 9, top + 8, 9, building.height - 8)
  drawBuildingRoof(context, x, top, building)
  drawBuildingFestiveTrim(context, x, top, building, seed, time)
  drawBuildingWindows(context, x, top, building, seed, time)

  context.strokeStyle = 'rgba(198, 219, 255, 0.28)'
  context.lineWidth = 1
  for (let floor = 1; floor < building.floors; floor += 1) {
    const floorY = top + 24 + floor * ((building.height - 30) / building.floors)
    context.beginPath()
    context.moveTo(x + 3, floorY)
    context.lineTo(x + building.width - 10, floorY)
    context.stroke()
  }

  if (building.roofline === 'shop') {
    const awningY = top + 45
    context.fillStyle = '#d9e7ff'
    context.fillRect(x + 5, awningY, building.width - 15, 5)
    for (let stripe = 0; stripe < 6; stripe += 1) {
      context.fillStyle = stripe % 2 ? '#32cdb9' : '#e35b68'
      context.fillRect(x + 8 + stripe * 18, awningY + 5, 12, 9)
    }
  }

}

function drawBuildingRoof(
  context: CanvasRenderingContext2D,
  x: number,
  top: number,
  building: BuildingVariant,
): void {
  const width = building.width
  const center = x + width / 2
  const roof = building.roof
  context.fillStyle = roof
  context.strokeStyle = building.trim
  context.lineWidth = 2

  switch (building.roofline) {
    case 'gable':
    case 'bay':
      context.beginPath()
      context.moveTo(x - 8, top + 19)
      context.lineTo(center, top - 29)
      context.lineTo(x + width + 8, top + 19)
      context.lineTo(x + width + 2, top + 28)
      context.lineTo(center, top - 15)
      context.lineTo(x - 2, top + 28)
      context.closePath()
      context.fill()
      context.stroke()
      break
    case 'mansard':
      context.beginPath()
      context.moveTo(x - 6, top + 22)
      context.lineTo(x + 12, top - 4)
      context.lineTo(x + 28, top - 29)
      context.lineTo(x + width - 28, top - 29)
      context.lineTo(x + width - 12, top - 4)
      context.lineTo(x + width + 6, top + 22)
      context.lineTo(x + width, top + 30)
      context.lineTo(x + width - 20, top + 5)
      context.lineTo(x + 20, top + 5)
      context.lineTo(x, top + 30)
      context.closePath()
      context.fill()
      context.stroke()
      break
    case 'flat':
    case 'shop':
      context.fillRect(x - 4, top + 7, width + 8, 14)
      context.fillRect(x + 8, top - 1, 10, 10)
      context.fillRect(x + width - 23, top - 1, 10, 10)
      context.strokeRect(x - 4, top + 7, width + 8, 14)
      break
    case 'dutch':
      context.beginPath()
      context.moveTo(x - 5, top + 22)
      context.lineTo(x + 6, top + 8)
      context.lineTo(x + 19, top + 8)
      context.lineTo(x + 19, top - 7)
      context.lineTo(x + 36, top - 7)
      context.lineTo(x + 48, top - 27)
      context.lineTo(center, top - 40)
      context.lineTo(x + width - 48, top - 27)
      context.lineTo(x + width - 36, top - 7)
      context.lineTo(x + width - 19, top - 7)
      context.lineTo(x + width - 19, top + 8)
      context.lineTo(x + width - 6, top + 8)
      context.lineTo(x + width + 5, top + 22)
      context.closePath()
      context.fill()
      context.stroke()
      break
    case 'sawtooth':
      context.beginPath()
      context.moveTo(x - 4, top + 18)
      for (let tooth = 0; tooth < 4; tooth += 1) {
        const left = x + tooth * (width / 4)
        context.lineTo(left + 8, top - 16)
        context.lineTo(left + width / 4, top + 18)
      }
      context.lineTo(x + width + 4, top + 26)
      context.lineTo(x - 4, top + 26)
      context.closePath()
      context.fill()
      context.stroke()
      break
    case 'tower':
      context.fillRect(x - 4, top + 12, width + 8, 15)
      context.fillRect(center - 27, top - 23, 54, 38)
      context.beginPath()
      context.moveTo(center - 30, top - 22)
      context.lineTo(center, top - 54)
      context.lineTo(center + 30, top - 22)
      context.closePath()
      context.fill()
      for (let merlon = 0; merlon < 5; merlon += 1) {
        context.fillRect(x + merlon * (width / 5), top + 5, 13, 12)
      }
      context.stroke()
      break
    case 'dome':
      context.fillRect(x - 4, top + 13, width + 8, 15)
      context.beginPath()
      context.moveTo(center - width * 0.3, top + 14)
      context.ellipse(center, top + 14, width * 0.3, 43, 0, Math.PI, 0)
      context.closePath()
      context.fill()
      context.stroke()
      break
    case 'cottage':
      context.beginPath()
      context.moveTo(x - 6, top + 23)
      context.lineTo(center, top - 43)
      context.lineTo(x + width + 6, top + 23)
      context.lineTo(x + width, top + 31)
      context.lineTo(center, top - 28)
      context.lineTo(x, top + 31)
      context.closePath()
      context.fill()
      context.stroke()
      break
    case 'art-deco':
      context.fillRect(x + 8, top + 5, width - 16, 14)
      context.fillRect(x + 19, top - 10, width - 38, 17)
      context.fillRect(center - 24, top - 29, 48, 21)
      context.fillRect(center - 3, top - 45, 6, 17)
      break
    case 'stepped':
      context.fillRect(x - 4, top + 12, width + 8, 14)
      context.fillRect(x + 12, top - 2, width - 24, 18)
      context.fillRect(center - 29, top - 20, 58, 21)
      break
  }

  drawRoofSnowcap(context, x, top, building)
}

function drawRoofSnowcap(
  context: CanvasRenderingContext2D,
  x: number,
  top: number,
  building: BuildingVariant,
): void {
  const width = building.width
  const center = x + width / 2
  context.save()
  context.strokeStyle = '#f6fbff'
  context.lineWidth = 7
  context.shadowColor = '#ffffff'
  context.shadowBlur = 5
  context.lineCap = 'round'
  context.beginPath()

  switch (building.roofline) {
    case 'gable':
    case 'bay':
      context.moveTo(x - 3, top + 17)
      context.lineTo(center, top - 27)
      context.lineTo(x + width + 3, top + 17)
      break
    case 'mansard':
      context.moveTo(x + 12, top - 4)
      context.lineTo(x + 28, top - 28)
      context.lineTo(x + width - 28, top - 28)
      context.lineTo(x + width - 12, top - 4)
      break
    case 'dutch':
      context.moveTo(x + 6, top + 6)
      context.lineTo(x + 19, top + 6)
      context.lineTo(x + 19, top - 8)
      context.lineTo(x + 36, top - 8)
      context.lineTo(center, top - 38)
      context.lineTo(x + width - 36, top - 8)
      context.lineTo(x + width - 19, top - 8)
      context.lineTo(x + width - 19, top + 6)
      break
    case 'sawtooth':
      context.moveTo(x + 4, top + 15)
      for (let tooth = 0; tooth < 4; tooth += 1) {
        const left = x + tooth * (width / 4)
        context.lineTo(left + 8, top - 14)
        context.lineTo(left + width / 4, top + 15)
      }
      break
    case 'cottage':
      context.moveTo(x - 2, top + 21)
      context.lineTo(center, top - 41)
      context.lineTo(x + width + 2, top + 21)
      break
    case 'dome':
      context.ellipse(center, top + 14, width * 0.3, 43, 0, Math.PI, Math.PI * 2)
      break
    case 'art-deco':
      context.moveTo(x + 8, top + 4)
      context.lineTo(x + width - 8, top + 4)
      context.moveTo(x + 19, top - 11)
      context.lineTo(x + width - 19, top - 11)
      context.moveTo(center - 23, top - 30)
      context.lineTo(center + 23, top - 30)
      break
    case 'flat':
    case 'shop':
      context.moveTo(x - 3, top + 6)
      context.lineTo(x + width + 3, top + 6)
      break
    case 'tower':
      context.moveTo(x - 2, top + 10)
      context.lineTo(x + width + 2, top + 10)
      context.moveTo(center - 28, top - 23)
      context.lineTo(center, top - 52)
      context.lineTo(center + 28, top - 23)
      break
    case 'stepped':
      context.moveTo(x - 3, top + 10)
      context.lineTo(x + width + 3, top + 10)
      context.moveTo(x + 12, top - 4)
      context.lineTo(x + width - 12, top - 4)
      context.moveTo(center - 27, top - 22)
      context.lineTo(center + 27, top - 22)
      break
  }

  context.stroke()
  context.shadowBlur = 0
  context.lineWidth = 2
  context.strokeStyle = '#ffffff'
  context.globalAlpha = 0.85
  context.stroke()
  context.restore()
}

function drawBuildingWindows(
  context: CanvasRenderingContext2D,
  x: number,
  top: number,
  building: BuildingVariant,
  seed: number,
  time: number,
): void {
  const margin = 14
  const spacePerColumn = (building.width - margin * 2) / building.columns
  const windowWidth = Math.min(16, spacePerColumn * 0.54)
  const windowHeight = building.floors > 3 ? 15 : 13
  const usableHeight = building.height - 44

  for (let floor = 0; floor < building.floors; floor += 1) {
    const y = top + 32 + floor * (usableHeight / building.floors)
    for (let column = 0; column < building.columns; column += 1) {
      const windowX =
        x +
        margin +
        column * spacePerColumn +
        (spacePerColumn - windowWidth) / 2
      const lit = (seed + floor * 3 + column * 5) % 7 !== 0
      const glass =
        building.light === 'cool'
          ? '#a8e8ed'
          : building.light === 'warm'
            ? '#ffe4ae'
            : (floor + column + seed) % 3 === 0
              ? '#ffe6ad'
              : '#ffbd68'

      context.fillStyle = '#101c48'
      context.fillRect(windowX - 2, y - 2, windowWidth + 4, windowHeight + 4)
      if (lit) {
        context.save()
        context.shadowColor = glass
        context.shadowBlur = (seed + floor + column) % 5 === 0 ? 8 : 0
        context.globalAlpha =
          0.82 + (Math.sin(time * 1.8 + seed + floor + column) + 1) * 0.09
        context.fillStyle = glass
        context.fillRect(windowX, y, windowWidth, windowHeight)
        context.globalAlpha = 1
        context.shadowBlur = 0
        context.fillStyle = 'rgba(20, 32, 75, 0.58)'
        context.fillRect(
          windowX + windowWidth / 2 - 1,
          y,
          2,
          windowHeight,
        )
        context.restore()
      } else {
        context.fillStyle = '#24356b'
        context.fillRect(windowX, y, windowWidth, windowHeight)
      }

      if (building.roofline === 'bay') {
        context.fillStyle = '#51618d'
        context.fillRect(windowX - 3, y + windowHeight, windowWidth + 6, 3)
      }
    }
  }
}

function drawRouteMarkers(
  context: CanvasRenderingContext2D,
  cameraX: number,
  time: number,
): void {
  const startX = START_MARKER_WORLD_X - cameraX
  if (startX > -100 && startX < GAME_WIDTH + 30) {
    context.save()
    context.shadowColor = COLORS.aqua
    context.shadowBlur = 12
    context.fillStyle = '#07154e'
    context.beginPath()
    context.roundRect(startX - 47, 372, 96, 38, 8)
    context.fill()
    context.restore()
    context.strokeStyle = COLORS.aqua
    context.lineWidth = 2
    context.strokeRect(startX - 47, 372, 96, 38)
    context.fillStyle = COLORS.aqua
    context.font = '700 10px Lexend, sans-serif'
    context.textAlign = 'center'
    context.fillText('LONDON START', startX + 1, 395)
  }

  const finishX = FINISH_GATE_WORLD_X - cameraX
  if (finishX > -240 && finishX < GAME_WIDTH + 240) {
    const shimmer = 0.78 + (Math.sin(time * 4) + 1) * 0.1
    context.save()
    context.globalAlpha = shimmer
    context.strokeStyle = COLORS.aqua
    context.shadowColor = COLORS.aqua
    context.shadowBlur = 18
    context.lineWidth = 8
    context.beginPath()
    context.moveTo(finishX - 100, 463)
    context.lineTo(finishX - 100, 383)
    context.quadraticCurveTo(finishX, 300, finishX + 100, 383)
    context.lineTo(finishX + 100, 463)
    context.stroke()
    context.restore()

    context.fillStyle = '#07154e'
    context.beginPath()
    context.roundRect(finishX - 91, 355, 182, 33, 10)
    context.fill()
    context.strokeStyle = COLORS.aqua
    context.lineWidth = 2
    context.stroke()
    context.fillStyle = COLORS.snow
    context.font = '700 11px Lexend, sans-serif'
    context.textAlign = 'center'
    context.fillText('END OF LONDON ROUTE', finishX, 376)
  }

  const signX = DESTINATION_SIGN_WORLD_X - cameraX
  if (signX > -220 && signX < GAME_WIDTH + 220) {
    context.save()
    context.fillStyle = '#27377d'
    context.fillRect(signX - 4, 420, 8, 90)
    context.fillStyle = '#07154e'
    context.strokeStyle = COLORS.aqua
    context.lineWidth = 2
    context.beginPath()
    context.roundRect(signX - 110, 375, 220, 52, 8)
    context.fill()
    context.stroke()
    context.fillStyle = COLORS.snow
    context.font = '700 11px Lexend, sans-serif'
    context.textAlign = 'center'
    context.fillText('MOTABILITY OPERATIONS', signX - 16, 405)
    context.fillStyle = COLORS.aqua
    context.beginPath()
    context.moveTo(signX + 68, 394)
    context.lineTo(signX + 92, 401)
    context.lineTo(signX + 68, 409)
    context.lineTo(signX + 68, 405)
    context.lineTo(signX + 53, 405)
    context.lineTo(signX + 53, 397)
    context.lineTo(signX + 68, 397)
    context.closePath()
    context.fill()
    context.restore()
  }
}

function drawBigBen(context: CanvasRenderingContext2D, cameraX: number): void {
  const x = BIG_BEN_WORLD_X - cameraX * 0.14
  const baseY = 451

  context.save()
  context.translate(x, 0)
  context.fillStyle = '#101b55'
  context.fillRect(-39, 397, 188, 58)
  context.fillStyle = '#233985'
  for (let window = 0; window < 6; window += 1) {
    context.fillStyle = window % 2 ? '#f3b95d' : '#ffd982'
    context.fillRect(-25 + window * 28, 416, 12, 24)
  }

  const towerGradient = context.createLinearGradient(-24, 0, 25, 0)
  towerGradient.addColorStop(0, '#27377d')
  towerGradient.addColorStop(0.5, '#4658a0')
  towerGradient.addColorStop(1, '#15235d')
  context.fillStyle = towerGradient
  context.fillRect(-24, 310, 48, 145)
  context.fillRect(-31, 327, 62, 11)
  context.fillRect(-29, 363, 58, 9)

  context.fillStyle = '#34468d'
  context.beginPath()
  context.moveTo(-32, 310)
  context.lineTo(-25, 295)
  context.lineTo(-20, 301)
  context.lineTo(-14, 281)
  context.lineTo(-7, 296)
  context.lineTo(0, 270)
  context.lineTo(8, 297)
  context.lineTo(15, 283)
  context.lineTo(21, 302)
  context.lineTo(27, 295)
  context.lineTo(33, 310)
  context.closePath()
  context.fill()
  context.fillStyle = '#d7e5ff'
  context.fillRect(-27, 307, 54, 5)

  context.fillStyle = '#17235d'
  context.beginPath()
  context.arc(0, 337, 21, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#ffe5a7'
  context.beginPath()
  context.arc(0, 337, 16, 0, Math.PI * 2)
  context.fill()
  context.strokeStyle = '#725536'
  context.lineWidth = 1.5
  context.beginPath()
  context.arc(0, 337, 13, 0, Math.PI * 2)
  context.moveTo(0, 337)
  context.lineTo(0, 327)
  context.moveTo(0, 337)
  context.lineTo(8, 341)
  context.stroke()

  context.fillStyle = '#ffd36e'
  context.fillRect(-15, 381, 7, 16)
  context.fillRect(8, 381, 7, 16)
  context.restore()

  context.strokeStyle = 'rgba(166, 200, 255, 0.28)'
  context.lineWidth = 2
  context.beginPath()
  context.moveTo(x - 92, baseY - 1)
  context.lineTo(x + 154, baseY - 1)
  context.stroke()
}

function drawTowerBridge(context: CanvasRenderingContext2D, cameraX: number): void {
  const x = TOWER_BRIDGE_WORLD_X - cameraX * 0.27
  const deckY = 425
  const towerWidth = 31

  context.save()
  context.strokeStyle = '#5980cf'
  context.lineWidth = 4
  context.beginPath()
  context.moveTo(x - 30, deckY)
  context.lineTo(x + 250, deckY)
  context.moveTo(x + 18, 362)
  context.quadraticCurveTo(x + 110, 403, x + 233, 362)
  context.stroke()

  for (const towerX of [x, x + 219]) {
    context.fillStyle = '#182a68'
    context.fillRect(towerX, 365, towerWidth, 73)
    context.fillStyle = '#304a9c'
    context.fillRect(towerX + 5, 370, towerWidth - 10, 65)
    context.fillStyle = '#17245b'
    context.beginPath()
    context.moveTo(towerX - 4, 366)
    context.lineTo(towerX + 4, 352)
    context.lineTo(towerX + 11, 361)
    context.lineTo(towerX + 16, 348)
    context.lineTo(towerX + 22, 361)
    context.lineTo(towerX + 29, 352)
    context.lineTo(towerX + 36, 366)
    context.closePath()
    context.fill()
    context.fillStyle = '#ffd27a'
    context.fillRect(towerX + 10, 378, 10, 17)
    context.fillRect(towerX + 11, 405, 8, 22)
  }

  context.strokeStyle = 'rgba(255, 204, 108, 0.78)'
  context.lineWidth = 1.5
  context.beginPath()
  for (let support = 0; support < 9; support += 1) {
    const supportX = x + 26 + support * 26
    context.moveTo(supportX, 375 + Math.sin((support / 8) * Math.PI) * 27)
    context.lineTo(supportX, deckY)
  }
  context.moveTo(x - 12, deckY + 5)
  context.lineTo(x + 261, deckY + 5)
  context.stroke()
  context.restore()
}

function drawLondonEye(context: CanvasRenderingContext2D, cameraX: number, time: number, reducedMotion: boolean): void {
  const x = LONDON_EYE_WORLD_X - cameraX * 0.2
  const y = 357
  const radius = 53

  context.save()
  context.strokeStyle = 'rgba(205, 127, 255, 0.94)'
  context.shadowColor = '#d173ff'
  context.shadowBlur = 17
  context.lineWidth = 3
  context.beginPath()
  context.arc(x, y, radius, 0, Math.PI * 2)
  context.stroke()
  context.shadowBlur = 0
  context.strokeStyle = 'rgba(244, 191, 255, 0.78)'
  context.lineWidth = 1.5
  for (let spoke = 0; spoke < 20; spoke += 1) {
    const angle = (spoke / 20) * Math.PI * 2 + (reducedMotion ? 0 : time * 0.17)
    context.beginPath()
    context.moveTo(x, y)
    context.lineTo(
      x + Math.cos(angle) * radius,
      y + Math.sin(angle) * radius,
    )
    context.stroke()
    context.fillStyle = '#ffc7ff'
    context.beginPath()
    context.arc(
      x + Math.cos(angle) * radius,
      y + Math.sin(angle) * radius,
      2,
      0,
      Math.PI * 2,
    )
    context.fill()
  }
  context.restore()

  context.strokeStyle = '#829ce8'
  context.lineWidth = 6
  context.beginPath()
  context.moveTo(x, y + radius)
  context.lineTo(x - 37, 452)
  context.moveTo(x, y + radius)
  context.lineTo(x + 37, 452)
  context.stroke()
}

function drawSnowbank(context: CanvasRenderingContext2D, scroll: number): void {
  const snow = context.createLinearGradient(0, 510, 0, GAME_HEIGHT)
  snow.addColorStop(0, '#f7fbff')
  snow.addColorStop(0.18, '#dce9ff')
  snow.addColorStop(1, '#aec8f1')
  context.fillStyle = snow
  context.beginPath()
  context.moveTo(0, 510)
  context.quadraticCurveTo(130, 505, 254, 511)
  context.quadraticCurveTo(390, 518, 518, 507)
  context.quadraticCurveTo(700, 500, 844, 511)
  context.quadraticCurveTo(930, 520, 1000, 508)
  context.lineTo(1000, GAME_HEIGHT)
  context.lineTo(0, GAME_HEIGHT)
  context.closePath()
  context.fill()

  context.strokeStyle = 'rgba(255, 255, 255, 0.92)'
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(0, 510)
  context.quadraticCurveTo(130, 505, 254, 511)
  context.quadraticCurveTo(390, 518, 518, 507)
  context.quadraticCurveTo(700, 500, 844, 511)
  context.quadraticCurveTo(930, 520, 1000, 508)
  context.stroke()

  context.fillStyle = 'rgba(255, 255, 255, 0.72)'
  for (let index = 0; index < 35; index += 1) {
    const x = wrap(index * 151 - scroll * 0.68, GAME_WIDTH)
    const y = 520 + ((index * 17) % 34)
    context.beginPath()
    context.arc(x, y, 1 + (index % 3), 0, Math.PI * 2)
    context.fill()
  }
}

function drawSnowfall(
  context: CanvasRenderingContext2D,
  time: number,
): void {
  context.save()
  for (let index = 0; index < 35; index += 1) {
    const speed = 16 + (index % 5) * 8
    const y = ((time * speed + index * 71) % (GAME_HEIGHT + 35)) - 18
    const x = wrap(index * 137 + Math.sin(time * 0.6 + index) * 23, GAME_WIDTH)
    context.globalAlpha = 0.24 + (index % 4) * 0.13
    context.fillStyle = '#fff'
    context.beginPath()
    context.arc(x, y, index % 7 === 0 ? 2.2 : 1.1, 0, Math.PI * 2)
    context.fill()
  }
  context.globalAlpha = 1
  context.restore()
}

function drawTarget(
  context: CanvasRenderingContext2D,
  x: number,
  time: number,
): void {
  const buildingY = 351
  const centerX = x + TARGET_WIDTH / 2
  const pulse = 0.76 + Math.sin(time * 4.5) * 0.18

  const areaGlow = context.createRadialGradient(
    centerX,
    ROOF_Y,
    6,
    centerX,
    ROOF_Y,
    106,
  )
  areaGlow.addColorStop(0, `rgba(135, 237, 210, ${0.22 * pulse})`)
  areaGlow.addColorStop(1, 'rgba(135, 237, 210, 0)')
  context.fillStyle = areaGlow
  context.fillRect(x - 35, buildingY - 18, TARGET_WIDTH + 70, 145)

  const wall = context.createLinearGradient(x, buildingY, x + TARGET_WIDTH, ROOF_Y)
  wall.addColorStop(0, '#132b78')
  wall.addColorStop(0.48, '#203e9b')
  wall.addColorStop(1, '#101e62')
  context.fillStyle = wall
  context.fillRect(x, buildingY, TARGET_WIDTH, 145)

  context.fillStyle = '#829ee8'
  context.fillRect(x + 11, buildingY + 8, TARGET_WIDTH - 22, 5)
  context.fillStyle = '#0b1647'
  context.fillRect(x + 13, buildingY + 20, TARGET_WIDTH - 26, 119)

  for (let row = 0; row < 4; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      const windowX = x + 25 + column * 29
      const windowY = buildingY + 58 + row * 20
      const windowGlow = context.createRadialGradient(
        windowX + 7,
        windowY + 6,
        1,
        windowX + 7,
        windowY + 6,
        19,
      )
      windowGlow.addColorStop(0, 'rgba(255, 197, 108, 0.3)')
      windowGlow.addColorStop(1, 'rgba(255, 197, 108, 0)')
      context.fillStyle = windowGlow
      context.fillRect(windowX - 9, windowY - 8, 32, 29)
      context.fillStyle = row % 2 ? '#f1b85e' : '#ffda8b'
      context.fillRect(windowX, windowY, 13, 12)
      context.fillStyle = '#694d62'
      context.fillRect(windowX + 5, windowY, 2, 12)
    }
  }

  drawTargetClockTower(context, centerX, buildingY)

  context.save()
  context.shadowColor = COLORS.aqua
  context.shadowBlur = 18
  context.fillStyle = '#8ff4de'
  context.globalAlpha = pulse
  context.beginPath()
  context.roundRect(centerX - 58, buildingY + 23, 116, 28, 10)
  context.fill()
  context.restore()
  context.fillStyle = COLORS.deepBlue
  context.font = '700 13px Lexend, sans-serif'
  context.textAlign = 'center'
  context.fillText('MO DELIVERY', centerX, buildingY + 42)

  context.save()
  const beam = context.createLinearGradient(0, buildingY + 54, 0, ROOF_Y)
  beam.addColorStop(0, 'rgba(135, 237, 210, 0.02)')
  beam.addColorStop(0.75, `rgba(135, 237, 210, ${0.16 * pulse})`)
  beam.addColorStop(1, `rgba(135, 237, 210, ${0.48 * pulse})`)
  context.fillStyle = beam
  context.beginPath()
  context.moveTo(centerX - 20, buildingY + 52)
  context.lineTo(centerX + 20, buildingY + 52)
  context.lineTo(centerX + 41, ROOF_Y - 2)
  context.lineTo(centerX - 41, ROOF_Y - 2)
  context.closePath()
  context.fill()
  context.restore()

  const padX = centerX - 40
  context.save()
  context.shadowColor = COLORS.aqua
  context.shadowBlur = 22
  context.fillStyle = '#8ffff0'
  context.beginPath()
  context.roundRect(padX, ROOF_Y - 7, 80, 12, 5)
  context.fill()
  context.restore()
  context.fillStyle = '#fff'
  context.globalAlpha = 0.88
  context.beginPath()
  context.ellipse(centerX, ROOF_Y - 10, 18 + (1 - pulse) * 13, 5, 0, 0, Math.PI * 2)
  context.fill()
  context.globalAlpha = 1

  context.save()
  context.setLineDash([5, 6])
  context.strokeStyle = `rgba(135, 237, 210, ${0.45 + pulse * 0.2})`
  context.lineWidth = 2
  context.beginPath()
  context.ellipse(centerX, ROOF_Y - 2, 58, 14 + (1 - pulse) * 8, 0, 0, Math.PI * 2)
  context.stroke()
  context.restore()
}

function drawTargetClockTower(
  context: CanvasRenderingContext2D,
  centerX: number,
  buildingY: number,
): void {
  context.fillStyle = '#192c76'
  context.fillRect(centerX - 19, buildingY - 39, 38, 44)
  context.fillStyle = '#314a9d'
  context.fillRect(centerX - 24, buildingY - 45, 48, 9)
  context.beginPath()
  context.moveTo(centerX - 22, buildingY - 44)
  context.lineTo(centerX, buildingY - 68)
  context.lineTo(centerX + 22, buildingY - 44)
  context.closePath()
  context.fill()

  context.fillStyle = COLORS.gold
  context.beginPath()
  context.arc(centerX, buildingY - 20, 11, 0, Math.PI * 2)
  context.fill()
  context.strokeStyle = '#775538'
  context.lineWidth = 1.5
  context.beginPath()
  context.arc(centerX, buildingY - 20, 8, 0, Math.PI * 2)
  context.moveTo(centerX, buildingY - 27)
  context.lineTo(centerX, buildingY - 20)
  context.lineTo(centerX + 5, buildingY - 18)
  context.stroke()
}

function drawEffect(
  context: CanvasRenderingContext2D,
  effect: GameEffect,
  cameraX: number,
  reducedMotion: boolean,
): void {
  const progress = Math.min(effect.age / effect.duration, 1)
  const alpha = 1 - progress
  const radius = 12 + progress * 35
  const isDelivery = effect.type === 'delivery'
  const isHit = effect.type === 'hit'
  const effectColor = isDelivery ? COLORS.aqua : isHit ? '#ff667b' : COLORS.peach
  const x = effect.worldX - cameraX

  context.save()
  context.globalAlpha = alpha
  if (isDelivery || effect.type === 'cloud') {
    context.strokeStyle = effectColor
    context.shadowColor = effectColor
    context.shadowBlur = 18
    context.lineWidth = isDelivery ? 3 : 2
    context.beginPath()
    context.arc(x, effect.y, radius, 0, Math.PI * 2)
    context.stroke()
  }

  if (isHit) {
    for (let index = 0; index < 10; index += 1) {
      const angle = (index / 10) * Math.PI * 2
      const distance = reducedMotion ? 15 : 5 + progress * 36
      const particleX = x + Math.cos(angle) * distance
      const particleY = effect.y + Math.sin(angle) * distance * 0.72
      if (index % 2 === 0) {
        drawFourPointStar(context, particleX, particleY, 4 * alpha)
      } else {
        context.save()
        context.translate(particleX, particleY)
        context.rotate(angle)
        context.strokeStyle = '#d7f8ff'
        context.lineWidth = 1.5
        context.beginPath()
        context.moveTo(-3, 0)
        context.lineTo(3, 0)
        context.moveTo(0, -3)
        context.lineTo(0, 3)
        context.stroke()
        context.restore()
      }
    }
  } else if (isDelivery) {
    for (let index = 0; index < 9; index += 1) {
      const angle = (index / 9) * Math.PI * 2
      const distance = radius + 8
      const starX = x + Math.cos(angle) * distance
      const starY = effect.y + Math.sin(angle) * distance
      drawFourPointStar(context, starX, starY, 4 * alpha)
    }
  } else {
    context.fillStyle = COLORS.peach
    for (let index = 0; index < 4; index += 1) {
      const puffX = x + Math.cos(index * 1.6) * radius * 0.65
      const puffY = effect.y + Math.sin(index * 1.6) * radius * 0.4
      context.beginPath()
      context.arc(puffX, puffY, 3 * alpha, 0, Math.PI * 2)
      context.fill()
    }
  }
  context.restore()
}

function drawSantaIllustratedOrFallback(context: CanvasRenderingContext2D,
  state: GameState, reducedMotion: boolean): void {
  const crash = state.player.crashSeconds > 0 || state.finalCrashSeconds > 0
  const justDropped = state.feedback === 'Gift away!' && state.feedbackSeconds > 0
  const asset = illustratedAsset(crash ? 'santa-crash' :
    justDropped ? 'santa-delivering' :
    state.player.velocityY < -25 ? 'santa-ascending' : 'santa-flying')
  if (!asset) {
    drawSanta(context, state.player.x, state.player.y, state.elapsedSeconds,
      state.player.invulnerableSeconds, state.player.crashSeconds,
      state.finalCrashSeconds, reducedMotion)
    return
  }
  context.save()
  context.translate(state.player.x,
    state.player.y + (reducedMotion ? 0 : Math.sin(state.elapsedSeconds * 4.2) * 2))
  if (!reducedMotion) {
    const recoil = Math.min(1, state.player.crashSeconds / PLAYER_CRASH_DURATION)
    context.rotate(crash ? -0.24 * recoil :
      Math.max(-0.08, Math.min(0.08, state.player.velocityY / 1350)))
  }
  if (state.player.invulnerableSeconds > 0) {
    context.strokeStyle = '#87edd2'
    context.lineWidth = 2.2
    context.shadowColor = '#87edd2'
    context.shadowBlur = 13
    context.beginPath()
    context.ellipse(0, 13, 73, 45, 0, 0, Math.PI * 2)
    context.stroke()
  }
  context.drawImage(asset, -76, -58, 152, 101)
  context.restore()
}

function drawIllustratedTreeSnow(context: CanvasRenderingContext2D,
  x: number, baseline: number, scale: number,
  impact: { remaining: number; direction: number }, reducedMotion: boolean): void {
  const elapsed = 1 - impact.remaining
  context.save()
  context.fillStyle = '#f5faff'
  context.globalAlpha = Math.min(1, impact.remaining * 1.5)
  for (let i = 0; i < 26; i += 1) {
    const spread = (i % 11) - 5
    const px = x + spread * (3 + elapsed * 8) +
      (reducedMotion ? 0 : impact.direction * elapsed * 17)
    const py = baseline - scale * (116 - (i % 7) * 13) +
      (reducedMotion ? 0 : elapsed * elapsed * (90 + i * 12))
    context.beginPath()
    context.arc(px, py, i % 4 === 0 ? 4 : 2, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()
}

function drawSanta(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  time: number,
  invulnerableSeconds: number,
  crashSeconds: number,
  finalCrashSeconds: number,
  reducedMotion: boolean,
): void {
  const bob = Math.sin(time * 4.2) * 3.2
  const wave = Math.sin(time * 7.2) * 5
  const isFinalCrash = finalCrashSeconds > 0
  const crashRemaining = isFinalCrash ? finalCrashSeconds : crashSeconds
  const crashDuration = isFinalCrash
    ? FINAL_CRASH_SECONDS
    : PLAYER_CRASH_DURATION
  const crashProgress =
    crashRemaining > 0
      ? Math.min(Math.max(1 - crashRemaining / crashDuration, 0), 1)
      : 1
  const recoilProgress = Math.min(crashProgress / 0.18, 1)
  const knockbackReturn = Math.min(
    Math.max(0, crashProgress - 0.18) / 0.82,
    1,
  )
  const knockback = reducedMotion
    ? 0
    : -16 * (crashProgress < 0.18 ? recoilProgress : 1 - knockbackReturn)
  const crashTilt = reducedMotion
    ? 0
    : (isFinalCrash ? -0.36 : -0.24) * (1 - crashProgress) +
      Math.sin(crashProgress * 19) * 0.12 * (1 - crashProgress)
  const crashWobble = reducedMotion
    ? 0
    : Math.sin(crashProgress * 22) * 3 * (1 - crashProgress)

  context.save()
  context.translate(x + knockback, y + bob + crashWobble)
  if (crashRemaining > 0 && !reducedMotion) context.translate(-5 * (1 - crashProgress), Math.sin(crashProgress * 35) * 3)
  context.rotate(Math.sin(time * 1.1) * 0.018 + crashTilt)
  context.scale(PLAYER_RENDER_SCALE, PLAYER_RENDER_SCALE)
  if (invulnerableSeconds > 0) {
    context.save()
    context.strokeStyle = 'rgba(135, 237, 210, 0.9)'
    context.shadowColor = '#87edd2'
    context.shadowBlur = 15
    context.lineWidth = 2.5
    context.beginPath()
    context.ellipse(0, 17, 85, 43, 0, 0, Math.PI * 2)
    context.stroke()
    context.restore()
  }

  drawSack(context, time)

  context.save()
  context.shadowColor = '#ffbf56'
  context.shadowBlur = 11
  context.strokeStyle = '#ffd76d'
  context.lineWidth = 6
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(-75, 38)
  context.quadraticCurveTo(-89, 57, -65, 57)
  context.lineTo(47, 57)
  context.quadraticCurveTo(76, 57, 61, 38)
  context.stroke()
  context.restore()

  context.fillStyle = '#a91638'
  context.shadowColor = 'rgba(255, 78, 105, 0.38)'
  context.shadowBlur = 12
  context.beginPath()
  context.moveTo(-66, 14)
  context.quadraticCurveTo(-47, 5, -12, 10)
  context.quadraticCurveTo(21, 6, 48, 18)
  context.lineTo(62, 39)
  context.quadraticCurveTo(44, 49, 17, 47)
  context.lineTo(-48, 43)
  context.quadraticCurveTo(-67, 39, -66, 14)
  context.closePath()
  context.fill()
  context.shadowBlur = 0
  context.fillStyle = '#d32748'
  context.beginPath()
  context.moveTo(-62, 17)
  context.quadraticCurveTo(-18, 8, 41, 20)
  context.lineTo(53, 35)
  context.quadraticCurveTo(2, 44, -55, 37)
  context.closePath()
  context.fill()
  context.strokeStyle = '#ff8791'
  context.lineWidth = 1.5
  context.stroke()

  context.strokeStyle = '#ffd76d'
  context.lineWidth = 2
  context.beginPath()
  context.moveTo(-53, 29)
  context.quadraticCurveTo(-7, 37, 43, 29)
  context.stroke()
  context.strokeStyle = 'rgba(255, 220, 207, 0.7)'
  context.lineWidth = 1.5
  context.beginPath()
  context.moveTo(-48, 16)
  context.quadraticCurveTo(-9, 12, 31, 20)
  context.stroke()
  drawFourPointStar(context, -29, 23, 4)
  drawFourPointStar(context, 34, 24, 3)

  context.fillStyle = '#0d2365'
  context.fillRect(-57, -1, 25, 25)
  context.fillStyle = '#50dfc9'
  context.fillRect(-55, 0, 21, 22)
  context.fillStyle = COLORS.peach
  context.fillRect(-47, 0, 5, 22)
  context.fillRect(-55, 8, 21, 5)
  context.fillStyle = COLORS.gold
  context.fillRect(-51, -5, 13, 6)
  context.beginPath()
  context.ellipse(-46, -7, 6, 4, -0.5, 0, Math.PI * 2)
  context.ellipse(-39, -7, 6, 4, 0.5, 0, Math.PI * 2)
  context.fill()
  context.save()
  context.shadowColor = COLORS.aqua
  context.shadowBlur = 12
  context.fillStyle = COLORS.aqua
  context.beginPath()
  context.arc(-45, 9, 3, 0, Math.PI * 2)
  context.fill()
  context.restore()

  drawSantaBody(context)
  drawSantaFace(context, crashRemaining > 0)
  drawSantaWave(context, crashRemaining > 0 ? 15 : wave)
  drawHarness(context)
  if (crashRemaining > 0) {
    context.save()
    context.strokeStyle = '#fef3cc'
    context.lineWidth = 3
    context.globalAlpha = (1 - crashProgress) * 0.9
    for (let i = 0; i < 5; i += 1) {
      const angle = (i - 2) * 0.5
      context.beginPath()
      context.moveTo(67, 24)
      context.lineTo(67 + Math.cos(angle) * (18 + crashProgress * 20), 24 + Math.sin(angle) * (18 + crashProgress * 20))
      context.stroke()
    }
    context.restore()
  }

  context.restore()
}

function drawSack(context: CanvasRenderingContext2D, time: number): void {
  context.save()
  context.shadowColor = '#ff7082'
  context.shadowBlur = 12
  const sack = context.createLinearGradient(-68, -54, -3, 5)
  sack.addColorStop(0, '#fa5364')
  sack.addColorStop(0.48, '#c91e44')
  sack.addColorStop(1, '#7f1742')
  context.fillStyle = sack
  context.beginPath()
  context.moveTo(-61, -22)
  context.quadraticCurveTo(-80, -45, -64, -61)
  context.quadraticCurveTo(-43, -78, -13, -61)
  context.quadraticCurveTo(8, -49, -2, -24)
  context.quadraticCurveTo(-14, -7, -44, -11)
  context.closePath()
  context.fill()
  context.restore()

  context.strokeStyle = '#ffd76d'
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(-65, -26)
  context.quadraticCurveTo(-38, -15, -9, -27)
  context.stroke()
  context.fillStyle = COLORS.gold
  context.beginPath()
  context.arc(-37, -19, 4, 0, Math.PI * 2)
  context.fill()

  drawGiftInSack(context, -54, -49, '#44e2cb', time)
  drawGiftInSack(context, -30, -57, '#ffd35c', time + 0.8)
  drawGiftInSack(context, -12, -43, '#f6f1ff', time + 1.4)

  context.save()
  context.globalAlpha = 0.55 + (Math.sin(time * 5) + 1) * 0.2
  context.strokeStyle = COLORS.aqua
  context.shadowColor = COLORS.aqua
  context.shadowBlur = 12
  context.lineWidth = 1.5
  context.beginPath()
  context.moveTo(-72, -58)
  context.quadraticCurveTo(-85, -72, -73, -82)
  context.stroke()
  context.restore()
}

function drawGiftInSack(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  time: number,
): void {
  context.save()
  context.translate(x, y + Math.sin(time * 2) * 1.5)
  context.shadowColor = color
  context.shadowBlur = 10
  context.fillStyle = color
  context.fillRect(-8, -9, 16, 15)
  context.shadowBlur = 0
  context.fillStyle = COLORS.snow
  context.fillRect(-2, -9, 4, 15)
  context.fillRect(-8, -3, 16, 3)
  context.fillStyle = COLORS.gold
  context.beginPath()
  context.ellipse(-3, -11, 4, 2.5, -0.5, 0, Math.PI * 2)
  context.ellipse(3, -11, 4, 2.5, 0.5, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

function drawSantaBody(context: CanvasRenderingContext2D): void {
  const coat = context.createLinearGradient(-4, -8, 40, 27)
  coat.addColorStop(0, '#f34b5f')
  coat.addColorStop(0.45, '#d52246')
  coat.addColorStop(1, '#841437')
  context.fillStyle = coat
  context.beginPath()
  context.ellipse(18, 11, 21, 29, -0.14, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#fff9f0'
  context.beginPath()
  context.ellipse(7, 26, 7, 4.5, 0.3, 0, Math.PI * 2)
  context.ellipse(30, 27, 8, 4.5, -0.2, 0, Math.PI * 2)
  context.fill()
  context.strokeStyle = 'rgba(255,230,205,.55)'
  context.lineWidth = 1.7
  context.beginPath()
  context.moveTo(27,-4)
  context.quadraticCurveTo(35,8,31,19)
  context.stroke()

  context.fillStyle = '#f3d59f'
  context.beginPath()
  context.roundRect(2, 29, 34, 9, 4)
  context.fill()
  context.fillStyle = '#1c2041'
  context.fillRect(6, 36, 10, 9)
  context.fillRect(25, 36, 10, 9)
  context.fillStyle = COLORS.gold
  context.fillRect(15, 28, 8, 10)
  context.fillStyle = '#fff0bd'
  context.fillRect(17, 29, 4, 7)
}

function drawSantaFace(context: CanvasRenderingContext2D, worried = false): void {
  const face = context.createRadialGradient(5,-34,2,13,-22,27)
  face.addColorStop(0,'#ffe4bc')
  face.addColorStop(.72,'#f4bf95')
  face.addColorStop(1,'#d78c79')
  context.fillStyle = face
  context.beginPath()
  context.arc(12, -23, 19, 0, Math.PI * 2)
  context.fill()

  context.fillStyle = '#fffaf2'
  context.shadowColor = 'rgba(255,255,255,.25)'
  context.shadowBlur = 4
  context.beginPath()
  context.arc(12, -15, 16, 0.05, Math.PI - 0.05)
  context.fill()
  context.beginPath()
  context.ellipse(27, -17, 8, 6, 0.15, 0, Math.PI * 2)
  context.fill()
  context.shadowBlur = 0

  context.fillStyle = '#f28b79'
  context.beginPath()
  context.arc(-1, -21, 3, 0, Math.PI * 2)
  context.arc(23, -21, 3, 0, Math.PI * 2)
  context.fill()

  context.strokeStyle = '#f2c99a'
  context.lineWidth = 5
  context.beginPath()
  context.moveTo(7, -30)
  context.quadraticCurveTo(12, -35, 18, -30)
  context.stroke()
  context.fillStyle = '#18204d'
  context.beginPath()
  context.arc(7, -26, worried ? 2.7 : 2, 0, Math.PI * 2)
  context.arc(18, -26, worried ? 2.7 : 2, 0, Math.PI * 2)
  context.fill()
  context.strokeStyle = '#9b3544'
  context.lineWidth = 1.7
  context.beginPath()
  if (worried) {
    context.moveTo(2, -37)
    context.lineTo(9, -34)
    context.moveTo(15, -34)
    context.lineTo(23, -37)
    context.stroke()
    context.beginPath()
    context.ellipse(13, -18, 3.7, 5.1, 0, 0, Math.PI * 2)
    context.fillStyle = '#9b3544'
    context.fill()
  } else {
    context.arc(12, -19, 5, 0.2, 1.35)
    context.stroke()
  }

  const hat = context.createLinearGradient(-4,-60,25,-30)
  hat.addColorStop(0,'#fa4b60')
  hat.addColorStop(1,'#b9163a')
  context.fillStyle = hat
  context.beginPath()
  context.moveTo(-7, -36)
  context.lineTo(-3, -59)
  context.quadraticCurveTo(18, -56, 27, -36)
  context.closePath()
  context.fill()
  context.fillStyle = '#fff'
  context.beginPath()
  context.ellipse(10, -36, 20, 6, 0.05, 0, Math.PI * 2)
  context.arc(-2, -58, 6, 0, Math.PI * 2)
  context.fill()
}

function drawSantaWave(context: CanvasRenderingContext2D, wave: number): void {
  context.save()
  context.translate(29, -2)
  context.rotate(-0.54 + wave * 0.022)
  context.strokeStyle = '#f2c99a'
  context.lineWidth = 10
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(0, 0)
  context.quadraticCurveTo(10, -11, 15, -29)
  context.stroke()
  context.fillStyle = '#1c2041'
  context.beginPath()
  context.ellipse(17, -34, 8, 6, -0.35, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#f2c99a'
  context.beginPath()
  context.arc(17, -32, 6, 0, Math.PI * 2)
  context.fill()
  context.restore()
}

function drawHarness(context: CanvasRenderingContext2D): void {
  context.strokeStyle = '#f7d978'
  context.lineWidth = 3
  context.beginPath()
  context.moveTo(1, 6)
  context.lineTo(1, 34)
  context.stroke()
  context.fillStyle = '#f7d978'
  context.beginPath()
  context.arc(1, 12, 2, 0, Math.PI * 2)
  context.fill()
  context.beginPath()
  context.arc(1, 26, 2, 0, Math.PI * 2)
  context.fill()
}

function drawPresent(
  context: CanvasRenderingContext2D,
  present: Present,
  time: number,
  cameraX: number,
): void {
  const bounce = Math.sin(time * 8 + present.worldX) * 1.2
  context.save()
  context.translate(present.worldX - cameraX, present.y + bounce)
  context.rotate(Math.sin(time * 4) * 0.055)

  const glow = context.createRadialGradient(0, 0, 2, 0, 0, 37)
  glow.addColorStop(0, 'rgba(135, 237, 210, 0.32)')
  glow.addColorStop(1, 'rgba(135, 237, 210, 0)')
  context.fillStyle = glow
  context.beginPath()
  context.arc(0, 0, 37, 0, Math.PI * 2)
  context.fill()

  context.shadowColor = '#45e8d1'
  context.shadowBlur = 14
  context.fillStyle = '#20cdb7'
  context.fillRect(-16, -14, 32, 28)
  context.shadowBlur = 0
  context.fillStyle = COLORS.peach
  context.fillRect(-4, -14, 8, 28)
  context.fillRect(-16, -4, 32, 8)
  context.fillStyle = '#7ff5df'
  context.beginPath()
  context.ellipse(-6, -17, 7, 4.5, -0.55, 0, Math.PI * 2)
  context.ellipse(6, -17, 7, 4.5, 0.55, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = COLORS.gold
  context.beginPath()
  context.arc(0, -14, 3, 0, Math.PI * 2)
  context.fill()
  drawFourPointStar(context, -24, -23, 3)
  context.restore()
}

function wrap(value: number, period: number): number {
  return ((value % period) + period) % period
}
