import { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import * as THREE from 'three'
import World from './World'
import Overlay from './ui/Overlay'
import { REEL, CODE, SCENE_H } from './night/tod'
import { CodeEditor } from './night/CodeEditor'
import { ReelOverlay } from './night/Reel'

// Auto-detect mobile devices for smooth 60fps performance unless ?q= is explicitly forced
const params = new URLSearchParams(window.location.search)
const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth <= 820
const IS_PORTRAIT = window.innerHeight > window.innerWidth
const quality = params.get('q') || (IS_MOBILE ? 'mobile' : 'high')
const RENDER_EXPORT = params.has('render')

export default function App() {
  const maxDpr = quality === 'mobile' || quality === 'low' ? 1.25 : 1.5
  return (
    <>
      <div
        style={
          CODE
            ? { position: 'fixed', left: 0, top: 0, width: '100%', height: SCENE_H }
            : { position: 'fixed', inset: 0, width: '100%', height: '100dvh', touchAction: 'none' }
        }
      >
        <Canvas
          frameloop={RENDER_EXPORT ? 'never' : 'always'}
          shadows={quality !== 'mobile'}
          dpr={[1, maxDpr]}
          gl={{
            preserveDrawingBuffer: RENDER_EXPORT,
            antialias: quality !== 'mobile',
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
          }}
          onCreated={({ gl }) => {
            gl.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault(), false)
          }}
          camera={{ fov: CODE ? 48 : IS_PORTRAIT ? 60 : 54, near: 0.22, far: 900, position: [26, 46, 118] }}
        >
          <Suspense fallback={null}>
            <World quality={quality} />
          </Suspense>
        </Canvas>
      </div>
      {CODE && <><style>{'html,body,#root{background:#000 !important}'}</style><CodeEditor /></>}
      {REEL ? <ReelOverlay /> : <Overlay />}
    </>
  )
}
