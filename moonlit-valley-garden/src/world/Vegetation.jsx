import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { heightAt, rng, PATH } from './terrain'
import { tod } from '../night/tod'

const colorize = (g, color, vary, R) => {
  const n = g.attributes.position.count, c = new Float32Array(n * 3), base = new THREE.Color(color)
  for (let i = 0; i < n; i++) {
    const k = 0.85 + (R() - 0.5) * vary + g.attributes.position.getY(i) * 0.04
    c.set([base.r * k, base.g * k, base.b * k], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3))
  return g
}

/** positions beside the path, alternating sides, plus a few on the hills */
function besidePath(count, minOff, maxOff, seed, t0 = 0.02, t1 = 0.98) {
  const R = rng(seed), out = []
  for (let i = 0; i < count; i++) {
    const t = t0 + (t1 - t0) * ((i + R() * 0.8) / count)
    const p = PATH.getPointAt(t), tan = PATH.getTangentAt(t)
    const side = (i % 2 ? 1 : -1) * (minOff + R() * (maxOff - minOff))
    const x = p.x - tan.z * side, z = p.z + tan.x * side
    out.push({ x, z, y: heightAt(x, z), r: R(), s: R() })
  }
  return out
}

export const BUSH_SPOTS = [
  ...besidePath(24, 4.4, 11.5, 91, 0.14, 0.36),
  ...besidePath(22, 5.5, 14.0, 92, 0.02, 0.98),
]

/* ---------------------------------------------------------------- trees */
const TREE_GREENS = ['#367d2e', '#468f36', '#2a6c34', '#529942']
const BLOSSOM = ['#f6b5cc', '#fbd3e0', '#fff0f6', '#f2a0c0']

function makeTree(seed) {
  const R = rng(seed)
  const blossom = R() < 0.38
  const h = 4.6 + R() * 3.2
  const trunkParts = []
  const t = new THREE.CylinderGeometry(0.14, 0.32, h * 0.62, 8, 4)
  t.translate(0, h * 0.31, 0)
  trunkParts.push(colorize(t, '#5e3f2a', 0.2, R))
  for (let i = 0; i < 5; i++) {
    const b = new THREE.CylinderGeometry(0.05, 0.11, h * 0.42, 6)
    b.translate(0, h * 0.21, 0)
    b.rotateZ(0.55 + R() * 0.35)
    b.rotateY((i / 5) * Math.PI * 2 + R() * 0.5)
    b.translate(0, h * 0.46, 0)
    trunkParts.push(colorize(b, '#5e3f2a', 0.2, R))
  }
  const canopy = []
  const n = 10 + Math.floor(R() * 5)
  for (let i = 0; i < n; i++) {
    const r = 0.95 + R() * 1.15
    const g = new THREE.IcosahedronGeometry(r, 2)
    const a = R() * Math.PI * 2, d = R() * 1.7
    g.translate(Math.cos(a) * d, h * 0.64 + R() * 1.85 + (1 - d / 1.7) * 0.85, Math.sin(a) * d)
    const pal = blossom ? BLOSSOM : TREE_GREENS
    canopy.push(colorize(g, pal[Math.floor(R() * pal.length)], 0.22, R))
  }
  return { trunk: mergeGeometries(trunkParts), canopy: mergeGeometries(canopy), blossom }
}

const DAY_TINT = new THREE.Color('#ffffff')
const DUSK_TINT = new THREE.Color('#e8b298')
const NIGHT_TINT = new THREE.Color('#4d5f88')
const TMP_TINT = new THREE.Color()

export function Trees() {
  const trees = useMemo(() => {
    const spots = [
      // Scenic framing trees right along the reel valley stretch (clear of camera corridor)
      ...besidePath(16, 8.2, 17.5, 17, 0.14, 0.38),
      // Mid-valley and hillside woodland trees
      ...besidePath(18, 15, 28, 5, 0.04, 0.96),
      ...besidePath(12, 28, 52, 6, 0.04, 0.96),
    ]
    return spots.map((s, i) => ({ ...s, ...makeTree(100 + i), scale: 0.88 + s.s * 0.52 }))
  }, [])
  const canopyRefs = useRef([])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: false }), [])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    TMP_TINT.copy(DAY_TINT).lerp(DUSK_TINT, tod.uDusk.value * 0.65).lerp(NIGHT_TINT, tod.uNight.value * 0.82)
    mat.color.copy(TMP_TINT)
    canopyRefs.current.forEach((m, i) => {
      if (!m) return
      m.rotation.z = Math.sin(t * 0.6 + i) * 0.018 + Math.sin(t * 1.3 + i * 2) * 0.006
      m.rotation.x = Math.sin(t * 0.45 + i * 1.7) * 0.014
    })
  })

  return trees.map((t, i) => (
    <group key={i} position={[t.x, t.y - 0.15, t.z]} rotation-y={t.r * 6.28} scale={t.scale}>
      <mesh geometry={t.trunk} material={mat} castShadow receiveShadow />
      <mesh ref={(r) => (canopyRefs.current[i] = r)} geometry={t.canopy} material={mat} castShadow receiveShadow />
    </group>
  ))
}

/* ---------------------------------------------------------------- bushes (flowering shrubs framing the path) */
export function Bushes() {
  const geo = useMemo(() => {
    const R = rng(44), parts = []
    BUSH_SPOTS.forEach((b) => {
      const n = 5 + Math.floor(R() * 4), s = 0.7 + b.s * 0.65
      for (let i = 0; i < n; i++) {
        const g = new THREE.IcosahedronGeometry((0.45 + R() * 0.38) * s, 1)
        g.scale(1, 0.8, 1)
        g.translate(b.x + (R() - 0.5) * 1.2 * s, b.y + 0.32 * s + R() * 0.38 * s, b.z + (R() - 0.5) * 1.2 * s)
        parts.push(colorize(g, R() < 0.5 ? '#2d742c' : '#3b8633', 0.25, R))
      }
      for (let i = 0; i < 8; i++) {
        const g = new THREE.IcosahedronGeometry(0.06 * s, 0)
        g.translate(b.x + (R() - 0.5) * 1.3 * s, b.y + 0.68 * s + R() * 0.34 * s, b.z + (R() - 0.5) * 1.3 * s)
        parts.push(colorize(g, ['#ffffff', '#ffd3e4', '#ffe14a'][i % 3], 0.1, R))
      }
    })
    return mergeGeometries(parts)
  }, [])
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), [])
  useFrame(() => {
    TMP_TINT.copy(DAY_TINT).lerp(DUSK_TINT, tod.uDusk.value * 0.6).lerp(NIGHT_TINT, tod.uNight.value * 0.8)
    mat.color.copy(TMP_TINT)
  })
  return <mesh geometry={geo} material={mat} castShadow receiveShadow />
}
