import { __Cffy_Utils_Name, __Cffy_Tags_Parse_Name, __Cffy_Component_Name } from "./cffy-utils.mjs"

/** @type {(watching: boolean, config: {
  filePath: string,
  tagsURL: string,
  isNode: boolean,
  write: boolean,
  esbuild: import('esbuild-wasm'),
  ts: import('./ts.js'),
  acorn: import('./acorn-jsx.js'),
  acornJSX: import('./acorn-jsx.js'),
  parseJSX: (arg: { contents: string, acorn: import('./acorn-jsx.js'), acornJSX: import('./acorn-jsx.js') }) => Promise<{ contents: string, scripts: string }>,
  fcName: string,
  dirname: (path: string) => string,
  basename: (path: string) => string,
  extname: (path: string) => string, 
  isAbsolute: (path: string) => boolean, 
  resolve: (dir: string, path: string) => string, 
  readFile: (path: string) => Promise<string>,
  copyFile: import('node:fs/promises').copyFile,
  writeFile: import('node:fs/promises').writeFile,
  mkdir: import('node:fs/promises').mkdir,
} | {
  filePath: string,
  outDir: string,
  tagsURL: string,
  isNode: boolean,
  esbuild: import('esbuild'),
  ts: import('typescript'),
  acorn: import('acorn'),
  acornJSX: import('acorn-jsx'),
  parseJSX: (arg: { contents: string, acorn: import('acorn'), acornJSX: import('acorn-jsx') }) => Promise<{ contents: string, scripts: string }>,
  fcName: string,
  dirname: import('node:path').dirname,
  basename: import('node:path').basename,
  extname: import('node:path').extname, 
  isAbsolute: (import('node:path').isAbsolute, 
  resolve: import('node:path').resolve, 
  readFile: import('node:fs/promises').readFile,
  copyFile: import('node:fs/promises').copyFile,
  writeFile: import('node:fs/promises').writeFile,
  mkdir: import('node:fs/promises').mkdir,
}) => Promise<{ contents: string, scripts: string, inHead: boolean }>} */
export const buildCffy = async (watching, { filePath, outDir, tagsURL, write, isNode, esbuild, ts, acorn, acornJSX, parseJSX, dirname, basename, extname, isAbsolute, resolve, readFile, copyFile, writeFile, mkdir }) => {
  /** @type {Map<string, string>} */
  const scriptsToBuild = new Map()
  const promisesList = [async () => {}]
  const selfDir = new URL(import.meta.resolve('./')).pathname
  const cffyTagsName = `${__Cffy_Utils_Name}.${__Cffy_Tags_Parse_Name}`
  const fileDir = dirname(filePath)
  const appFilesRegexp = /(.jsx|.tsx|cffy-[\s\S]+.mjs|.css)$/
  
  const cffyPlugin = {
    onResolve: (_, isScript = false) => [
      { filter: isScript ? /.*/ : appFilesRegexp },
      async (args) => {
        const { path, resolveDir, importer } = args
        const dir = resolveDir === '' ? dirname(importer) : resolveDir
        const isScriptToBuild = scriptsToBuild.has(path)
        
        const resolvedPath = isAbsolute(path)
          ? path
          : resolve(dir, path)
        
        return {
          namespace: isScriptToBuild || !isNode ? 'virtual' : 'file',
          path: resolvedPath.concat(path.endsWith('?raw') && !resolvedPath.endsWith('?raw') ? '?raw' : ''),
          external: resolvedPath.startsWith('data:')
        }
      }
    ],
    onLoad: (_, isScript = false) => [
      { filter: isScript ? /.*/ : appFilesRegexp },
      async ({ path = '' }) => {
        /*if (path === tagsURL) return {
          contents: 'export const jsxFactory = ``; export const Fragment = ``',
          loader: 'js'
        }*/

        if (path.endsWith('?raw')) return {
          contents: await readFile(path.slice(0, -4), 'utf8'),
          loader: 'text'
        }
        
        const ext = extname(path).slice(1)
        const dir = dirname(path)

        if (ext === 'css') {
          const resultStyles = await esbuild.build({
            ...(isNode ? { entryPoints: [path] } : {
              stdin: {
                contents: await readFile(path, 'utf8'),
                loader: 'css',
                resolveDir: dir
              },
              plugins: [getPlugin(true)],
            }),
            charset: 'utf8',
            bundle: true,
            write: false
          })

          if (isScript) {
            const [{ text: contents }] = resultStyles.outputFiles
            return {
              contents,
              loader: 'css'
            }
          }
          
          const [{ text: cssText }] = resultStyles.outputFiles
          const contents = getStyles(cssText, path)
          
          return {
            contents,
            loader: 'js'
          }
        }
        
        if (isScript || ext === 'mjs') {
          const contents = scriptsToBuild.has(path)
            ? scriptsToBuild.get(path)
            : await readFile(path, 'utf8')
          
          return {
            contents,
            loader: ext === 'ts' ? 'ts' : 'js',
          }
        }
                
        const fileText = await readFile(path, 'utf8')
        const fileJSX = ext === "ts" || ext === "tsx" 
          ? parseTs(fileText)
          : fileText
  
        const { contents, scripts } = await parseJSX({ contents: fileJSX, acorn, acornJSX, fileDir: dir })
  
        if (scripts) {
          const module = `${dir}/cffy-${crypto.randomUUID()}.mjs`
          scriptsToBuild.set(module, scripts)
        }
        
        return {
          contents,
          loader: 'js',
          watchFiles: [path]
        }
      }
    ]
  }

  const parseTs = (tsxStr = '') => ts.transpileModule(tsxStr, {
    compilerOptions: {
      jsx: ts.JsxEmit.Preserve, // TSX -> JSX
      target: ts.ScriptTarget.ESNext,
      removeComments: false, // <-- aquí sí los mantiene
    }
  }).outputText
  
  const getPlugin = (isScript = false) => ({
    name: 'cffy-builder',
    setup (build) {
      build.onResolve.apply(build, cffyPlugin.onResolve(build, isScript)),
      build.onLoad.apply(build, cffyPlugin.onLoad(build, isScript))
    }
  })

  const getStyles = (cssText = '', path = '') => {
    const styleComp = `export default ${__Cffy_Utils_Name}.${__Cffy_Component_Name}`
    
    if (!write || !isNode) return `${styleComp}('Style', ({ ...props }) => ${cffyTagsName}.style({ __Cffy_Attrs: { type: 'text/css' } }, \`${cssText}\`))`
    
    const stylePathAbs = resolve(
      dirname(path).replace(resolve(fileDir), outDir),
      basename(path)
    )

    const styleDir = dirname(stylePathAbs)
    const stylePath = stylePathAbs.replace(outDir, '.')

    promisesList.push(async () => {
      await mkdir(styleDir, { recursive: true })
      await writeFile(stylePathAbs, cssText, { encoding: 'utf8' })
    })
    
    return `${styleComp}('Style', ({ ...props }) => ${cffyTagsName}.link({ __Cffy_Attrs: { href: '${stylePath}', rel: 'stylesheet', type: 'text/css', selfClosing: true, ...props } }))`
  }
  
  const result = await esbuild.build({
    entryPoints: [filePath],
    inject: [`${selfDir}cffy-utils.mjs`],
    plugins: [getPlugin()],
    format: 'esm',
    jsx: 'preserve',
    platform: 'node',
    charset: 'utf8',
    write: false,
    bundle: true,
  })
  
  const [{ text: contentsText }] = result.outputFiles
  
  if (!scriptsToBuild.size) {
    await Promise.all(promisesList.map(fn => fn()))
    
    return { 
      contents: contentsText, 
      inHead: false
    }
  }
  
  const resultScript = await esbuild.build({
    plugins: [getPlugin(true)],
    stdin: {
      contents: scriptsToBuild.keys().toArray().map((module = '') => `import "${module}";`).join('\n'),
      loader: 'ts',
      resolveDir: './',
    },
    format: 'esm',
    jsx: 'preserve',
    charset: 'utf8',
    write: false,
    bundle: true,
  })

  const [{ text: scriptsText }] = resultScript.outputFiles
  const scriptTag = `'${crypto.randomUUID()}': ${cffyTagsName}.script({ __Cffy_Attrs: { type: 'module', src: './script.js' } }), `
  const headRegExp = new RegExp(`${cffyTagsName}.head(|[\\n\\s]+)\\((|[\\n\\s]+)\{`)
  const needTags = new RegExp(`${cffyTagsName}.[a-z]+(|\\s+)\\(`).test(scriptsText)
  
  const getScripts = async () => {
    if (!needTags) return scriptsText
    
    if (isNode && write) {
      !watching && promisesList.push(() => copyFile(tagsURL, `${outDir}/cffy-reactive.mjs`))
      return `import { tags } from "./tags.js";\n${scriptsText}`
    }

    const resultTags = await esbuild.build({
      stdin: {
        contents: await readFile(tagsURL),
        loader: 'js',
        resolveDir: './',
      },
      format: 'iife',
      globalName: '__Cffy_Tags',
      write: false
    })

    const [{ text: tagsText }] = resultTags.outputFiles
    
    return `${tagsText};\nconst { tags } = __Cffy_Tags;\n${scriptsText}`
  }

  const scripts = (await getScripts()).replaceAll(`${cffyTagsName}`, 'tags')
  await Promise.all(promisesList.map(fn => fn()))
  
  if (headRegExp.test(contentsText)) {
    const { 0: startTag, index } = contentsText.match(headRegExp) ?? []
    const startHead = contentsText.slice(0, index + startTag.length)
    const endHead = contentsText.slice(index + startTag.length)
    const contents = startHead.concat(scriptTag, endHead)
    return { contents, scripts, inHead: true }
  }

  return { contents: contentsText, scripts, inHead: false }
}