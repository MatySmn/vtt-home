export type Unit = 'feet' | 'meters' | 'cells'

/** What one cell of the grid measures in the game. */
export interface CellSize {
  amount: number
  unit: Unit
}

/** What a cell usually measures, to start with in each unit. */
export const USUAL_AMOUNTS: Record<Unit, number> = { feet: 5, meters: 1.5, cells: 1 }
export const UNITS = Object.keys(USUAL_AMOUNTS) as Unit[]

/** A number of cells as a length in the unit of the campaign. */
export function toLength(cells: number, { amount }: CellSize): number {
  return Math.round(cells * amount * 100) / 100
}

export function toCells(length: number, { amount }: CellSize): number {
  return length / amount
}

/** A typed number, with a point or a comma. Not a number for anything else. */
export function parseNumber(text: string): number {
  return Number(text.replace(',', '.'))
}
