import type { Object3D } from 'three'

export type ModelKind = 'points' | 'mesh' | 'scene'

export interface ModelStats {
  vertices: number
  faces: number
  objects: number
}

export interface LoadedModel {
  fileName: string
  fileSize: number
  kind: ModelKind
  object: Object3D
  pointSize: number
  stats: ModelStats
}
