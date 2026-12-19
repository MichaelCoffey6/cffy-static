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

const packagePath = dirname(new URL(import.meta.resolve('../index.mjs')).pathname)
const tsPath = new URL(import.meta.resolve('typescript')).pathname
const dtsTs = tsPath.replace(new RegExp(`${extname(tsPath)}$`), '.d.ts')

console.time('dts')
const [ dtsAcorn ] = dtsBundler.generateDtsBundle([{
  filePath: resolve(packagePath, './utils/acorn-jsx/index.d.ts'),
  libraries: {
    inlinedLibraries: [ 'acorn', 'acorn-jsx' ],
  },
  output: {
    exportReferencedTypes: false,
  }
}], { 
  preferredConfigPath: resolve(packagePath, './tsconfig.json')
})
console.timeEnd('dts')

await Promise.all([
  esbuild.build(getConfig(
    resolve(packagePath, './utils/acorn-jsx/index.js'),
    resolve(packagePath, './utils/acorn-jsx/acorn-jsx.mjs')
  )),
  esbuild.build(getConfig(
    'typescript',
    resolve(packagePath, './utils/ts/ts.js')
  )),
  writeFile(resolve(packagePath, './utils/acorn-jsx/acorn-jsx.d.mts'), dtsAcorn, 'utf8'),
  mkdir(resolve(packagePath, './utils/ts/'), { recursive: true }).then(
    () => copyFile(dtsTs, resolve(packagePath, './utils/ts/ts.d.ts'))
  )
])