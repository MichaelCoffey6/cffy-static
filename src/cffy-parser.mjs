import { __Cffy_Utils_Name, __Cffy_Component_Name as __Cffy_Comp_Name, __Cffy_Tags_Parse_Name as __Cffy_Tags_Name, __Cffy_Frg_Name, __Cffy_Custom_Element_Separator, __Cffy_Child } from "./cffy-utils.mjs"

const __Cffy_Component_Name = `${__Cffy_Utils_Name}.${__Cffy_Comp_Name}`
const __Cffy_Tags_Parse_Name = `${__Cffy_Utils_Name}.${__Cffy_Tags_Name}`

const isFC = ({ body, type, expression }) => {
  if (type === 'JSXElement' || type === 'JSXFragment') return true
  if (expression?.type === 'JSXElement' || expression?.type === 'JSXFragment') return true
  if (type !== 'BlockStatement' || body.at(-1)?.type !== 'ReturnStatement') return false

  const { argument } = body.at(-1) ?? {}
  
  if (argument?.type === 'JSXElement' || argument?.type === 'JSXFragment') return true
  if (argument?.type !== 'ParenthesizedExpression') return false
  if (argument?.expression?.type === 'JSXElement' || argument?.expression?.type === 'JSXFragment') return true
}

class TransformAST {
  constructor (isScript = false, fileDir = '') {
    this.isScript = isScript
    this.fileDir = fileDir
  }
  
