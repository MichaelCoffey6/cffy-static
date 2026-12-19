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
  const getConfig = async (filePath = '', outDir = '', write) => {
    if (!isNode) {
      if (write) throw new Error('Write files only works in node')
      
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
        write,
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
      new URL(import.meta.resolve('cffy-reactive')).pathname,
    ])
    
    const initPath = dirname(process.argv[1])
    
    return {
      filePath: resolve(initPath, filePath),
      outDir: resolve(initPath, outDir),
      tagsURL: resolve(initPath, tagsUrl),
      esbuild: esbuildMod,
      ts: tsMod,
      acorn: acornMod,
      acornJSX: acornJSXMod,
      write,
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
      const buildConfig = await getConfig(filePath, outDir, write)
      
      const { contents, scripts, inHead } = await buildCffy(watching, buildConfig)
      const { filePath: absFilePath, outDir: absOutDir, writeFile, resolve, dirname, rm, cp, format } = buildConfig
      const { url, clearURL } = await getTmpFile(contents)
      //const appModule = eval(contents)(tags, JSXFragment, FC)
      const appModule = await import(url)
      await clearURL()

      /** @type {(() => __Cffy_Child) | __Cffy_Child} */
      const CffyApp = 'App' in appModule ? appModule.App : appModule.default
      
      if (!CffyApp) throw new Error('App component not found.')
      
      const html = await (CffyApp instanceof Function ? CffyApp({}) : CffyApp).join()
      const folder = dirname(absFilePath)
      const assets = `${folder}/assets/`
      const outAssets = `${absOutDir}/assets`

      const copyAssets = async () => {
        await rm(outAssets, { recursive: true, force: true })
        
        await cp(assets, outAssets, { recursive: true, force: true }).catch(err => {
          if (err?.code === 'EEXIST') return
          console.error(err, 7)
        })
      }
      
      const result = { 
        html: !inHead && scripts ? `<script type="module" src="./index.js"></script>\n`.concat(html) : html, 
        scripts,
        buildConfig,
        copyAssets
      }

      if (!watching && isNode) copyAssets()

      console.log('build finished');

      if (!write) return result
        
      await Promise.all([
        scripts && writeFile?.(resolve(absOutDir, 'script.js'), scripts),
        writeFile?.(
          resolve(absOutDir, 'index.html'), 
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
      const { buildConfig, copyAssets } = await build({ filePath, write, outDir })
      const { watch, rm, cp } = buildConfig
      let finish = true
      let inRm = false
      
      if (once) return
      
      watch(assets, { recursive: true }, async (type, fileChange) => {
        if (inRm) return

        console.log(`${type} asset: File`, fileChange, 'has been changed');
        inRm = true
        
        await copyAssets()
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