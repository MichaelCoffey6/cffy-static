import * as esbuild from "esbuild"
import dtsBundler from "dts-bundle-generator"
import { writeFile, copyFile, mkdir } from "node:fs/promises"
import { resolve, dirname, extname } from "node:path"

const getConfig = (entryPath = '', outPath = '') => ({
  entryPoints: [ entryPath ],
  outfile: outPath,
  bundle: true,
  minify: true,
  format: 'esm',
  tsconfigRaw: {}
})

console.time('dts')
const [ dtsAcorn ] = dtsBundler.generateDtsBundle([{
  filePath: './utils/acorn-jsx/index.d.ts',
  libraries: {
    inlinedLibraries: [ 'acorn', 'acorn-jsx' ]
  },
  output: {
    exportReferencedTypes: false
  }
}])
console.timeEnd('dts')

const tsPath = new URL(import.meta.resolve('typescript')).pathname
const dtsTs = tsPath.replace(new RegExp(`${extname(tsPath)}$`), '.d.ts')

await Promise.all([
  esbuild.build(getConfig(
    './utils/acorn-jsx/index.js',
    './utils/acorn-jsx/acorn-jsx.mjs'
  )),
  esbuild.build(getConfig(
    'typescript',
    './utils/ts/ts.js'
  )),
  writeFile('./utils/acorn-jsx/acorn-jsx.d.mts', dtsAcorn, 'utf8'),
  mkdir('./utils/ts/', { recursive: true }).then(
    () => copyFile(dtsTs, './utils/ts/ts.d.ts')
  )
])