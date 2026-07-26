import { describe, expect, it } from 'vitest'
import { getExtension, isSupportedFile } from './model-loader'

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
