import {
  Box,
  Expand,
  FileBox,
  FolderOpen,
  Minus,
  Plus,
  RefreshCcw,
  SunMedium,
  X,
} from 'lucide-react'
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from 'react'
import { Viewer } from './Viewer'
import {
  disposeModel,
  isSupportedFile,
  loadModelFile,
  SUPPORTED_EXTENSIONS,
} from './model-loader'
import type { LoadedModel } from './types'

const BACKGROUNDS = ['#11110f', '#ecebe5', '#0b1018']

function formatNumber(value: number) {
  return new Intl.NumberFormat('en-US', { notation: 'compact' }).format(value)
}

function formatBytes(bytes: number) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

function IconButton({
  label,
  children,
  onClick,
}: {
  label: string
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <button className="icon-button" type="button" aria-label={label} onClick={onClick}>
      {children}
    </button>
  )
}

export default function App() {
  const fileInput = useRef<HTMLInputElement>(null)
  const currentModel = useRef<LoadedModel | null>(null)
  const [model, setModel] = useState<LoadedModel | null>(null)
  const [loading, setLoading] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [pointScale, setPointScale] = useState(1)
  const [resetSignal, setResetSignal] = useState(0)
  const [backgroundIndex, setBackgroundIndex] = useState(0)
  const [showGestureHint, setShowGestureHint] = useState(true)

  const openPicker = useCallback(() => fileInput.current?.click(), [])

  const openFile = useCallback(async (file: File) => {
    if (!isSupportedFile(file.name)) {
      setError('Use a PLY, GLB, GLTF, OBJ, or STL file.')
      return
    }

    setError('')
    setLoading(true)
    try {
      const loaded = await loadModelFile(file)
      disposeModel(currentModel.current)
      currentModel.current = loaded
      setModel(loaded)
      setPointScale(1)
      setResetSignal((value) => value + 1)
      setShowGestureHint(true)
    } catch (reason) {
      const message =
        reason instanceof Error ? reason.message : 'This model could not be opened.'
      setError(
        message.includes('fetch')
          ? 'This GLTF references other files. Try an embedded GLTF or GLB.'
          : message,
      )
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!model || !showGestureHint) return
    const timeout = window.setTimeout(() => setShowGestureHint(false), 5200)
    return () => window.clearTimeout(timeout)
  }, [model, showGestureHint])

  useEffect(() => {
    return () => disposeModel(currentModel.current)
  }, [])

  const onFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (file) void openFile(file)
    event.target.value = ''
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) void openFile(file)
  }

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen()
    } else {
      await document.documentElement.requestFullscreen()
    }
  }

  const clearModel = () => {
    disposeModel(currentModel.current)
    currentModel.current = null
    setModel(null)
    setError('')
  }

  return (
    <main
      className={`app-shell${dragging ? ' is-dragging' : ''}`}
      onDragEnter={(event) => {
        event.preventDefault()
        setDragging(true)
      }}
      onDragOver={(event) => event.preventDefault()}
      onDragLeave={(event) => {
        if (event.currentTarget === event.target) setDragging(false)
      }}
      onDrop={onDrop}
    >
      <input
        ref={fileInput}
        className="visually-hidden"
        type="file"
        accept={SUPPORTED_EXTENSIONS.map((extension) => `.${extension}`).join(',')}
        onChange={onFileChange}
      />

      {model && (
        <Viewer
          background={BACKGROUNDS[backgroundIndex]}
          model={model}
          pointScale={pointScale}
          resetSignal={resetSignal}
        />
      )}

      <header className="topbar">
        <button className="brand" type="button" onClick={clearModel} aria-label="Model View home">
          <span className="brand-mark">
            <Box size={19} strokeWidth={2.2} />
          </span>
          <span>Model View</span>
        </button>

        {model && (
          <button className="file-pill" type="button" onClick={openPicker}>
            <FileBox size={16} />
            <span>{model.fileName}</span>
          </button>
        )}
      </header>

      {!model && (
        <section className="empty-state" aria-busy={loading}>
          <div className="empty-icon">
            <Box size={36} strokeWidth={1.55} />
          </div>
          <div className="empty-copy">
            <h1>View it from every angle.</h1>
            <p>Open a 3D file directly on your device. Nothing gets uploaded.</p>
          </div>
          <button className="primary-button" type="button" onClick={openPicker} disabled={loading}>
            <FolderOpen size={19} />
            <span>{loading ? 'Opening…' : 'Open a model'}</span>
          </button>
          <p className="formats">PLY · GLB · GLTF · OBJ · STL</p>
        </section>
      )}

      {dragging && (
        <div className="drop-overlay">
          <FolderOpen size={32} />
          <strong>Drop to open</strong>
        </div>
      )}

      {model && (
        <>
          <aside className="model-stats">
            <span>{model.kind === 'points' ? 'Point cloud' : '3D model'}</span>
            <span className="stat-separator" />
            <span className="numeric">
              {model.kind === 'points'
                ? `${formatNumber(model.stats.vertices)} points`
                : model.stats.faces > 0
                  ? `${formatNumber(model.stats.faces)} triangles`
                  : `${formatNumber(model.stats.vertices)} vertices`}
            </span>
            <span className="stat-separator" />
            <span className="numeric">{formatBytes(model.fileSize)}</span>
          </aside>

          {showGestureHint && (
            <div className="gesture-hint" role="status">
              <span><b>1 finger</b> rotate</span>
              <span><b>2 fingers</b> move + zoom</span>
            </div>
          )}

          <nav className="toolbar" aria-label="Viewer controls">
            <button className="open-button" type="button" onClick={openPicker}>
              <FolderOpen size={18} />
              <span>Open</span>
            </button>
            <span className="toolbar-divider" />
            <IconButton label="Reset view" onClick={() => setResetSignal((value) => value + 1)}>
              <RefreshCcw size={19} />
            </IconButton>

            {model.kind === 'points' && (
              <div className="point-control" aria-label="Point size">
                <Minus size={14} aria-hidden="true" />
                <input
                  aria-label="Point size"
                  type="range"
                  min="0.4"
                  max="3.2"
                  step="0.1"
                  value={pointScale}
                  onChange={(event) => setPointScale(Number(event.target.value))}
                />
                <Plus size={14} aria-hidden="true" />
              </div>
            )}

            <IconButton
              label="Change background"
              onClick={() =>
                setBackgroundIndex((value) => (value + 1) % BACKGROUNDS.length)
              }
            >
              <SunMedium size={20} />
            </IconButton>
            <IconButton label="Enter fullscreen" onClick={() => void toggleFullscreen()}>
              <Expand size={19} />
            </IconButton>
          </nav>
        </>
      )}

      {error && (
        <div className="error-toast" role="alert">
          <span>{error}</span>
          <button type="button" aria-label="Dismiss error" onClick={() => setError('')}>
            <X size={18} />
          </button>
        </div>
      )}
    </main>
  )
}
