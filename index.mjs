import { buildCffy } from "./src/cffy-builder.mjs"
import { parseJSX } from "./src/cffy-parser.mjs"
import { __Cffy_Child, getTmpFile, isNode } from "./src/cffy-utils.mjs"

/** @param {{
  wasmURL: string,
  tagsURL: string,
  esbuild: import('esbuild'),
  ts: import('typescript'),
  acorn: import('acorn'),
  acornJSX: import('acorn-jsx'),
}} arg */
export default async ({ 
  wasmURL,
  tagsURL,
  esbuild,
  ts,
  acorn,
  acornJSX
} = {}) => {
  const getConfig = async (filePath = '', outDir = '') => {
    if (!isNode) {
      console.time('esbuild wasm')
      await esbuild.initialize({ wasmURL })
      console.timeEnd('esbuild wasm')
      
      return {
        tagsURL,
        esbuild,
        ts,
        acorn, 
        acornJSX,
        filePath,
        isNode,
        parseJSX,
        readFile: (path = '') => fetch(path).then(res => res.text()),
        dirname: (path = '') => path.slice(0, path.lastIndexOf('/')),
        extname: (path = '') => '.'.concat(path.split('/').at(-1).split('.').at(-1)),
        isAbsolute: (path = '') => /^(\/|http(s)?\:|^(?!.\/))/.test(path),
        resolve: (dir = '', path = '') => {
          const absDir = import.meta.resolve(dir)
          const absPath = (absDir.endsWith('/') ? absDir : absDir.concat('/')).concat(path.replace(/^(.\/|\/)/, ''))
          return new URL(import.meta.resolve(absPath)).pathname
        }
      }
    }

    const [
      { isAbsolute, resolve, dirname, basename, extname }, 
      { watch, promises: { readFile, copyFile, writeFile, mkdir, cp, rm } }, 
      { default: { format } },
      esbuildMod, 
      tsMod,
      acornMod, 
      { default: acornJSXMod },
      tagsUrl
    ] = await Promise.all([
      import('node:path'),
      import('node:fs'),
      import('prettier'),
      import('esbuild'),
      import('typescript'),
      import('acorn'),
      import('acorn-jsx'),
      new URL(import.meta.resolve('cffy-reactive')).pathname
    ])
    
    return {
      outDir,
      tagsURL: tagsUrl,
      esbuild: esbuildMod,
      ts: tsMod,
      acorn: acornMod,
      acornJSX: acornJSXMod,
      filePath: resolve(process.cwd(), filePath),
      isNode,
      parseJSX,
      readFile,
      copyFile,
      writeFile,
      mkdir,
      rm,
      cp,
      watch,
      dirname,
      basename,
      extname,
      isAbsolute,
      resolve,
      format
    }
  } 
  
  const options = {
    parse: parseJSX,
    async build ({ filePath = '', write = false, outDir = '' } = {}, watching = false) {
      const buildConfig = await getConfig(filePath, outDir)
      
      const { contents, scripts, inHead } = await buildCffy(filePath, watching, buildConfig)
      const { writeFile, resolve, format } = buildConfig
      //const appModule = eval(contents)(tags, JSXFragment, FC)
      const { url, clearURL } = await getTmpFile(contents)
      const appModule = await import(url)
      await clearURL()

      /** @type {(() => __Cffy_Child) | __Cffy_Child} */
      const CffyApp = 'App' in appModule ? appModule.App : appModule.default
      
      if (!CffyApp) throw new Error('App component not found.')
      
      const html = await (CffyApp instanceof Function ? CffyApp() : CffyApp).join()
      
      const result = { 
        html: !inHead && scripts ? `<script type="module" src="./index.js"></script>\n`.concat(html) : html, 
        scripts,
        buildConfig
      }

      console.log('build finished');

      if (!write) return result
        
      await Promise.all([
        scripts && writeFile?.(resolve(outDir, 'script.js'), scripts),
        writeFile?.(
          resolve(outDir, 'index.html'), 
          await format(result.html, {
            parser: 'html',
            singleAttributePerLine: true,
            printWidth: Infinity
          }).then(str =>{
            //console.log(str);
            return str
          })
        ),
      ])

      console.log('writing finished');
      return result
    },
    async watch ({ filePath = '', write = false, outDir = '', once = false } = {}) {
      if (wasmURL || !isNode) throw new Error('Watch files only works in node')

      const { build } = options
      const { buildConfig } = await build({ filePath, write, outDir })
      const { watch, rm, cp } = buildConfig
      const folder = filePath.slice(0, filePath.lastIndexOf('/'))
      const assets = `${folder}/assets/`
      const outAssets = `${outDir}/assets`
      let finish = true
      let inRm = false

      /** @type {(type: import('node:fs').WatchEventType, fileChange: string) => Promise<void>} */
      const copyAssets = async (type, fileChange) => {
        await rm(outAssets, { recursive: true, force: true })
        
        await cp(assets, outAssets, { recursive: true, force: true }).catch(err => {
          if (err?.code === 'EEXIST') return
          console.error(err, 7)
        })
      }

      if (once) {
        await copyAssets('copy', assets)
        return
      }
      
      watch(assets, { recursive: true }, async (type, fileChange) => {
        if (inRm) return

        console.log(`${type} asset: File`, fileChange, 'has been changed');
        inRm = true
        
        await copyAssets(type, fileChange)
        inRm = false
      })
        
      watch(folder, { recursive: true }, async (type, fileChange) => {
        if (!finish || fileChange.startsWith('assets/')) {
          return
        }

        console.log(`${type}: File`, fileChange, 'has been changed, rebuilding...')
        finish = false
        
        await build({ filePath, write, outDir }, true).catch((err) => console.error(err))
        finish = true
      })
    }
  }

  return options
}