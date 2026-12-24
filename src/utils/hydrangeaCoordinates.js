import * as THREE from 'three'

export const HEAD = new THREE.Vector3(0, 1.1, 0)
const V = (x, y, z) => new THREE.Vector3(x, y, z)
export const stemCurve = new THREE.CatmullRomCurve3([
  V(0.9, -7, 0.2), V(0.15, -5, 0.15), V(-0.3, -2.8, -0.05), V(-0.05, -0.2, 0),
])

const TINTS = ['#e7a0b8', '#d97f9f', '#efbac9', '#c9668c', '#dc8fb8', '#f2cdd4', '#b98ac0']

export function buildHydrangea(phraseCount) {
  let seed = 424242
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const florets = []
  // Dış kabuk açık tonlu; iç katman mürdüm gölge verir
  for (const [count, shell, inner] of [[68, 1, false], [38, 0.7, true]]) {
    for (let i = 0; i < count; i++) {
      const y = 1 - ((i + 0.5) / count) * 1.68
      const r = Math.sqrt(1 - y * y)
      const a = i * 2.39996 + rnd() * 0.5
      const n = V(Math.cos(a) * r, y, Math.sin(a) * r)
      // Organik, asimetrik kubbe: yumuşak loblar + hafif basıklık
      const lump = 1 + 0.11 * Math.sin(3 * a + 2 * y) + 0.07 * Math.cos(5 * y + a) + (rnd() - 0.5) * 0.14
      const pos = V(n.x * 3.05, n.y * 2.15, n.z * 2.65).multiplyScalar(shell * lump).add(HEAD)
      pos.x += n.y * 0.25
      const normal = n.clone().add(V(rnd() - 0.5, rnd() - 0.3, rnd() - 0.5).multiplyScalar(0.7)).normalize()
      const color = new THREE.Color(inner ? '#7a2a50' : TINTS[Math.floor(rnd() * TINTS.length)])
      color.offsetHSL((rnd() - 0.5) * 0.02, 0, (rnd() - 0.5) * 0.07)
      florets.push({
        pos, normal, color,
        size: 0.48 + rnd() * 0.3,
        spin: rnd() * Math.PI,
        cup: 0.08 + rnd() * 0.38,
        delay: (1 - y) * 0.7 + rnd() * 0.6,
        drift: n.clone().multiplyScalar(2 + rnd() * 4).add(V(0, rnd() * 2, 0)),
        phrase: (i * 7) % phraseCount,
      })
    }
  }
  return florets
}

// Her kelime için: açık hedef, tomurcuk hedefi, yazı yönü, yüzey normali, renk, geliş zamanı
export function buildWords(florets, phraseCount) {
  const words = []
  const Z = V(0, 0, 1), X = V(1, 0, 0)
  const rnd = Math.random
  const jitter = (s) => V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(s)
  const add = (open, closed, dir, normal, color, delay, size, floret, phrase) =>
    words.push({ open, closed, dir, normal, color, delay, size, floret,
      phrase: phrase ?? Math.floor(rnd() * phraseCount) })

  florets.forEach((f, fi) => {
    const face = new THREE.Quaternion().setFromUnitVectors(Z, f.normal)
    const delay = 2 + f.delay * 2.6
    const budCenter = f.pos.clone().sub(HEAD).multiplyScalar(0.42).add(HEAD)
    for (let k = 0; k < 4; k++) {
      const spin = new THREE.Quaternion().setFromAxisAngle(Z, f.spin + (k * Math.PI) / 2)
      const turn = (angle) => face.clone().multiply(spin)
        .multiply(new THREE.Quaternion().setFromAxisAngle(X, angle))
      const qOpen = turn(f.cup + (k % 2) * 0.12), qClosed = turn(1.4)
      for (let i = 0; i < 52; i++) {
        const edge = i < 14 // kenar çizgisi taç yaprağın formunu belli eder
        const v = edge ? 0.2 + (i / 14) * 0.8 : 0.08 + Math.sqrt(rnd()) * 0.88
        const s = edge ? (i % 2 ? 0.92 : -0.92) : rnd() * 1.7 - 0.85
        const x = s * 0.54 * Math.sin(Math.PI * (0.03 + 0.96 * v ** 0.9)) ** 0.65
        const local = V(x, v, x * x * 0.7 + v * v * 0.2)
        const open = local.clone().multiplyScalar(f.size * 1.12).applyQuaternion(qOpen).add(f.pos)
        const closed = local.multiplyScalar(f.size * 0.55).applyQuaternion(qClosed).add(budCenter)
        const color = f.color.clone().multiplyScalar(0.35 + v * 0.85)
        if (edge || v > 0.82) color.lerp(new THREE.Color('#fff0e6'), 0.3)
        add(open, closed, V(s * 0.45, 1, v * 0.4).normalize().applyQuaternion(qOpen),
          V(0, 0, 1).applyQuaternion(qOpen), color, delay + rnd() * 1.6,
          0.2 + rnd() * 0.1, fi, i % 4 === 0 ? f.phrase : undefined)
      }
    }
  })

  const green = (p, dir, normal, delay, size = 0.26) =>
    add(p, p, dir.normalize(), normal.normalize(),
      new THREE.Color(rnd() < 0.2 ? '#b7d6a4' : '#4f9468').multiplyScalar(0.6 + rnd() * 0.6), delay, size, -1)
  for (let i = 0; i < 1500; i++) {
    const t = i / 1500
    const out = jitter(1).setY(0).normalize()
    green(stemCurve.getPoint(t).addScaledVector(out, 0.14), stemCurve.getTangent(t), out, t * 2.2)
  }
  for (const [t, yaw, len] of [[0.5, 0.15, 3.8], [0.6, 3.05, 3.4], [0.72, 1.25, 2.6]]) {
    const root = stemCurve.getPoint(t)
    const dir = V(Math.cos(yaw), 0.15, Math.sin(yaw)).normalize()
    const side = V(0, 1, 0).cross(dir).normalize()
    const up = dir.clone().cross(side).normalize()
    for (let i = 0; i < 750; i++) {
      const u = rnd()
      const rib = i % 5 === 0
      const s = rib ? 0 : rnd() * 2 - 1
      const p = root.clone().addScaledVector(dir, u * len)
        .addScaledVector(side, s * len * 0.3 * Math.sin(Math.PI * u) ** 0.8)
      p.y += s * s * 0.35 - u * u * 0.7
      green(p, dir.clone().addScaledVector(side, rib ? 0 : Math.sign(s) * 0.8), up.clone(), t * 2.2 + u, 0.24)
    }
  }
  // Çiçeğin etrafında serbest süzülen ifadeler
  for (let i = 0; i < 420; i++) {
    const p = V(0, 0, 0).randomDirection().multiplyScalar(4.5 + rnd() * 6).add(HEAD)
    add(p, p, V(0, 1, 0), V(0, 0, 0), new THREE.Color('#d98aab').multiplyScalar(0.3 + rnd() * 0.6),
      rnd() * 2, 0.35 + rnd() * 0.35, -1)
  }
  return words
}
