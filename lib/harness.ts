import { BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3, type SkinnedMesh } from 'three'
import joints from './human.json'

const UPPER = ['upperR', 'upperL'].map((n) => joints.findIndex((j) => j.name === n))

type Tri = [Vector3, Vector3, Vector3]

/** Triangles of the trunk as the person is posed now, in the mesh's own space. Arms and head are left out. */
export function trunk(mesh: SkinnedMesh): Tri[] {
  const g = mesh.geometry, index = g.getIndex()!, pos = g.getAttribute('position'), si = g.getAttribute('skinIndex'), sw = g.getAttribute('skinWeight')
  mesh.updateMatrixWorld(true)
  mesh.skeleton.update()
  const at = new Map<number, Vector3 | null>()
  const vertex = (i: number) => {
    let v = at.get(i)
    if (v === undefined) {
      let own = 0, chest = 0
      for (let c = 0; c < 4; c++) {
        const j = si.getComponent(i, c), w = sw.getComponent(i, c)
        // The collarbones, and with them the upper chest, hang from the neck joint.
        if (j < 2) own += w
        if (j < 2 || UPPER.includes(j)) chest += w
      }
      v = mesh.applyBoneTransform(i, new Vector3().fromBufferAttribute(pos, i))
      // The front of the shoulder moves with the arm, yet straps lie on it.
      if (own < 0.55 && (chest < 0.9 || Math.abs(v.x) > (v.y > 1.25 ? 0.2 : 0.155))) v = null
      at.set(i, v)
    }
    return v
  }
  const out: Tri[] = []
  const { start, count } = g.groups[0]
  for (let k = start; k < start + count; k += 3) {
    const t = [0, 1, 2].map((n) => vertex(index.getX(k + n)))
    if (t.every(Boolean)) out.push(t as Tri)
  }
  return out
}

const e1 = new Vector3(), e2 = new Vector3(), h = new Vector3(), s = new Vector3(), q = new Vector3()
/** Distance to the outermost surface along a ray. */
function reach(tris: Tri[], o: Vector3, d: Vector3) {
  let far = 0
  for (const [a, b, c] of tris) {
    e1.subVectors(b, a); e2.subVectors(c, a)
    const det = e1.dot(h.crossVectors(d, e2))
    if (Math.abs(det) < 1e-12) continue
    s.subVectors(o, a)
    const u = s.dot(h) / det
    if (u < 0 || u > 1) continue
    const v = d.dot(q.crossVectors(s, e1)) / det
    if (v < 0 || u + v > 1) continue
    const t = e2.dot(q) / det
    if (t > far) far = t
  }
  return far
}

export type Loop = { centre: number[]; u: number[]; v: number[]; from: number; to: number; closed?: boolean; width: number }
const N = 96, THICK = 0.006
/** Cross-section of the webbing: across its width, and how far it stands off the shirt. */
const SECTION = [[-0.5, -0.4], [-0.5, 0.8], [-0.44, 1], [0, 1], [0.44, 1], [0.5, 0.8], [0.5, -0.4]]

/**
 * A strap pulled tight around the trunk: it follows the body where that bulges and bridges the hollows,
 * so folds of the shirt never cover it. `at` gives the place and direction for buckles.
 */
export function strap(tris: Tri[], { centre, u, v, from, to, closed, width }: Loop) {
  const U = new Vector3().fromArray(u).normalize(), V = new Vector3().fromArray(v).normalize(), side = new Vector3().crossVectors(U, V).normalize()
  const angle = Array.from({ length: N + 1 }, (_, i) => from + ((to - from) * i) / N)
  const rails = [-0.5, 0, 0.5].map((k) => {
    const o = new Vector3().fromArray(centre).addScaledVector(side, k * width)
    const xy = angle.map((a) => {
      const r = reach(tris, o, new Vector3().addScaledVector(U, Math.cos(a)).addScaledVector(V, Math.sin(a)))
      return [Math.cos(a) * r, Math.sin(a) * r]
    })
    return angle.map((a, i) => {
      const c = Math.cos(a), n = Math.sin(a)
      let best = xy[i][0] * c + xy[i][1] * n
      for (let j = 0; j < N; j++) for (let m = 1; m <= N * 0.45; m++) {
        const b = j + m
        if (b > N && !closed) break
        const p = xy[j], w = xy[b % N]
        // Where the chord between two points of the outline crosses this direction.
        const sp = c * p[1] - n * p[0], sw = c * w[1] - n * w[0]
        if (sp * sw >= 0) continue
        const t = sp / (sp - sw), r = (p[0] + (w[0] - p[0]) * t) * c + (p[1] + (w[1] - p[1]) * t) * n
        if (r > best) best = r
      }
      return o.clone().addScaledVector(U, c * best).addScaledVector(V, n * best)
    })
  })
  const tangent = (i: number) => {
    const a = closed ? (i + N - 1) % N : Math.max(0, i - 1), b = closed ? (i + 1) % N : Math.min(N, i + 1)
    return rails[1][b].clone().sub(rails[1][a]).normalize()
  }
  const out = (i: number) => new Vector3().crossVectors(rails[2][i].clone().sub(rails[0][i]), tangent(i)).normalize().multiplyScalar(-1)
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  let length = 0
  const M = SECTION.length
  for (let i = 0; i <= N; i++) {
    if (i) length += rails[1][i].distanceTo(rails[1][i - 1])
    const n = out(i)
    if (n.dot(rails[1][i].clone().sub(new Vector3().fromArray(centre))) < 0) n.negate()
    SECTION.forEach(([x, z]) => {
      const p = (x < 0 ? rails[0][i].clone().lerp(rails[1][i], x * 2 + 1) : rails[1][i].clone().lerp(rails[2][i], x * 2)).addScaledVector(n, z * THICK)
      pos.push(p.x, p.y, p.z); uv.push(length, x + 0.5)
    })
    if (i < N) for (let k = 0; k < M - 1; k++) { const a = i * M + k; idx.push(a, a + M, a + 1, a + 1, a + M, a + M + 1) }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  /** 0..1 along the strap: x across it, y along it, z away from the body. */
  const at = (t: number) => {
    const i = Math.round(t * N), z = out(i), y = tangent(i)
    if (z.dot(rails[1][i].clone().sub(new Vector3().fromArray(centre))) < 0) z.negate()
    const position = rails[1][i].clone().addScaledVector(z, THICK)
    return { position, quaternion: new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z)) }
  }
  return { geometry: g, at }
}