  Identifier ({ name }) {
    return name
  }
  Literal ({ raw }) {
    return raw
  }
  ThisExpression () {
    return "this"
  }
  RestElement ({ argument }) {
    const name = this[argument.type](argument)
    return `...${name}`
  }
  SpreadElement ({ argument }) {
    const name = this[argument.type](argument)
    return `...${name}`
  }
  ArrayExpression (expression = null) {
    return this.ArrayPattern(expression)
  }
  ObjectExpression (expression = null, col) {
    return this.ObjectPattern(expression, col)
  }
  /** @param {import('acorn').FunctionExpression} arg */
  FnExpression ({ body, params, id, async: asyncro, generator }, col) {
    const args = params.map((param = {}) => this[param.type](param))
    const fn = this[body.type](body, col)
    const name = id ? this[id.type](id) : []
    const asy = asyncro ? 'async' : []
    const gen = generator ? '*' : []
    const fnIsFC = isFC(body)

    if (fnIsFC) {
      const attrs = args[0] 
      //args[0] = `{ __Cffy_Attrs = ${attrs ?? '{}'} }`
    }
    
    return {
      fn,
      name,
      asy, 
      gen,
      args: args.join(', '),
      isFC: fnIsFC,
    }
  }
  FunctionExpression (expression = null, col) {
    const { args, fn, isFC, name, asy, gen } = this.FnExpression(expression, col)
    
    return isFC
      ? `${__Cffy_Component_Name}('${name}', ${[ asy, 'function', name ].flat().join(' ')} (${args}) ${fn})`
      : `${[ asy, 'function', gen, name ].flat().join(' ')} (${args}) ${fn}`
  }
  ArrowFunctionExpression (expression = null, col, decl = false, name = '') {
    const { args, fn, isFC, asy } = this.FnExpression(expression, col)
    const asyncro = Array.isArray(asy) ? '' : asy
    
    return isFC && decl
      ? `${__Cffy_Component_Name}('${name}', ${asyncro}(${args}) => ${fn})`
      : `${asyncro}(${args}) => ${fn}`
  }
  UnaryExpression ({ operator, argument }, col) {
    const arg = this[argument.type](argument, col)
    return `${operator} ${arg}`
  }
  UpdateExpression ({ prefix, argument, operator }) {
    const arg = this[argument.type](argument)
    return prefix ? `${operator}${arg}` : `${arg}${operator}`
  }
  BinaryExpression ({ left, right, operator }) {
    const value1 = this[left.type](left)
    const value2 = this[right.type](right)
    return `${value1} ${operator} ${value2}`
  }
  AssignmentExpression ({ left, right, operator }, col) {
    const value1 = this[left.type](left)
    const value2 = this[right.type](right, col)
    return `${value1} ${operator} ${value2}`
  }
  LogicalExpression ({ left, right, operator }) {
    const value1 = this[left.type](left)
    const value2 = this[right.type](right)
    return `${value1} ${operator} ${value2}`
  }
  MemberExpression ({ object, property, optional, computed }) {
    const obj = this[object.type](object)
    const prop = this[property.type](property)
    const opt = optional 
      ? (computed ? `?.[${prop}]` : `?.${prop}`)
      : (computed ? `[${prop}]` : `.${prop}`)

    return `${obj}${opt}`
  }
  ConditionalExpression ({ test, consequent, alternate }) {
    const condition = this[test.type](test)
    const proceed = this[consequent.type](consequent)
    const alter = this[alternate.type](alternate)
    return `${condition} ? ${proceed} : ${alter}`
  }
  CallExpression ({ callee, arguments: argums }, col) {
    const args = argums.map((arg = {}) => this[arg.type](arg, col))
    const caller = this[callee.type](callee)
    return `${caller}(${args.join(', ')})`
  }
  NewExpression (expression) {
    return `new ${this.CallExpression(expression)}`
  }
  SequenceExpression ({ expressions }) {
    const sequence = expressions.map((exp = null) => this[exp.type](exp))
    return `${sequence.join(', ')}`
  }
  YieldExpression ({ argument }) {
    return `yield ${this[argument.type](argument)}`
  }
  TemplateElement ({ value: { raw } }) {
    return raw
  }
  TemplateLiteral ({ expressions, quasis }) {
    const str = quasis.map((string, i) => {
      const str = this[string.type](string)
      const exp = expressions[i]

      if (i in expressions) {
        const value = this[exp.type](exp)
        return [ str, `$\{${value}\}` ] 
      }
            
      return str !== '' ? str : []
    }).flat().join('')

    return `\`${str}\``
  }
  TaggedTemplateExpression ({ quasi, tag }) {
    const fn = this[tag.type](tag)
    const str = this[quasi.type](quasi)
    return `${fn}${str}`
  }
  Super () {
    return "super"
  }
  ClassExpression (expression, col) {
    return this.ClassDeclaration(expression, col)
  }
  MetaProperty ({ meta, property }) {
    return this.MemberExpression({ object: meta, property })
  }
  AwaitExpression ({ argument }) {
    const arg = this[argument.type](argument)
    return `await ${arg}`
  }
  ChainExpression ({ expression }) {
    return this[expression.type](expression)
  }
  ImportExpression ({ source, options }) {
    const opts = options ? this[options.type](options) : []
    const src = this[source.type](source)
    return `import(${[src, opts].flat().join(', ')})`
  }
  ParenthesizedExpression ({ expression }) {
    return `(${this[expression.type](expression)})`
  }
  
