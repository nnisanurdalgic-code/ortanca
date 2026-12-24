import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { buildHydrangea, buildWords, HEAD } from '../utils/hydrangeaCoordinates.js'
import { createWordMesh } from '../shaders/wordShaders.js'

export default function HydrangeaScene({ phrases, action, onPick }) {
  const host = useRef(null)
  const actionRef = useRef(action)
  actionRef.current = action
  const [error, setError] = useState('')
  const [epoch, setEpoch] = useState(0)

  useEffect(() => {
    const el = host.current
    let dead = false
    let cleanup = () => {}
    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
    } catch {
      setError('Bu tarayıcıda WebGL açılamadı. Donanım hızlandırmayı açıp sayfayı yenileyin.')
      return
    }
    const fontsReady = Promise.race([
      document.fonts?.ready ?? Promise.resolve(),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ])

    fontsReady.then(() => {
      if (dead) return
      const ratio = Math.min(devicePixelRatio, 1.75)
      renderer.setPixelRatio(ratio)
      el.appendChild(renderer.domElement)
      const scene = new THREE.Scene()
      scene.background = new THREE.Color('#07050a')
      const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
      const controls = new OrbitControls(camera, renderer.domElement)
      controls.enableDamping = true
      controls.enablePan = false
      controls.minDistance = 8
      controls.maxDistance = 40
      controls.target.set(0, -0.7, 0)
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches

      const florets = buildHydrangea(phrases.length)
      const words = createWordMesh(buildWords(florets, phrases.length), phrases)
      const u = words.material.uniforms
      scene.add(words)

      const composer = new EffectComposer(renderer)
      composer.addPass(new RenderPass(scene, camera))
      const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.38, 0.55, 0.3)
      composer.addPass(bloom)
      composer.addPass(new OutputPass())

      let fitted = false
      const resize = () => {
        const { clientWidth: w, clientHeight: h } = el
        renderer.setSize(w, h)
        composer.setPixelRatio(ratio)
        composer.setSize(w, h)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        if (!fitted) {
          const d = Math.min(36, Math.max(17, 13 / camera.aspect))
          camera.position.set(d * 0.22, -d * 0.2, d * 0.95)
        }
        fitted = true
      }
      resize()
      addEventListener('resize', resize)

      const ray = new THREE.Raycaster()
      const pointer = new THREE.Vector2()
      let down = [0, 0]
      let hover = null
      const point = new THREE.Vector3()
      const pick = (e) => {
        if (e.buttons || u.uAge.value < 11) return
        const box = renderer.domElement.getBoundingClientRect()
        pointer.set(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1)
        ray.setFromCamera(pointer, camera)
        let next = -9, near = Infinity
        florets.forEach((f, i) => {
          if (ray.ray.distanceSqToPoint(f.pos) > 0.3) return
          const d = point.copy(f.pos).distanceTo(camera.position)
          if (d < near) { near = d; next = i }
        })
        if (next === u.uHover.value) return
        u.uHover.value = next
        onPick(next < 0 ? null : phrases[florets[next].phrase])
      }
      const press = (e) => (down = [e.clientX, e.clientY])
      const release = (e) => Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6 && pick(e)
      renderer.domElement.addEventListener('pointermove', pick)
      renderer.domElement.addEventListener('pointerdown', press)
      renderer.domElement.addEventListener('pointerup', release)

      const lost = (e) => { e.preventDefault(); setError('Grafik bağlantısı koptu, geri gelmesi bekleniyor…') }
      const restored = () => { setError(''); setEpoch((n) => n + 1) }
      renderer.domElement.addEventListener('webglcontextlost', lost)
      renderer.domElement.addEventListener('webglcontextrestored', restored)

      const clock = new THREE.Clock()
      let seen = null
      let start = 0
      let scattered = -99
      renderer.setAnimationLoop(() => {
        const t = clock.getElapsedTime()
        const { type, id } = actionRef.current
        if (id !== seen) {
          seen = id
          if (type === 'replay') { start = t; scattered = -99; u.uHover.value = -9 } else scattered = t
        }
        const age = t - scattered
        u.uScatter.value = age < 6 ? THREE.MathUtils.smoothstep(Math.sin((Math.PI * age) / 6), 0, 1) : 0
        u.uAge.value = calm ? 99 : t - start
        u.uTime.value = calm ? 0 : t
        controls.autoRotate = !calm
        controls.autoRotateSpeed = 0.6
        controls.update()
        composer.render()
      })

      cleanup = () => {
        renderer.setAnimationLoop(null)
        removeEventListener('resize', resize)
        renderer.domElement.removeEventListener('webglcontextlost', lost)
        controls.dispose()
        words.geometry.dispose()
        u.uAtlas.value.dispose()
        words.material.dispose()
        bloom.dispose()
        composer.dispose()
        renderer.domElement.remove()
      }
    }).catch((e) => {
      console.error(e)
      setError('Sahne kurulamadı. Sayfayı yenileyin.')
    })

    return () => { dead = true; cleanup(); renderer.dispose() }
  }, [epoch, phrases, onPick])

  // Context geri gelebilsin diye canvas hata sırasında DOM'da kalır
  return (
    <>
      <div ref={host} className="scene" />
      {error && <p className="fallback" role="alert">{error}</p>}
    </>
  )
}
