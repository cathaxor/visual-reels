import { useMemo } from 'react'
import { useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { rng, heightAt, PATH } from '../world/terrain'
import { windUniforms, windGLSL } from '../shaders/wind'
import { FOG } from '../world/Landscape'
import { tod } from './tod'
import ATLAS from './night-atlas.json'

// kinds: [closed image, open image, size (m), glow at night, share]
const KINDS = [
  ['moon_bud', 'moon_open_a', 0.3, 2.3, 0.16],
  ['moon_bud', 'moon_open_b', 0.3, 2.3, 0.14],
  ['brahma_bud', 'brahma_open', 0.36, 2.0, 0.15],
  ['biolum', 'biolum', 0.38, 6.5, 0.17],
  ['raat_ki_rani', 'raat_ki_rani', 0.42, 1.7, 0.2],
  ['leaves', 'leaves', 0.42, 0.0, 0.18],
]

/** night garden flowers anchored on curved 3D green stems so every bloom grows naturally from the meadow */
export default function NightFlowers({ count = 520, from = 0.185, to = 0.4 }) {
  const tex = useLoader(THREE.TextureLoader, './night/night-atlas.webp')
  const { flowers, stems } = useMemo(() => {
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    const R = rng(91)
    const g = new THREE.InstancedBufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0]), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2))
    g.setIndex([0, 1, 2, 0, 2, 3])

    const SEG = 6, sPos = [], sIdx = []
    for (let i = 0; i <= SEG; i++) { const k = i / SEG; sPos.push(-0.5, k, 0, 0.5, k, 0) }
    for (let i = 0; i < SEG; i++) sIdx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    const sg = new THREE.InstancedBufferGeometry()
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sPos, 3))
    sg.setIndex(sIdx)

    const iPos = new Float32Array(count * 4), iA = new Float32Array(count * 4), iB = new Float32Array(count * 4), iK = new Float32Array(count * 4)
    const stemRoots = [], stemSpecs = []
    const a = new THREE.Vector3(), b = new THREE.Vector3()
    const cum = []; let acc = 0; for (const k of KINDS) { acc += k[4]; cum.push(acc) }
    const rect = (n) => { const r = ATLAS[n]; return [r.u0, 1 - r.v1, r.u1 - r.u0, r.v1 - r.v0] }

    for (let i = 0; i < count; i++) {
      const pick = R() * acc; let k = 0; while (cum[k] < pick) k++
      const [closed, open, size, glow] = KINDS[k]
      const u = from + R() * (to - from)
      PATH.getPointAt(u, a); PATH.getTangentAt(u, b)
      const side = (R() < 0.5 ? -1 : 1) * (0.5 + Math.pow(R(), 1.7) * 5.5)
      const x = a.x - b.z * side + (R() - 0.5) * 0.4, z = a.z + b.x * side + (R() - 0.5) * 0.4
      const leaves = closed === 'leaves'
      const groundY = heightAt(x, z)
      const h = leaves ? 0.04 + R() * 0.14 : 0.24 + R() * 0.46
      const s = size * (0.75 + R() * 0.5)
      iPos.set([x, groundY + h, z, s], i * 4)
      iA.set(rect(closed), i * 4); iB.set(rect(open), i * 4)
      iK.set([glow, R(), ATLAS[closed].aspect, ATLAS[open].aspect], i * 4)

      if (!leaves) {
        stemRoots.push(x, groundY - 0.03, z, R())
        stemSpecs.push(h + s * 0.06, 0.01 + R() * 0.005, (R() - 0.5) * 0.07, 0.8 + R() * 0.3)
      }
    }

    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(iPos, 4))
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(iA, 4))
    g.setAttribute('iB', new THREE.InstancedBufferAttribute(iB, 4))
    g.setAttribute('iK', new THREE.InstancedBufferAttribute(iK, 4))
    g.instanceCount = count

    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { ...windUniforms, uMap: { value: tex }, uNight: tod.uNight, uDusk: tod.uDusk, uBloomT: tod.uBloomT },
      vertexShader: /* glsl */ `${windGLSL}
        uniform float uNight, uBloomT;
        attribute vec4 iPos, iA, iB, iK;
        varying vec2 vA, vB; varying float vOpen, vGlow, vLight;
        void main(){
          float o = smoothstep(0.0, 1.6, uBloomT - iK.y * 2.2);
          vOpen = o; vGlow = iK.x;
          float asp = mix(iK.z, iK.w, o);
          float s = iPos.w * mix(0.8, 1.0, o);
          vec3 root = iPos.xyz;
          vec3 toCam = cameraPosition - root; toCam.y = 0.0; toCam = normalize(toCam);
          vec3 right = vec3(toCam.z, 0.0, -toCam.x);
          vec3 p = root + right * position.x * s * asp + vec3(0.0, position.y * s - s * 0.5, 0.0);
          p.xz += windAt(root.xz, 0.65 + position.y * 0.35, 0.12, uTime);
          vA = vec2(iA.x + uv.x * iA.z, iA.y + uv.y * iA.w);
          vB = vec2(iB.x + uv.x * iB.z, iB.y + uv.y * iB.w);
          vLight = 1.0;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uMap; uniform float uNight, uDusk;
        varying vec2 vA, vB; varying float vOpen, vGlow, vLight;
        void main(){
          vec4 ca = texture2D(uMap, vA), cb = texture2D(uMap, vB);
          vec4 c = mix(ca, cb, vOpen);
          if (c.a < 0.03) discard;
          vec3 col = c.rgb * mix(1.0, 0.8, uDusk);
          col *= 1.0 + uNight * vGlow * (0.35 + 0.65 * vOpen);
          gl_FragColor = vec4(col, c.a);
        }`,
    })
    const o = new THREE.Mesh(g, m)
    o.frustumCulled = false

    sg.setAttribute('aRoot', new THREE.InstancedBufferAttribute(new Float32Array(stemRoots), 4))
    sg.setAttribute('aSpec', new THREE.InstancedBufferAttribute(new Float32Array(stemSpecs), 4))
    sg.instanceCount = stemRoots.length / 4

    const smat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: { ...windUniforms, uNight: tod.uNight, uDusk: tod.uDusk, uFog: { value: FOG.color } },
      vertexShader: /* glsl */ `${windGLSL}
        attribute vec4 aRoot, aSpec;
        varying float vK, vTint, vDepth;
        void main(){
          float k = position.y;
          float h = aSpec.x, wdt = aSpec.y * mix(1.15, 0.6, k);
          vec3 root = aRoot.xyz;
          vec3 toCam = cameraPosition - root; toCam.y = 0.0; toCam = normalize(toCam);
          vec3 right = vec3(toCam.z, 0.0, -toCam.x);
          float bow = sin(k * 3.14159) * aSpec.z;
          vec3 p = root + right * (position.x * wdt + bow) + vec3(0.0, k * h, 0.0) - toCam * 0.035;
          p.xz += windAt(root.xz, k * 0.65, 0.12, uTime);
          vK = k; vTint = aSpec.w;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          vDepth = -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uNight, uDusk; uniform vec3 uFog;
        varying float vK, vTint, vDepth;
        void main(){
          vec3 baseCol = mix(vec3(0.05, 0.14, 0.04), vec3(0.16, 0.38, 0.12), smoothstep(0.0, 0.85, vK)) * vTint;
          vec3 day = baseCol * mix(1.0, 0.78, uDusk);
          vec3 night = baseCol * vec3(0.45, 0.78, 0.96) * 0.45;
          vec3 col = mix(day, night, uNight);
          col = mix(col, uFog, smoothstep(18.0, 230.0, vDepth) * (1.0 - uNight * 0.6));
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
    const so = new THREE.Mesh(sg, smat)
    so.frustumCulled = false

    return { flowers: o, stems: so }
  }, [tex, count, from, to])

  return (
    <>
      <primitive object={stems} />
      <primitive object={flowers} />
    </>
  )
}