  ExpressionStatement ({ expression }, col = 0) {
    return this[expression.type](expression, col)
  }
  BlockStatement ({ body = [] }, col = 0) {
    const block = body.map((decl = {}) => this[decl.type](decl, col + 2))
    const spaceIn = ' '.repeat(col + 2)
    const spaceOut = ' '.repeat(col)
    return block.length ? `{\n${spaceIn}${block.join(';\n' + spaceIn)}\n${spaceOut}}` : '{}'
  }
  EmptyStatement () {
    return ";"
  }
  DebuggerStatement () {
    return "debugger"
  }
  WithStatement ({ body, object }, col) {
    const condition = this[object.type](object)
    const proceed = this[body.type](body, col)
    return `with (${condition}) ${proceed}`
  }
  LabeledStatement ({ label, body }, col) {
    const lab = this[label.type](label)
    const proceed = this[body.type](body, col)
    return `${lab}: ${proceed}`
  }
  BreakStatement ({ label }) {
    const lab = label != null ? ` ${this[label.type](label)}` : ''
    return `break${lab}`
  }
  ContinueStatement ({ label }) {
    const lab = label != null ? ` ${this[label.type](label)}` : ''
    return `continue${lab}`
  }
  ReturnStatement ({ argument: arg }, col) {
    const value = arg ? ` ${this[arg.type](arg, col)}` : ''
    return `return${value}`
  }
  IfStatement ({ test, consequent, alternate }, col) {
    const condition = this[test.type](test)
    const proceed = this[consequent.type](consequent, col)
    const alter = alternate ? `else ${this[alternate.type](alternate, col)}` : ''
    return `if (${condition}) ${proceed}\n${' '.repeat(col)}${alter}`
  }
  SwitchCase ({ consequent, test }, col) {
    const spaceIn = ' '.repeat(col + 2)
    const condition = test != null ? `case ${this[test.type](test)}` : "default"
    const block = consequent
      .map((decl = null) => {
        const line = this[decl.type](decl, col)
        return decl.type === 'BlockStatement' ? ` ${line}` : `\n${spaceIn}${line}`
      })
      .join(`;`)
    
    const proceed = consequent.length ? block : ''
    return `${condition}:${proceed}`
  }
  SwitchStatement ({ discriminant, cases }, col) {
    const spaceIn = ' '.repeat(col + 2)
    const spaceOut = ' '.repeat(col)
    const value = this[discriminant.type](discriminant)
    const block = cases
      .reduce((arr, decl = null, i) => {
        const swCase = this[decl.type](decl, col + 2)
        const hasPrev = (i - 1) in cases
        const prevCase = cases[i - 1]
        
        if (decl.consequent.length) {
          if (hasPrev && !prevCase.consequent.length) {
            arr[arr.length - 1].push(swCase)
            return arr
          }

          arr.push(swCase)
          return arr
        }
        
        if (!hasPrev || prevCase?.consequent.length) {
          arr.push([ swCase ])
          return arr
        }

        arr[arr.length - 1].push(swCase)
        return arr
      }, [])
      .map((swCase = null) => Array.isArray(swCase) ? swCase.join(`\n${spaceIn}`) : swCase)
      .join(`;\n${spaceIn}`)
    
    return `switch (${value}) {\n${spaceIn}${block}\n${spaceOut}}`
  }
  ThrowStatement ({ argument }, col) {
    const arg = this[argument.type](argument, col)
    return `throw ${arg}`
  }
  CatchClause ({ param, body }, col) {
    const alter = this[body.type](body, col)
    const error = param ? ` (${this[param.type](param, col)})` : ''
    return `catch${error} ${alter}`
  }
  TryStatement ({ block, handler, finalizer }, col) {
    const proceed = this[block.type](block, col)
    const alter = this[handler.type](handler, col)
    const finalli = finalizer ? ` finally ${this[finalizer.type](finalizer, col)}` : ''
    return `try ${proceed} ${alter}${finalli}`
  }
  WhileStatement ({ test, body }, col) {
    const condition = this[test.type](test)
    const proceed = this[body.type](body, col)
    return `while (${condition}) ${proceed}`
  }
  DoWhileStatement ({ test, body }, col) {
    const condition = this[test.type](test)
    const proceed = this[body.type](body, col)
    return `do ${proceed} while (${condition})`
  }
  ForStatement ({ init, test, update, body }, col) {
    const initial = init ? this[init.type](init) : ""
    const condition = test ? this[test.type](test) : ""
    const onloop = update ? this[update.type](update) : ""
    const proceed = this[body.type](body, col)
    return `for (${initial}; ${condition}; ${onloop}) ${proceed}`
  }
  ForListStatement ({ left, right, body, await: wait }, type, col) {
    const item = this[left.type](left)
    const object = this[right.type](right)
    const proceed = this[body.type](body, col)
    
    return wait 
      ? `for await (${item} ${type} ${object}) ${proceed}`
      : `for (${item} ${type} ${object}) ${proceed}`
  }
  ForInStatement (statement, col) {
    return this.ForListStatement(statement, 'in', col)
  }
  ForOfStatement (statement, col) {
    return this.ForListStatement(statement, 'of', col)
  }

