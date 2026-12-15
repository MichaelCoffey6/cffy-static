# cffy-static 
A simple jsx-to-static library

<br />

## For Node
```javascript
import CffyStatic from "cffy-static" 

const { watch, build } = await CffyStatic()

const { html, scripts } = await build({
  filePath: './file.tsx',
  outDir: './dist/'
  write: false,
})

await watch({
  filePath: './file.tsx',
  outDir: './dist/'
  write: true,
  once: true
})
```

<br />

## For Browser

### Bundle dependencies
```sh
node ./node_modules/cffy-static/utils/bundle-for-wasm.mjs
```

### Use
```html
<script type="module">
  import CffyStatic from "./node_modules/cffy-static/index.mjs"
  import esbuild from "./node_modules/esbuild-wasm/esm/browser.min.js"
  import ts from "./node_modules/cffy-static/utils/ts/ts.js"
  import acornJSX from "./node_modules/cffy-static/utils/acorn-jsx/acorn-jsx.mjs"
  
  const { acorn, jsx } = acornJSX
  
  const { build } = await CffyStatic({
    tagsURL: './node_modules/cffy-reactive/index.mjs',
    wasmURL: './node_modules/esbuild-wasm/esbuild.wasm',
    esbuild,
    ts,
    acorn,
    acornJSX: jsx
  })
  
  const { html, scripts } = await build({
    filePath: './file.tsx',
    outDir: './dist/'
  })
</script>
```