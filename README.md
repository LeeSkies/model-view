# Model View

A focused, mobile-first 3D file viewer built with React, React Three Fiber, and Three.js.

## Supported files

- PLY point clouds and meshes, including RGB vertex colors
- GLB and self-contained GLTF scenes
- OBJ meshes
- STL meshes

Files are parsed locally in the browser and are never uploaded.

## Development

```bash
npm install
npm run dev
```

## Production

```bash
npm run test
npm run lint
npm run build
npm run preview
```

The included GitHub Actions workflow deploys `dist` to GitHub Pages on pushes to `main`.