  FunctionDeclaration (expression = null) {
    const { loc } = expression
    const { args, fn, isFC, name, asy, gen } = this.FnExpression(expression, loc.start.column)
    
    return isFC
      ? `const ${name} = ${__Cffy_Component_Name}('${name}', ${[ asy, 'function', gen, name ].flat().join(' ')} (${args})${fn})`
      : `${[ asy, 'function', gen, name ].flat().join(' ')} (${args}) ${fn}`
  }
  VariableDeclarator ({ id, init }, col, kind) {
    const varName = this[id.type](id, col)
    
    return init
      ? `${kind} ${varName} = ${this[init.type](init, col, true, varName)}`
      : `${kind} ${varName}`
  }
  VariableDeclaration ({ declarations, kind }, col) {
    return declarations
      .map((decl = null) => this[decl.type](decl, col, kind))
      .join(`;\n${' '.repeat(col)}`)//.concat(';') 
  }
  PrivateIdentifier ({ name }) {
    return `#${name}`
  }
  StaticBlock (block, col) {
    return `static ${this.BlockStatement(block, col)}`
  }
  ClassDeclaration ({ id, superClass, body }, col) {
    const className = id ? ` ${this[id.type](id)}` : ''
    const classBody = this.BlockStatement(body, col) //body.map((decl = null) => this[decl.type](decl))
    const extClassName = superClass 
      ? ` extends ${this[superClass.type](superClass)} `
      : ' '
    
    return `class${className}${extClassName}${classBody}`
  }

  ImportDefaultSpecifier ({ local }) {
    return this[local.type](local)
  }
  ImportNamespaceSpecifier ({ local }) {
    const localName = this[local.type](local)
    return `* as ${localName}`
  }
  ImportSpecifier ({ imported, local }) {
    const localName = this[local.type](local)
    const impName = this[imported.type](imported)
    
    if (!local) return impName
    if (impName === localName) return impName
    return `${impName} as ${localName}`
  }
  ImportAttribute ({ value, key }) {
    const propName = this[key.type](key)
    const propValue = this[value.type](value)
    return `${propName}: ${propValue}`
  }
  ImportDeclaration (declaration) {
    const { source, specifiers, attributes } = declaration
    let moduleDef = []
    
    const modules = specifiers
      .map((mod = null) => {
        const modStr = this[mod.type](mod)

        if ('imported' in mod) return modStr
        moduleDef = modStr
        return []
      })
      .flat()
    
    const attrs = this.ObjectPattern({ properties: attributes })
    const src = this[source.type](source)
    const namedModules = modules.length ? `{ ${modules.join(', ')} }` : []
    const withAttrs = attributes.length ? ` with ${attrs}` : ""
    const imp = specifiers.length
      ? `import ${[moduleDef, namedModules].flat().join(', ')} from ${src}${withAttrs}`
      : `import ${src}`

    return imp
  }
  ExportSpecifier ({ exported, local }) {
    const localName = this[local.type](local)
    const expName = this[exported.type](exported)
    
    if (!local) return expName
    if (expName === localName) return expName
    return `${localName} as ${expName}`
  }
  ExportNamedDeclaration ({ declaration, specifiers, source }) {
    if (declaration && !source) {
      const value = this[declaration.type](declaration)
      return `export ${value}`
    }

    const modules = specifiers.map((mod = null) => this[mod.type](mod))
    
    if (!source) return `export { ${modules.join(', ')} }`
    
    const src = this[source.type](source)
    return `export { ${modules.join(', ')} } from ${src}`
  }
  ExportDefaultDeclaration ({ declaration }) {
    const decl = this[declaration.type](declaration)
    return `export default ${decl}`
  }
  ExportAllDeclaration ({ source }) {
    const src = this[source.type](source)
    return `export * from ${src}` 
  }

