import { gridLines, positiveModulo } from '~/lib/cells'
import type { CellShape, Grid, Point, Size } from '~/lib/types'

/** An image in shades of gray, one byte per pixel, row by row. */
export interface GrayImage extends Size {
  pixels: Uint8Array
}

export type DetectedGrid = Omit<Grid, 'visible'>

/**
 * The directions in which the lines of a grid follow each other, in degrees.
 * The sides of hexagons lie on lines in three directions. The first one leads
 * across the rows or columns of hexagons.
 */
const DIRECTIONS: Record<CellShape, number[]> = {
  'square': [0, 90],
  'hex-pointy': [0, 60, 120],
  'hex-flat': [90, 30, 150],
}
const TYPES = Object.keys(DIRECTIONS) as CellShape[]
const TONES = ['dark', 'light'] as const
type Tone = typeof TONES[number]

/** How far the spacing in one direction may be off from the others. Cells of slightly distorted maps are not exactly square. */
const TOLERANCE: Record<CellShape, number> = { 'square': 0.03, 'hex-pointy': 0.012, 'hex-flat': 0.012 }

/** Lines are measured in pieces of this many pixels, so short ones between walls count too. */
const PIECE = 16
/** The pixels next to a line that it is compared with, including the line. */
const REACH = 8
/** A difference in brightness that counts fully. Walls count no more than thin lines. */
const FULL_CONTRAST = 8

const MIN_SPACING = 16
const MIN_LINES = 4

/** How clearly a grid must stand out from chance, and from the best one with another spacing. */
const MIN_STRENGTH = 9.5
const MIN_LEAD = 1.35
/** The least share of the cells' sides that must be printed. It is low, because some maps have a grid only in their rooms. */
const MIN_PRINTED = 0.08

/** How much of a line runs along each position in one direction. The first value belongs to the position `start`. */
interface Profile {
  values: Float64Array
  start: number
}

/** The best evenly spaced lines for each spacing: how clearly they stand out, and the position of one of them. */
interface Fits {
  strengths: Float64Array
  positions: Float64Array
}

/** Evenly spaced lines in one direction. */
interface Lines {
  degrees: number
  spacing: number
  position: number
}

interface Candidate {
  type: CellShape
  tone: Tone
  strength: number
  /** The strength relative to the best candidate with another spacing. */
  lead: number
  lines: Lines[]
}

/**
 * Finds the grid printed on a map, or returns null when none stands out clearly.
 *
 * The lines of a grid that run in one direction are evenly spaced. So for each
 * direction, the image is reduced to a profile of how much of a line runs along
 * each position. A grid shows in it as evenly spaced peaks, while walls,
 * objects and textures follow no such pattern.
 */
export function detectGrid(image: GrayImage): DetectedGrid | null {
  const profiles = new Map([0, 30, 60, 90, 120, 150].map(degrees => [degrees, lineProfiles(image, degrees)]))
  const spacings = possibleSpacings(image)
  if (!spacings.length) {
    return null
  }
  const candidates = TONES.flatMap((tone) => {
    const fits = new Map([...profiles].map(([degrees, profile]) => [degrees, fitLines(profile[tone], spacings)]))
    return TYPES.map(type => bestCandidate(type, tone, spacings, fits))
  })
  // The corners of hexagons are evenly spaced as well, just like the lines of a
  // larger grid. So what counts in the end is where lines are really printed.
  let best: { grid: DetectedGrid, printed: number } | null = null
  for (const { type, tone, strength, lead, lines } of candidates) {
    if (strength < MIN_STRENGTH || lead < MIN_LEAD) {
      continue
    }
    const refined = lines.map(line => refineLines(profiles.get(line.degrees)![tone], line))
    for (const grid of type === 'square' ? [squareGrid(refined)] : hexGrids(image, type, refined)) {
      const printed = printedSides(image, grid, tone)
      if (printed > (best?.printed ?? MIN_PRINTED)) {
        best = { grid, printed }
      }
    }
  }
  return best?.grid ?? null
}

