import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls as OrbitControlsImpl } from 'three/addons/controls/OrbitControls.js'
import type { LoadedModel } from './types'

interface SceneContentProps {
  model: LoadedModel
  pointScale: number
  resetSignal: number
}

function FrameModel({
  model,
  resetSignal,
  controls,
}: {
  model: LoadedModel
  resetSignal: number
  controls: React.RefObject<OrbitControlsImpl | null>
}) {
  const { camera, invalidate, size } = useThree()

  useLayoutEffect(() => {
    const box = new THREE.Box3().setFromObject(model.object)
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    const radius = Math.max(sphere.radius, 0.001)
    const perspective = camera as THREE.PerspectiveCamera
    const verticalFov = THREE.MathUtils.degToRad(perspective.fov)
    const fitHeightDistance = radius / Math.sin(verticalFov / 2)
    const fitWidthDistance =
      radius / Math.sin(Math.atan(Math.tan(verticalFov / 2) * perspective.aspect))
    const distance = Math.max(fitHeightDistance, fitWidthDistance) * 1.08
    const direction = new THREE.Vector3(1, 0.72, 1).normalize()

    camera.position.copy(direction.multiplyScalar(distance))
    perspective.near = Math.max(distance / 1000, 0.0001)
    perspective.far = Math.max(distance * 100, 100)
    perspective.updateProjectionMatrix()

    if (controls.current) {
      controls.current.target.set(0, 0, 0)
      controls.current.minDistance = radius * 0.03
      controls.current.maxDistance = radius * 40
      controls.current.update()
      controls.current.saveState()
    }
    invalidate()
  }, [camera, controls, invalidate, model, resetSignal, size])

  return null
}

function TouchControls({
  controls,
}: {
  controls: React.RefObject<OrbitControlsImpl | null>
}) {
  const { camera, gl, invalidate } = useThree()

  useEffect(() => {
    const nextControls = new OrbitControlsImpl(camera, gl.domElement)
    const requestRender = () => invalidate()
    nextControls.enableDamping = true
    nextControls.dampingFactor = 0.075
    nextControls.rotateSpeed = 0.62
    nextControls.panSpeed = 0.72
    nextControls.zoomSpeed = 0.82
    nextControls.screenSpacePanning = true
    nextControls.zoomToCursor = true
    nextControls.touches.ONE = THREE.TOUCH.ROTATE
    nextControls.touches.TWO = THREE.TOUCH.DOLLY_PAN
    nextControls.addEventListener('change', requestRender)
    controls.current = nextControls
    invalidate()

    return () => {
      nextControls.removeEventListener('change', requestRender)
      nextControls.dispose()
      controls.current = null
    }
  }, [camera, controls, gl, invalidate])

  useFrame(() => controls.current?.update())
  return null
}

function SceneContent({ model, pointScale, resetSignal }: SceneContentProps) {
  const controls = useRef<OrbitControlsImpl>(null)
  const invalidate = useThree((state) => state.invalidate)

  useEffect(() => {
    model.object.traverse((child) => {
      if (!(child instanceof THREE.Points)) return
      const materials = Array.isArray(child.material)
        ? child.material
        : [child.material]
      materials.forEach((material) => {
        if (material instanceof THREE.PointsMaterial) {
          material.size = model.pointSize * pointScale
          material.needsUpdate = true
        }
      })
    })
    invalidate()
  }, [invalidate, model, pointScale])

  return (
    <>
      <hemisphereLight intensity={0.9} color="#fffdf7" groundColor="#34352f" />
      <directionalLight position={[4, 7, 5]} intensity={1.15} />
      <primitive object={model.object} />
      <TouchControls controls={controls} />
      <FrameModel
        model={model}
        resetSignal={resetSignal}
        controls={controls}
      />
    </>
  )
}

interface ViewerProps {
  background: string
  model: LoadedModel
  pointScale: number
  resetSignal: number
}

export function Viewer({
  background,
  model,
  pointScale,
  resetSignal,
}: ViewerProps) {
  return (
    <Canvas
      className="viewer-canvas"
      camera={{ fov: 44, near: 0.001, far: 10000 }}
      dpr={[1, 1.75]}
      frameloop="demand"
      gl={{
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      }}
      onCreated={({ gl }) => {
        gl.setClearColor(background)
        gl.outputColorSpace = THREE.SRGBColorSpace
      }}
    >
      <color attach="background" args={[background]} />
      <SceneContent
        model={model}
        pointScale={pointScale}
        resetSignal={resetSignal}
      />
    </Canvas>
  )
}
