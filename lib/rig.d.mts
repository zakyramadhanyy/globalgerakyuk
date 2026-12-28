type P = [number, number, number]
export const FINGERS: { name: string; p: P[]; r: number[] }[]
export const HAND_BONES: number
type Seg = { parent: number; a: P; b: P }
export const BODY: Record<'torso' | 'head' | 'rUpper' | 'rFore' | 'lUpper' | 'lFore', Seg>
export const BODY_BONES: Seg[]
