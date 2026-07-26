import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { OBJLoader } from 'three/addons/loaders/OBJLoader.js'
import { PLYLoader } from 'three/addons/loaders/PLYLoader.js'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import type { LoadedModel, ModelKind, ModelStats } from './types'

export const SUPPORTED_EXTENSIONS = ['ply', 'glb', 'gltf', 'obj', 'stl'] as const

export function getExtension(fileName: string) {
  return fileName.split('.').pop()?.toLowerCase() ?? ''
}

export function isSupportedFile(fileName: string) {
  return SUPPORTED_EXTENSIONS.includes(
    getExtension(fileName) as (typeof SUPPORTED_EXTENSIONS)[number],
  )
}

function materialForGeometry(geometry: THREE.BufferGeometry, points = false) {
  const hasColors = geometry.hasAttribute('color')

  if (points) {
    return new THREE.PointsMaterial({
      color: hasColors ? 0xffffff : 0xd8ff5f,
      size: 0.01,
      sizeAttenuation: true,
      vertexColors: hasColors,
    })
  }

  return new THREE.MeshStandardMaterial({
    color: hasColors ? 0xffffff : 0xc9c9c2,
    metalness: 0.05,
    roughness: 0.72,
    side: THREE.DoubleSide,
    vertexColors: hasColors,
  })
}

function prepareGeometry(geometry: THREE.BufferGeometry) {
  geometry.computeBoundingBox()
  geometry.computeBoundingSphere()
  if (!geometry.hasAttribute('normal') && geometry.index) {
    geometry.computeVertexNormals()
  }
  return geometry
}

function makePlyObject(geometry: THREE.BufferGeometry) {
  prepareGeometry(geometry)
  const isPointCloud = geometry.index === null

  if (isPointCloud) {
    return {
      object: new THREE.Points(geometry, materialForGeometry(geometry, true)),
      kind: 'points' as const,
    }
  }

  return {
    object: new THREE.Mesh(geometry, materialForGeometry(geometry)),
    kind: 'mesh' as const,
  }
}

function makeStlObject(geometry: THREE.BufferGeometry) {
  prepareGeometry(geometry)
  return new THREE.Mesh(geometry, materialForGeometry(geometry))
}

function parseGlTf(data: ArrayBuffer) {
  return new Promise<THREE.Object3D>((resolve, reject) => {
    new GLTFLoader().parse(
      data,
      '',
      (gltf) => resolve(gltf.scene),
      (error) => reject(error),
    )
  })
}

function centerObject(object: THREE.Object3D) {
  object.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(object)
  if (box.isEmpty()) {
    throw new Error('This file does not contain visible geometry.')
  }

  const center = box.getCenter(new THREE.Vector3())
  object.position.sub(center)
  object.updateMatrixWorld(true)

  const centeredBox = new THREE.Box3().setFromObject(object)
  const sphere = centeredBox.getBoundingSphere(new THREE.Sphere())
  return Math.max(sphere.radius, 0.001)
}

function inspectObject(object: THREE.Object3D): ModelStats {
  const stats: ModelStats = { vertices: 0, faces: 0, objects: 0 }

  object.traverse((child) => {
    if (
      !(child instanceof THREE.Mesh) &&
      !(child instanceof THREE.Points) &&
      !(child instanceof THREE.Line)
    ) {
      return
    }

    stats.objects += 1
    const geometry = child.geometry
    const positions = geometry.getAttribute('position')
    stats.vertices += positions?.count ?? 0

    if (child instanceof THREE.Mesh) {
      stats.faces += geometry.index
        ? Math.floor(geometry.index.count / 3)
        : Math.floor((positions?.count ?? 0) / 3)
    }
  })

  return stats
}

export function improveSceneMaterials(object: THREE.Object3D) {
  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return
    child.castShadow = false
    child.receiveShadow = false
    const hasVertexColors = child.geometry.hasAttribute('color')

    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material]

    materials.forEach((material) => {
      if ('side' in material) material.side = THREE.DoubleSide

      if (material instanceof THREE.MeshStandardMaterial) {
        material.vertexColors = hasVertexColors

        const emissive = material.emissive
        const isNeutralEmission =
          Math.max(emissive.r, emissive.g, emissive.b) -
            Math.min(emissive.r, emissive.g, emissive.b) <
          0.01
        const isStrongEmission =
          Math.max(emissive.r, emissive.g, emissive.b) > 0.25

        // Some scanning pipelines export a strong, textureless white emission
        // alongside COLOR_0. It flattens the vertex color to nearly pure white.
        if (
          hasVertexColors &&
          !material.emissiveMap &&
          isNeutralEmission &&
          isStrongEmission
        ) {
          material.emissive.set(0x000000)
          material.emissiveIntensity = 0
        }

        material.needsUpdate = true
      }
    })
  })
}

export async function loadModelFile(file: File): Promise<LoadedModel> {
  const extension = getExtension(file.name)
  if (!isSupportedFile(file.name)) {
    throw new Error('Use a PLY, GLB, GLTF, OBJ, or STL file.')
  }

  const buffer = await file.arrayBuffer()
  let object: THREE.Object3D
  let kind: ModelKind

  switch (extension) {
    case 'ply': {
      const parsed = makePlyObject(new PLYLoader().parse(buffer))
      object = parsed.object
      kind = parsed.kind
      break
    }
    case 'stl':
      object = makeStlObject(new STLLoader().parse(buffer))
      kind = 'mesh'
      break
    case 'obj':
      object = new OBJLoader().parse(new TextDecoder().decode(buffer))
      kind = 'scene'
      break
    case 'glb':
    case 'gltf':
      object = await parseGlTf(buffer)
      kind = 'scene'
      break
    default:
      throw new Error('That file type is not supported yet.')
  }

  improveSceneMaterials(object)
  const radius = centerObject(object)

  return {
    fileName: file.name,
    fileSize: file.size,
    kind,
    object,
    pointSize: THREE.MathUtils.clamp(radius * 0.0045, 0.001, 1),
    stats: inspectObject(object),
  }
}

export function disposeModel(model: LoadedModel | null) {
  model?.object.traverse((child) => {
    if (
      !(child instanceof THREE.Mesh) &&
      !(child instanceof THREE.Points) &&
      !(child instanceof THREE.Line)
    ) {
      return
    }

    child.geometry.dispose()
    const materials = Array.isArray(child.material)
      ? child.material
      : [child.material]

    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) value.dispose()
      })
      material.dispose()
    })
  })
}