  PropertyDefinition ({ computed, static: stat, key, value }, col) {
    const propName = this[key.type](key)
    const propValue = this[value.type](value, col)
    const stati = stat ? 'static ' : ''
    
    return computed 
      ? `${stati}[${propName}] = ${propValue}`
      : `${stati}${propName} = ${propValue}`
  }
  MethodDefinition ({ kind, key, value, computed, static: stat }, col) {
    const { args, fn, name, asy } = this.FnExpression(Object.assign(value, { id: key }), col)
    const type = kind === 'method' || kind === 'constructor' ? [] : kind
    const stati = stat ? 'static' : []
    
    const fnDecl = computed 
      ? `${[ stati, asy, type ].flat().join(' ')} [${name}] (${args})`
      : `${[ stati, asy, type, name ].flat().join(' ')} (${args})`

    return `${fnDecl.replace(/  /g, ' ')} ${fn}`
  }

  Property ({ computed, key, value, kind = 'init' }, col) {
    const propName = this[key.type](key)

    if (value.type === 'FunctionExpression') {
      const { args, fn, asy } = this.FnExpression(value, col + 2)
      const typeMethod = kind === 'init' ? [] : kind
      
      return computed 
        ? `${[ asy, typeMethod ].flat().join(' ')} [${propName}] (${args}) ${fn}`
        : `${[ asy, typeMethod, propName ].flat().join(' ')} (${args}) ${fn}`
    }
    
    const propValue = this[value.type](value, col + 2)

    if (propName == propValue) return propName

    const typeMethod = kind === 'init' ? '' : `${kind} `
    
    return computed 
      ? `${typeMethod}[${propName}]: ${propValue}`
      : `${typeMethod}${propName}: ${propValue}`
  }
  ObjectPattern ({ properties }, col) {
    let hasMethods = false
    let spaceIn = ' '
    let spaceOut = ' '
    
    const props = properties
      .map((prop = null) => {
        const valType = prop?.value?.type
        
        if (valType === 'FunctionExpression' || valType === 'ArrowFunctionExpression') {
          hasMethods = true
          spaceIn = `\n${' '.repeat(col + 2)}` 
          spaceOut = `\n${' '.repeat(col)}`
        }
        
        return this[prop.type](prop, col)
      })
      .join(hasMethods ? `,${spaceIn}` : ', ')
    
    return properties.length ? `{${spaceIn}${props}${spaceOut}}` : '{}'
  }
  ArrayPattern ({ elements }) {
    const arr = elements.map((item = null) => this[item.type](item))
    return `[ ${arr.join(', ')} ]`
  }
  AssignmentPattern ({ left, right }) {
    const value = this[left.type](left)
    const assign = this[right.type](right)
    return `${value} = ${assign}`
  }
  
