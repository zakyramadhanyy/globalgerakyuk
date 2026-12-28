// Rest-pose skeletons shared by the bake script and the runtime rigs.
// Hand: fingers point +y, palm faces +z, thumb on +x. Body: faces +z, y is up.

export const FINGERS = [
  { name: 'thumb', p: [[0.2, 0.22, 0.05], [0.47, 0.5, 0.14], [0.66, 0.77, 0.19], [0.78, 1.0, 0.21]], r: [0.15, 0.125, 0.105, 0.085] },
  { name: 'index', p: [[0.33, 0.92, 0], [0.41, 1.36, 0], [0.45, 1.65, 0], [0.475, 1.88, 0]], r: [0.112, 0.1, 0.09, 0.075] },
  { name: 'middle', p: [[0.08, 0.97, 0], [0.1, 1.46, 0], [0.11, 1.79, 0], [0.115, 2.03, 0]], r: [0.115, 0.103, 0.092, 0.076] },
  { name: 'ring', p: [[-0.16, 0.92, 0], [-0.21, 1.36, 0], [-0.24, 1.67, 0], [-0.255, 1.9, 0]], r: [0.11, 0.098, 0.088, 0.073] },
  { name: 'pinky', p: [[-0.38, 0.8, 0], [-0.49, 1.14, 0], [-0.55, 1.36, 0], [-0.59, 1.55, 0]], r: [0.097, 0.086, 0.077, 0.064] },
]

// Bone 0 is the palm; bones 1 + finger * 3 + joint follow.
export const HAND_BONES = 16

export const BODY = {
  // [parent, head, tail]
  torso: { parent: -1, a: [0, 0.8, 0], b: [0, 1.3, 0] },
  head: { parent: 0, a: [0, 1.52, 0], b: [0, 1.74, 0] },
  rUpper: { parent: 0, a: [-0.2, 1.36, -0.01], b: [-0.39, 1.15, -0.01] },
  rFore: { parent: 2, a: [-0.39, 1.15, -0.01], b: [-0.57, 0.96, -0.01] },
  lUpper: { parent: 0, a: [0.2, 1.36, -0.01], b: [0.39, 1.15, -0.01] },
  lFore: { parent: 4, a: [0.39, 1.15, -0.01], b: [0.57, 0.96, -0.01] },
}
export const BODY_BONES = Object.values(BODY)
