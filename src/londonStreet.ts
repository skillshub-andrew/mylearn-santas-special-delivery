export type Roofline =
  | 'gable'
  | 'mansard'
  | 'flat'
  | 'dutch'
  | 'sawtooth'
  | 'tower'
  | 'shop'
  | 'dome'
  | 'cottage'
  | 'bay'
  | 'art-deco'
  | 'stepped'

export interface BuildingVariant {
  width: number
  height: number
  roofline: Roofline
  wall: string
  roof: string
  trim: string
  light: 'gold' | 'warm' | 'cool'
  floors: number
  columns: number
  sign?: string
}

export interface StreetBuilding {
  worldX: number
  variantIndex: number
  seed: number
}

export interface StreetGap {
  worldX: number
  scale: number
}

export interface LondonStreetLayout {
  buildings: StreetBuilding[]
  treeGaps: StreetGap[]
}

export interface BuildingCollisionBox {
  left: number
  right: number
  top: number
  bottom: number
}

export const BUILDING_VARIANTS: BuildingVariant[] = [
  { width: 124, height: 112, roofline: 'gable', wall: '#293b78', roof: '#101b52', trim: '#91aee7', light: 'gold', floors: 3, columns: 3 },
  { width: 154, height: 132, roofline: 'mansard', wall: '#344272', roof: '#19254f', trim: '#d3b989', light: 'warm', floors: 4, columns: 4 },
  { width: 132, height: 92, roofline: 'shop', wall: '#344b82', roof: '#1e2d62', trim: '#f0ce8b', light: 'gold', floors: 2, columns: 3, sign: 'WINTER' },
  { width: 194, height: 100, roofline: 'sawtooth', wall: '#25386a', roof: '#17254f', trim: '#7890c7', light: 'cool', floors: 2, columns: 5 },
  { width: 144, height: 123, roofline: 'bay', wall: '#3a4475', roof: '#242a58', trim: '#d2c49e', light: 'warm', floors: 4, columns: 3 },
  { width: 126, height: 139, roofline: 'dutch', wall: '#3b4b82', roof: '#1d2b63', trim: '#a5b8e4', light: 'gold', floors: 4, columns: 3 },
  { width: 148, height: 148, roofline: 'tower', wall: '#253970', roof: '#111d4c', trim: '#8fa9dc', light: 'cool', floors: 4, columns: 3 },
  { width: 178, height: 116, roofline: 'stepped', wall: '#31457d', roof: '#192957', trim: '#a0b7df', light: 'warm', floors: 4, columns: 4 },
  { width: 140, height: 105, roofline: 'gable', wall: '#493b6c', roof: '#20204e', trim: '#e5c27b', light: 'gold', floors: 3, columns: 3, sign: 'FIR & FROST' },
  { width: 172, height: 132, roofline: 'dome', wall: '#344576', roof: '#1c285a', trim: '#bac8e3', light: 'cool', floors: 4, columns: 4 },
  { width: 118, height: 82, roofline: 'cottage', wall: '#33446e', roof: '#17244f', trim: '#d7e5ff', light: 'warm', floors: 2, columns: 2 },
  { width: 162, height: 128, roofline: 'art-deco', wall: '#293f76', roof: '#121e50', trim: '#e5c77d', light: 'gold', floors: 4, columns: 4 },
]

export function createLondonStreetLayout(endX: number): LondonStreetLayout {
  let seed = 746_321
  const random = () => {
    seed = (seed * 16_807) % 2_147_483_647
    return seed / 2_147_483_647
  }
  const sequence: number[] = []
  while (sequence.length < 120) {
    const block = Array.from({ length: BUILDING_VARIANTS.length }, (_, i) => i)
    for (let index = block.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(random() * (index + 1))
      ;[block[index], block[swapIndex]] = [block[swapIndex]!, block[index]!]
    }
    if (block[0] === sequence.at(-1)) {
      ;[block[0], block[1]] = [block[1]!, block[0]!]
    }
    sequence.push(...block)
  }

  const buildings: StreetBuilding[] = []
  const treeGaps: StreetGap[] = []
  let left = -160
  for (let index = 0; index < sequence.length && left < endX; index += 1) {
    const variantIndex = sequence[index]
    const variant = BUILDING_VARIANTS[variantIndex ?? -1]
    if (!variant || left + variant.width > endX) {
      break
    }
    buildings.push({
      worldX: left + variant.width / 2,
      variantIndex: variantIndex!,
      seed: index,
    })

    const isOpenStretch = index % 4 === 3
    const gapWidth = isOpenStretch
      ? 210 + Math.floor(random() * 81)
      : 18 + Math.floor(random() * 55)
    const gapStart = left + variant.width
    const nextLeft = gapStart + gapWidth
    const nextVariant = BUILDING_VARIANTS[sequence[index + 1] ?? -1]
    const treeWorldX = gapStart + gapWidth / 2
    if (
      isOpenStretch &&
      nextVariant !== undefined &&
      nextLeft + nextVariant.width <= endX &&
      treeWorldX < endX
    ) {
      treeGaps.push({
        worldX: treeWorldX,
        scale: 0.82 + random() * 0.34,
      })
    }
    left = nextLeft
  }

  return { buildings, treeGaps }
}