/** Measures the dark and the light lines that follow each other in a direction. */
function lineProfiles(image: GrayImage, degrees: number): Record<Tone, Profile> {
  const cos = Math.cos(degrees * Math.PI / 180)
  const sin = Math.sin(degrees * Math.PI / 180)
  const { width, height } = image
  // The edges of the image in the direction and at a right angle to it.
  const start = Math.floor(Math.min(0, width * cos))
  const size = Math.ceil(Math.max(0, width * cos) + height * sin) - start
  const top = Math.floor(Math.min(0, height * cos) - width * sin)
  const bottom = Math.max(0, height * cos)

  const dark = new Float64Array(size)
  const light = new Float64Array(size)
  const counts = new Float64Array(size)
  const totals = new Float64Array(size + 1)
  for (let y = top; y < bottom; y += PIECE) {
    const [from, to] = addUpPieces(image, { x: start, y }, cos, sin, totals)
    for (let i = from + REACH; i < to - REACH; i++) {
      const contrast = lineContrast(totals, i)
      counts[i]!++
      if (contrast > 0) {
        dark[i]! += Math.min(FULL_CONTRAST, contrast)
      }
      else {
        light[i]! += Math.min(FULL_CONTRAST, -contrast)
      }
    }
  }
  // Too few pieces say nothing, such as in the corners of a turned image.
  const enough = Math.max(...counts) * 0.15
  const profile = (sums: Float64Array): Profile => ({ values: standOut(sums.map((sum, i) => (counts[i]! > enough ? sum / counts[i]! : 0))), start })
  return { dark: profile(dark), light: profile(light) }
}

/**
 * Adds up the brightness of neighboring pieces of a turned image into running
 * totals. The difference of two totals is the brightness of all pieces between
 * them. Returns the first piece inside the image and the end of the last one.
 */
function addUpPieces({ width, height, pixels }: GrayImage, origin: Point, cos: number, sin: number, totals: Float64Array): [number, number] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && Math.round(x) < width && Math.round(y) < height
  let from = -1
  let end = 0
  let total = 0
  for (let i = 0; i < totals.length - 1; i++) {
    let x = (origin.x + i) * cos - origin.y * sin + 1e-6
    let y = (origin.x + i) * sin + origin.y * cos + 1e-6
    if (!inside(x, y) || !inside(x - (PIECE - 1) * sin, y + (PIECE - 1) * cos)) {
      continue
    }
    if (from < 0) {
      from = i
    }
    totals[i] = total
    for (let k = 0; k < PIECE; k++) {
      total += pixels[Math.trunc(y + 0.5) * width + Math.trunc(x + 0.5)]!
      x -= sin
      y += cos
    }
    end = i + 1
    totals[end] = total
  }
  return [Math.max(0, from), end]
}

/** How much darker a line at a position is than both of its sides, negative for a lighter line. */
function lineContrast(totals: Float64Array, i: number): number {
  const mean = (from: number, to: number) => (totals[i + to + 1]! - totals[i + from]!) / ((to - from + 1) * PIECE)
  const against = (line: number, left: number, right: number) => {
    if (left > line && right > line) {
      return Math.min(left, right) - line
    }
    return left < line && right < line ? Math.max(left, right) - line : 0
  }
  const thin = against((mean(-1, 1) * 3 + mean(0, 0)) / 4, mean(-5, -3), mean(3, 5))
  const thick = against(mean(-2, 2), mean(-7, -5), mean(5, 7))
  return Math.abs(thick) > Math.abs(thin) ? thick : thin
}

/** Keeps what stands out from the positions around it, in standard deviations. A frame around the map counts no more than a clear line. */
function standOut(values: Float64Array): Float64Array {
  const RANGE = 12
  const peaks = values.map((value, i) => value - quantile(values.subarray(Math.max(0, i - RANGE), i + RANGE + 1), 0.5))
  const noise = quantile(peaks.map(Math.abs), 0.7) * 1.2 + 1e-6
  const limited = peaks.map(peak => Math.max(-2, Math.min(5, peak / noise)))
  const mean = average(limited)
  const deviation = Math.sqrt(average(limited.map(value => (value - mean) ** 2))) || 1
  return limited.map(value => (value - mean) / deviation)
}

function quantile(values: Float64Array, share: number): number {
  return values.slice().sort()[Math.floor(values.length * share)]!
}

function average(values: number[] | Float64Array): number {
  let sum = 0
  for (const value of values) {
    sum += value
  }
  return sum / values.length
}

/** Spacings so close to each other that no grid slips through between them. */
function possibleSpacings({ width, height }: Size): number[] {
  const spacings: number[] = []
  const largest = Math.min(width, height) / MIN_LINES
  for (let spacing = MIN_SPACING; spacing <= largest; spacing += Math.min(0.5, spacing / Math.hypot(width, height))) {
    spacings.push(spacing)
  }
  return spacings
}

/** Finds the best position for each spacing: the one where the lines add up to the most. */
function fitLines({ values }: Profile, spacings: number[]): Fits {
  // A line can lie between two positions.
  const line = values.map((value, i) => Math.max(value, (value + Math.max(values[i - 1] ?? 0, values[i + 1] ?? 0)) / 1.6))
  const mean = average(line)
  const strengths = new Float64Array(spacings.length)
  const positions = new Float64Array(spacings.length)
  spacings.forEach((spacing, index) => {
    for (let position = 0; position < spacing; position++) {
      let sum = 0
      let count = 0
      for (let i = position; i < line.length - 0.5; i += spacing) {
        sum += line[Math.trunc(i + 0.5)]! - mean
        count++
      }
      const strength = sum / Math.sqrt(count)
      if (strength > strengths[index]!) {
        strengths[index] = strength
        positions[index] = position
      }
    }
  })
  return { strengths, positions }
}

