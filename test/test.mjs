import CffyStatic from "../index.mjs" 

const { watch, build } = await CffyStatic()

const { html, scripts } = await build({
  filePath: './index.tsx',
  outDir: './dist/',
  write: true,
})