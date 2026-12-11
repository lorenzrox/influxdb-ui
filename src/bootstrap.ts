// A dependency graph that contains any wasm must all be imported
// asynchronously. This `bootstrap.ts` file does the single async import, so
// that no one else needs to worry about it again.
if (window.__INFLUX_UI_CONFIG__) {
  __webpack_public_path__ = window.__INFLUX_UI_CONFIG__.basePath
  document
    .getElementById('react-root')
    .setAttribute(
      'data-basepath',
      window.__INFLUX_UI_CONFIG__.basePath.replace(/\/$/, '')
    )
}

import('./index').catch(e => console.error('Error importing `index.tsx`:', e))