export function createBuildingCollisionBoxes(
  building: BuildingVariant,
): BuildingCollisionBox[] {
  const boxes: BuildingCollisionBox[] = []
  const halfWidth = building.width / 2
  const top = -building.height
  boxes.push({
    left: -halfWidth + 3,
    right: halfWidth - 3,
    top,
    bottom: 0,
  })

  const addRectangle = (
    left: number,
    right: number,
    roofTop: number,
    roofBottom: number,
  ) => {
    boxes.push({ left, right, top: roofTop, bottom: roofBottom })
  }
  const addPeak = (
    peakY: number,
    baseY: number,
    peakHalfWidth: number,
    baseHalfWidth: number,
    peakCenter = 0,
    baseCenter = 0,
  ) => {
    const slices = Math.ceil((baseY - peakY) / 8)
    for (let index = 0; index < slices; index += 1) {
      const sliceTop = peakY + ((baseY - peakY) * index) / slices
      const sliceBottom = peakY + ((baseY - peakY) * (index + 1)) / slices
      const progress = (sliceBottom - peakY) / (baseY - peakY)
      const width =
        peakHalfWidth + (baseHalfWidth - peakHalfWidth) * progress + 3
      const center = peakCenter + (baseCenter - peakCenter) * progress
      boxes.push({
        left: center - width,
        right: center + width,
        top: sliceTop,
        bottom: sliceBottom,
      })
    }
  }

  switch (building.roofline) {
    case 'gable':
    case 'bay':
      addPeak(top - 29, top + 19, 0, halfWidth + 8)
      break
    case 'cottage':
      addPeak(top - 43, top + 23, 0, halfWidth + 6)
      break
    case 'mansard':
      addPeak(top - 29, top + 22, Math.max(12, halfWidth - 28), halfWidth + 6)
      break
    case 'dutch':
      addPeak(top - 40, top + 22, 0, halfWidth + 5)
      break
    case 'flat':
    case 'shop':
      addRectangle(-halfWidth - 4, halfWidth + 4, top - 1, top + 21)
      addRectangle(-halfWidth + 8, -halfWidth + 18, top - 1, top + 9)
      addRectangle(halfWidth - 23, halfWidth - 13, top - 1, top + 9)
      break
    case 'sawtooth': {
      const toothWidth = building.width / 4
      for (let tooth = 0; tooth < 4; tooth += 1) {
        const left = -halfWidth + tooth * toothWidth
        addPeak(
          top - 16,
          top + 18,
          4,
          toothWidth / 2,
          left + 8,
          left + toothWidth / 2,
        )
      }
      addRectangle(-halfWidth - 4, halfWidth + 4, top + 16, top + 26)
      break
    }
    case 'tower':
      addPeak(top - 54, top - 22, 0, 30)
      addRectangle(-halfWidth - 4, halfWidth + 4, top - 23, top + 27)
      break
    case 'dome': {
      const domeTop = top - 29
      const domeBottom = top + 14
      const radiusX = building.width * 0.3
      for (let y = domeTop; y < domeBottom; y += 8) {
        const midY = (y + Math.min(y + 8, domeBottom)) / 2
        const ratio = (midY - (top + 14)) / 43
        const radius = radiusX * Math.sqrt(Math.max(0, 1 - ratio * ratio)) + 3
        boxes.push({
          left: -radius,
          right: radius,
          top: y,
          bottom: Math.min(y + 8, domeBottom),
        })
      }
      addRectangle(-halfWidth - 4, halfWidth + 4, top + 13, top + 28)
      break
    }
    case 'art-deco':
      addRectangle(-24, 24, top - 29, top - 8)
      addRectangle(-halfWidth + 19, halfWidth - 19, top - 10, top + 7)
      addRectangle(-halfWidth + 8, halfWidth - 8, top + 5, top + 19)
      break
    case 'stepped':
      addRectangle(-29, 29, top - 20, top + 1)
      addRectangle(-halfWidth + 12, halfWidth - 12, top - 2, top + 16)
      addRectangle(-halfWidth - 4, halfWidth + 4, top + 12, top + 26)
      break
  }

  return boxes
}