/** The spacing at which the lines of a grid stand out the most in all of its directions together. */
function bestCandidate(type: CellShape, tone: Tone, spacings: number[], fits: Map<number, Fits>): Candidate {
  const directions = DIRECTIONS[type].map((degrees) => {
    const { strengths, positions } = fits.get(degrees)!
    return { degrees, strengths, positions, near: strongestNearby(spacings, strengths, TOLERANCE[type]) }
  })
  const totals = spacings.map((_, i) => {
    const strengths = directions.map(({ strengths, near }) => strengths[near[i]!]!)
    return 0.7 * Math.min(...strengths) + 0.3 * average(strengths)
  })
  const strength = totals.reduce((a, b) => Math.max(a, b), 0)
  const best = totals.indexOf(strength)
  const lines = directions.map(({ degrees, positions, near }) => ({ degrees, spacing: spacings[near[best]!]!, position: positions[near[best]!]! }))
  const spacing = average(lines.map(line => line.spacing))
  const other = totals.reduce((max, total, i) => (total > max && !isRelated(spacings[i]! / spacing, TOLERANCE[type]) ? total : max), 0)
  return { type, tone, strength, lead: strength / other, lines }
}

/** For each spacing, the index of the strongest one within the tolerance. */
function strongestNearby(spacings: number[], strengths: Float64Array, tolerance: number): Int32Array {
  let from = 0
  let to = 0
  return Int32Array.from(spacings, (spacing) => {
    while (spacings[from]! < spacing * (1 - tolerance)) {
      from++
    }
    while (to < spacings.length && spacings[to]! <= spacing * (1 + tolerance)) {
      to++
    }
    let best = from
    for (let i = from; i < to; i++) {
      if (strengths[i]! > strengths[best]!) {
        best = i
      }
    }
    return best
  })
}

/** Whether two spacings can share many lines, such as every second or third one. Then one does not speak against the other. */
function isRelated(ratio: number, tolerance: number): boolean {
  return [1, 2, 3, 4].some(divisor => [1, 2, 3, 4, 5, 6].some(multiple => Math.abs(ratio * divisor / multiple - 1) < tolerance + 0.02))
}

/**
 * Places the lines more exactly than to a whole pixel: evenly spaced through the
 * middle of the peaks close to them. Medians keep walls next to a line from
 * pulling all others along.
 */
function refineLines({ values, start }: Profile, { degrees, spacing, position }: Lines): Lines {
  const peaks: { line: number, middle: number }[] = []
  for (let line = 0; position + line * spacing < values.length; line++) {
    const middle = peakNear(values, Math.round(position + line * spacing))
    if (middle !== null) {
      peaks.push({ line, middle })
    }
  }
  const spacings = peaks.flatMap((a, i) => peaks.slice(i + 1).map(b => (b.middle - a.middle) / (b.line - a.line)))
  const refined = quantile(Float64Array.from(spacings), 0.5)
  const first = quantile(Float64Array.from(peaks, peak => peak.middle - peak.line * refined), 0.5)
  // The profile counts pixels, but the lines run through their middle.
  const radians = degrees * Math.PI / 180
  return { degrees, spacing: refined, position: first + start + (Math.cos(radians) + Math.sin(radians)) / 2 }
}

/** The middle of a peak close to a position, or null if there is none. */
function peakNear(values: Float64Array, position: number): number | null {
  const RANGE = 4
  const MIN_WEIGHT = 2
  let weight = 0
  let sum = 0
  for (let i = position - RANGE; i <= position + RANGE; i++) {
    const height = Math.max(0, values[i] ?? 0)
    weight += height
    sum += height * i
  }
  return weight < MIN_WEIGHT ? null : sum / weight
}

function squareGrid([columns, rows]: Lines[]): DetectedGrid {
  return {
    type: 'square',
    cellWidth: columns!.spacing,
    cellHeight: rows!.spacing,
    offsetX: positiveModulo(columns!.position, columns!.spacing),
    offsetY: positiveModulo(rows!.position, rows!.spacing),
  }
}

/**
 * The lines through the sides of hexagons cross in all corners and centers. Of
 * three crossings in a row, two are corners and one is a center. Returns a grid
 * for each of them.
 */
