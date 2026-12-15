import * as esbuild from "esbuild"
import dtsBundler from "dts-bundle-generator"
import { writeFile } from "node:fs/promises"
import { resolve, dirname } from "node:path"


const getConfig = (entryPath = '', outPath = '') => ({
  entryPoints: [ entryPath ],
  outFile: outPath,
  bundle: true,
  minify: true,
  format: 'esm',
  tsconfigRaw: {}
})

console.log(resolve(process.cwd(), './node_modules/typescript/package.json'), { with: { type: 'json' } });

/*await Promise.all([
  esbuild.build(getConfig(
    './acorn-jsx/index.js',
    './acorn-jsx/acorn-jsx.mjs'
  )),
  esbuild.build(getConfig(
    'typescript',
    './ts/ts.mjs'
  ))
])

const [ dtsAcorn ] = dtsBundler.generateDtsBundle([{
  filePath: './utils/acorn-jsx/index.d.ts',
  libraries: {
    inlinedLibraries: [ 'acorn', 'acorn-jsx' ]
  },
  output: {
    exportReferencedTypes: false
  }
}])

writeFile('./acorn-jsx/acorn-jsx.d.mts', dtsAcorn, 'utf8')*/