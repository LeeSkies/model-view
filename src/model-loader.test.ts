import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import {
  getExtension,
  improveSceneMaterials,
  isSupportedFile,
} from './model-loader'

describe('model file detection', () => {
  it('accepts supported formats regardless of case', () => {
    expect(isSupportedFile('scan.PLY')).toBe(true)
    expect(isSupportedFile('scene.glb')).toBe(true)
    expect(isSupportedFile('mesh.OBJ')).toBe(true)
  })

  it('rejects unsupported or misleading names', () => {
    expect(isSupportedFile('photo.jpg')).toBe(false)
    expect(isSupportedFile('scan.ply.zip')).toBe(false)
    expect(isSupportedFile('no-extension')).toBe(false)
  })

  it('returns the final lowercase extension', () => {
    expect(getExtension('room.capture.PLY')).toBe('ply')
  })
})

describe('scene material preparation', () => {
  it('preserves vertex colors without a white emissive wash', () => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3),
    )
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute([0.5, 0.4, 0.3, 0.6, 0.5, 0.4, 0.7, 0.6, 0.5], 3),
    )
    const material = new THREE.MeshStandardMaterial({
      emissive: new THREE.Color(0.65, 0.65, 0.65),
      side: THREE.FrontSide,
      vertexColors: false,
    })
    const mesh = new THREE.Mesh(geometry, material)

    improveSceneMaterials(mesh)

    expect(material.vertexColors).toBe(true)
    expect(material.emissive.getHex()).toBe(0x000000)
    expect(material.emissiveIntensity).toBe(0)
    expect(material.side).toBe(THREE.DoubleSide)
  })

  it('keeps intentional textured emission', () => {
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      'color',
      new THREE.Float32BufferAttribute([0.5, 0.4, 0.3], 3),
    )
    const material = new THREE.MeshStandardMaterial({
      emissive: new THREE.Color(0.65, 0.65, 0.65),
      emissiveMap: new THREE.Texture(),
    })
    const mesh = new THREE.Mesh(geometry, material)

    improveSceneMaterials(mesh)

    expect(material.emissive.getHex()).not.toBe(0x000000)
    expect(material.emissiveIntensity).toBe(1)
  })
})