function hexGrids(image: GrayImage, type: CellShape, [main, ...slanted]: Lines[]): DetectedGrid[] {
  const flat = type === 'hex-flat'
  const [length, breadth] = flat ? [image.width, image.height] : [image.height, image.width]
  const nearest = (value: number, step: number, target: number) => value + Math.round((target - value) / step) * step
  const across = nearest(main!.position, main!.spacing, breadth / 2)
  const crossings = slanted.map(({ degrees, spacing, position }) => {
    const cos = Math.cos(degrees * Math.PI / 180)
    const sin = Math.sin(degrees * Math.PI / 180)
    const [run, rise] = flat ? [cos, sin] : [sin, cos]
    return { step: spacing / Math.abs(run), along: (position - across * rise) / run }
  })
  const step = average(crossings.map(crossing => crossing.step))
  const first = nearest(crossings[0]!.along, step, length / 2)
  const along = (first + nearest(crossings[1]!.along, step, first)) / 2

  const [cellWidth, cellHeight] = flat ? [2 * step, 2 * main!.spacing] : [2 * main!.spacing, 2 * step]
  return [0, 1, 2].map((shift) => {
    const [x, y] = flat ? [along + shift * step, across] : [across, along + shift * step]
    // Rows of hexagons alternate, so the pattern repeats every second row.
    return {
      type,
      cellWidth,
      cellHeight,
      offsetX: positiveModulo(x - cellWidth / 2, flat ? 1.5 * cellWidth : cellWidth),
      offsetY: positiveModulo(y - cellHeight / 2, flat ? cellHeight : 1.5 * cellHeight),
    }
  })
}

/** The share of the cells' sides that are really printed on the map. */
function printedSides(image: GrayImage, grid: DetectedGrid, tone: Tone): number {
  if (grid.type !== 'square') {
    const lines = gridLines({ ...grid, visible: true }, { x: 0, y: 0, width: image.width, height: image.height })
    return printedShare(image, lines, tone)
  }
  const [upright, level] = squareSides(image, grid).map(halves => halves.map(sides => printedShare(image, sides, tone)))
  // The joints of a brick floor jump from row to row, so only every other side
  // of a cell has a line. The lines of a grid run through.
  const isBrickwork = [upright!, level!].some(shares => Math.min(...shares) < 0.5 * Math.max(...shares))
  return isBrickwork ? 0 : average([...upright!, ...level!])
}

/** The upright and the level sides of all cells, each split into halves like the colors of a chessboard. */
function squareSides(image: GrayImage, { cellWidth, cellHeight, offsetX, offsetY }: DetectedGrid): [Point, Point][][][] {
  const upright: [Point, Point][][] = [[], []]
  const level: [Point, Point][][] = [[], []]
  for (let a = 0; offsetX + a * cellWidth < image.width; a++) {
    for (let b = 0; offsetY + b * cellHeight < image.height; b++) {
      const corner = { x: offsetX + a * cellWidth, y: offsetY + b * cellHeight }
      upright[(a + b) % 2]!.push([corner, { x: corner.x, y: corner.y + cellHeight }])
      level[(a + b) % 2]!.push([corner, { x: corner.x + cellWidth, y: corner.y }])
    }
  }
  return [upright, level]
}

/** The share of lines that are really printed on the map. */
function printedShare(image: GrayImage, lines: [Point, Point][], tone: Tone): number {
  const MIN_CONTRAST = 1.5
  const contrasts = lines.map(line => printedContrast(image, line)).filter(contrast => !Number.isNaN(contrast))
  const printed = contrasts.filter(contrast => (tone === 'dark' ? contrast : -contrast) > MIN_CONTRAST)
  return printed.length / (contrasts.length || 1)
}

/** How much darker the middle part of a line is than both of its sides. NaN at the edge of the image. */
function printedContrast({ width, height, pixels }: GrayImage, [from, to]: [Point, Point]): number {
  const length = Math.hypot(to.x - from.x, to.y - from.y)
  const along = { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  const brightness = (distance: number, side: number) =>
    pixels[Math.floor(from.y + along.y * distance + along.x * side) * width + Math.floor(from.x + along.x * distance - along.y * side)]!
  const margin = 6
  if (Math.min(from.x, to.x) < margin || Math.min(from.y, to.y) < margin || Math.max(from.x, to.x) > width - margin || Math.max(from.y, to.y) > height - margin) {
    return Number.NaN
  }
  let line = 0
  let left = 0
  let right = 0
  let count = 0
  for (let distance = length * 0.2; distance < length * 0.8; distance++) {
    line += (brightness(distance, -1) + brightness(distance, 0) + brightness(distance, 1)) / 3
    left += brightness(distance, -5)
    right += brightness(distance, 5)
    count++
  }
  return left > line && right > line ? (Math.min(left, right) - line) / count : Math.min(0, Math.max(left, right) - line) / count
}