  JSXExpressionContainer ({ expression }, col) {
    return `${this[expression.type](expression, col)}`
  }
  JSXAttribute ({ name, value }, col) {
    const attrName = this[name.type](name)
    const attrValue = value ? ": ".concat(this[value.type](value, col + 2)) : ": ''"
    return `${attrName}${attrValue}`
  }
  JSXSpreadAttribute ({ argument }) {
    const attrName = this[argument.type](argument)
    return `...${attrName}`
  }
  JSXElement ({ children, openingElement }, col) {
    const { name: { name: tag }, selfClosing = false, attributes = [] } = openingElement
    const tagName = String(tag.includes('-') ? tag.replace(/-/g, __Cffy_Custom_Element_Separator) : tag)
    //const fileDir = `__Cffy_File_Dir: '${this.fileDir}'`
    const elementBase = /^[A-Z]/.test(tag) ? '' : `${__Cffy_Tags_Parse_Name}.`
    const spaceIn2 = ' '.repeat(col + 4)
    const spaceIn = ' '.repeat(col + 2)
    const spaceOut = ' '.repeat(col)
    let hasMethods = false
    
    const childNodes = children
      .map((child = null) => this[child.type](child, col + 2))
      .filter((child = null) => child != null && child !== '')
    
    const attrs = attributes
      .map((attr = null) => {
        const valType = attr?.value?.expression?.type
        
        if (valType === 'FunctionExpression' || valType === 'ArrowFunctionExpression') {
          hasMethods = true
        }
        
        return this[attr.type](attr, col + 2)
      })
      .concat(selfClosing ? 'selfClosing: true' : [])
      .flat()

    const attrsStr = attrs.length 
      ? hasMethods
        ? `{\n${spaceIn2}${attrs.join(`,\n${spaceIn2}`)}\n${spaceIn}}` 
        : `{ ${attrs.join(`, `)} }` 
      : '{}'

    const attrsObjStr = this.isScript
      ? attrsStr
      : `{ __Cffy_Attrs: ${attrsStr} }`

    const element = childNodes.length
      ? `${elementBase}${tagName}(\n${spaceIn}${attrsObjStr},\n${spaceIn}${childNodes.join(`,\n${spaceIn}`)}\n${spaceOut})`
      : `${elementBase}${tagName}(${attrsObjStr})`
    
    return element
  }
  JSXFragment ({ children, openingFragment }, col) {
    const openingElement = Object.assign(openingFragment, { name: { name: __Cffy_Frg_Name } })
    const childNodes = this.JSXElement({ children, openingElement }, col)
    return childNodes
  }
  JSXText ({ raw }) {
    const text = JSON.stringify(raw.replace(/(^(\s{2,}|[^ ]$)|\s{2,}$)/g, ''))
    return text !== '""' ? text : null
  }
  JSXIdentifier ({ name }) {
    return name
  }
}

/** @type {Record<string, (arg: {}, col: number) => string> & { FnExpression: (arg: {}, col: number) => string | string[] | boolean }>} */

/** 
 * @typedef {import('acorn')} acorn
 * @typedef {import('acorn-jsx')} acornJSX
 * @typedef {{ contents: string, scripts: string }} results
 * @typedef {(arg: { contents: string, acorn: acorn, acornJSX: acornJSX, fileDir: string }) => results} parseJSX
 * @typedef {(filePath: string, watching: boolean) => Promise<results>} buildFromPath
*/

/** @type {parseJSX} */
export const parseJSX = async ({ contents: jsxStr, acorn, acornJSX, fileDir }) => {
  const JSX = acorn.Parser.extend(acornJSX())
  const scriptDeclarations = []
  let scriptStart = 0
  let scriptEnd = 0
  let inBrowserScript = false
    
  const { body } = JSX.parse(jsxStr, {
    ecmaVersion: 'latest',
    sourceType: 'module',
    preserveParens: true,
    locations: true,
    ranges: true,
    onComment: (isBlock = false, text = '', _ = 0, __ = 0, startLine = { line: 0 }, endLine = { line: 0 }) => {
      if (isBlock) return 
      
      if (!text.startsWith('---')) return
      
      if (!inBrowserScript) {
        inBrowserScript = true
        scriptStart = startLine.line
        return 
      }
      
      inBrowserScript = false
      scriptEnd = endLine.line
    }
  })
  
  const nodesStr = await Promise.all(body.map(async (node = null) => {
    const { type, loc } = node
    const isScript = loc.start.line > scriptStart && loc.end.line < scriptEnd
    const transformations = new TransformAST(isScript, fileDir)
    
    const nodeStr = await new Promise(res => res(transformations[type](node, 0)))
      .catch(err => console.error(err))
    //const compId = `__${crypto.randomUUID().replace(/-/g, '_')}`
    //const compDecl = `const ${compId} = ${nodeStr};`
    
    if (isScript) {    
      scriptDeclarations.push(nodeStr)
      return []
    }
    //console.log(node);
    return nodeStr
  })).then(arr => arr.flat())

  const contents = nodesStr.join(';\n')
  const scripts = scriptDeclarations.join(';\n')
  
  return { scripts, contents }
}