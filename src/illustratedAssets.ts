// Optional illustrated game assets. Canvas artwork remains as an offline fallback.
export type IllustratedAsset =
  | 'london-backdrop' | 'santa-flying' | 'santa-ascending'
  | 'santa-delivering' | 'santa-crash' | 'london-house-gable'
  | 'london-house-low' | 'london-house-wide' | 'snowy-tree'

const names: IllustratedAsset[] = [
  'london-backdrop', 'santa-flying', 'santa-ascending', 'santa-delivering',
  'santa-crash', 'london-house-gable', 'london-house-low',
  'london-house-wide', 'snowy-tree',
]
const images = new Map<IllustratedAsset, HTMLImageElement>()

if (typeof window !== 'undefined') {
  for (const name of names) {
    const image = new Image()
    image.decoding = 'async'
    image.src = `${import.meta.env.BASE_URL}game-art/${name}.webp`
    images.set(name, image)
  }
}

export function illustratedAsset(name: IllustratedAsset): HTMLImageElement | null {
  const image = images.get(name)
  return image?.complete && image.naturalWidth > 0 ? image : null
}
