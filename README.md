# cffy-static 
A simple jsx-to-static library

```tsx
// src/index.tsx 
import Button from "./Button.tsx"
import Styles from "./style.css"

//---
import { someFn } from "./file.ts"
someFn<number>()
<div className="div">Client script</div>
//---

export const App: React.FC<{}> = () => {
  const title = "Title"

  return (
    <>
      <Styles />
      <h1>{title}</h1>
      <Button id="btn" />
    </>
  )
}
```

```html
<!-- dist/index.html -->
<link rel="stylesheet" href="./style.css" type="text/css" />
<h1>Title</h1>
<button id="btn">Click</button>
<script src="./script.js" type="module"></script>
```

```javascript
// dist/script.js
import { tags } from "./cffy-reactive.mjs"
function someFn () { ... }
someFn()
tags.div({ className: 'div' }, 'Client script')
```

<br />

## For Node
```javascript
import CffyStatic from "cffy-static" 

const { watch, build } = await CffyStatic()

const { html, scripts } = await build({
  filePath: './file.tsx',
  outDir: './dist/',
  write: false,
})

await watch({
  filePath: './file.tsx',
  outDir: './dist/',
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