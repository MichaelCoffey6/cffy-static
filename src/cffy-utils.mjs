/** 
 * @typedef {string | __Cffy_Child} Child
 * @typedef {
   Record<
     Omit<keyof HTMLElementTagNameMap, 'children'>, string
   > & { children?: Child | Child[], className?: string, __Cffy_File_Dir?: string, selfClosing?: boolean }
 } Attrs
 * @typedef {{ __Cffy_Attrs: Attrs } & Record<string, Child>} AttrsObj
 * @typedef {Child[]} Children
 * @typedef {[attributes: AttrsObj, ...children: Children]} JSXElementArgs
 * @typedef {(...args: JSXElementArgs) => __Cffy_Child | Child[]} JSXElement
 */

export const __Cffy_Utils_Name = "__Cffy_Utils"
export const __Cffy_Tags_Parse_Name = `__Cffy_Tags_Parse`
export const __Cffy_Component_Name = `__Cffy_Component`
export const __Cffy_Frg_Name = `__Cffy_Frg`
export const __Cffy_Custom_Element_Separator = "__Cffy_CE_Sep"
export const isNode = typeof process !== 'undefined' && process.versions?.node

/** @extends Array<__Cffy_Child> */
class __Cffy_Children extends Array {
  async join () {
    const children = await Promise.all(
      Array.from(this, child => child.join())
    )
      
    return children.join('\n')
  }
}

export class __Cffy_Child {
  /** @type {(
    opening: string,
    children: Child[] | Promise<Child[]>,
    closing: string,
    selfClosing: boolean,
    nameComponent: string
  ) => __Cffy_Child} */
  constructor (opening, children, closing, selfClosing = false, nameComponent = '') {
    this.opening = opening
    this.selfClosing = selfClosing
    
    nameComponent && (this.nameComponent = nameComponent)

    if (!selfClosing) {
      this.children = children
      this.closing = closing
    }
  }

  /** @param {Child[]} childNodes */
  async getElement (childNodes) {
    const children = await Promise.all(
      childNodes?.map(child => {
        if (child instanceof __Cffy_Child) {
          return child.join()
        }
  
        return child
      }) ?? []
    )
    
    return this.selfClosing
      ? this.opening
      : [ this.opening, children, this.closing ].flat(Infinity).join(' ')
  }

  /** @type {() => Promise<string>} */
  async join () {
    const { children } = this
    
    if (children instanceof Promise) {
      //console.log(`Waiting \<${this.nameComponent} \\\>`)
      
      const childArr = await children.catch(err => {
        console.error(`\<${this.nameComponent} \\\> Rejected`)
        throw err
      })
      
      //console.log(`\<${this.nameComponent} \\\> Resolved`)
      
      const childNodes = [childArr].flat(Infinity)
      return this.getElement(childNodes)
    }
    
    return this.getElement(children)
  }
}

export const __Cffy_Utils = {
  [__Cffy_Tags_Parse_Name]: new Proxy({}, {
    /** @type {(_: {}, tag: keyof HTMLElementTagNameMap) => JSXElement} */
    get (_, tag) {
      /** @type {JSXElement} */
      return ({ __Cffy_Attrs: attrs, ...extraChildren }, ...childNodes) => {
        if (typeof tag !== 'string') throw new Error(`Type ${typeof tag} is not assignable to type string`)        

        const { children: childrenProp, className, selfClosing, __Cffy_File_Dir, ...elementAttributes } = attrs
        const childNodesFlat = childNodes.flat(Infinity)
        const tagName = tag.includes('_') ? tag.replaceAll(__Cffy_Custom_Element_Separator, '-') : tag
        
        const children = childNodesFlat.length 
          ? childNodesFlat.concat(Object.values(extraChildren ?? {}).flat(Infinity))
          : [ childrenProp ?? [], Object.values(extraChildren ?? {}) ].flat(Infinity)
        
        if (tag === __Cffy_Frg_Name) return __Cffy_Children.from(children)
        
        const attrsStr = (className != null ? Object.entries(elementAttributes).concat([['class', className]]) : Object.entries(elementAttributes))
          .map(([ attr, value ]) => {
            if ((attr === 'href' || attr === 'src') && value.startsWith('./')) {
              //console.log(__Cffy_File_Dir, value);
            }

            if (value === '') return attr
            return `${attr}="${value}"`
          })
          //.concat('__Cffy_Child')
          .join(' ')

        return selfClosing
          ? new __Cffy_Child(
            `\<${[tagName, attrsStr].flat().join(' ')} /\>`,
            null,
            null,
            selfClosing
          )
          : new __Cffy_Child(
            `\<${[tagName, attrsStr].flat().join(' ')}\>`,
            children,
            `\</${tagName}\>`,
            selfClosing
          )
      }
    }
  }),
  
  /** @param {Child[]} childNodes */
  //JSXFragment: (_ = null, ...childNodes) => childNodes,
  
  /** @param {(...args: JSXElementArgs) => __Cffy_Child | Child[] | Promise<__Cffy_Child | Child[]>} fn*/
  [__Cffy_Component_Name]: (name = '', fn) => {
    /** @type {JSXElement} */
    return (attributes = {}, ...childNodes) => {
      const { __Cffy_Attrs: attrs = {} } = attributes
      const children = childNodes.flat(Infinity)

      const res = fn(
        Object.assign(attrs, { children }), 
        children
      )

      if (res instanceof Promise) {
        return new __Cffy_Child(null, res, null, null, name)
      }
      
      return res
    }
  }
}

export const getTmpFile = async (contents = '') => {
  if (!isNode) {
    const blob = new Blob([contents], { type: 'text/javascript;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const clearURL = async () => URL.revokeObjectURL(url)
    return { url, clearURL }
  }

  const [{ writeFile, unlink }, { tmpdir }, { join }] = await Promise.all([
    import('node:fs/promises'),
    import('node:os'),
    import('node:path')
  ])

  const url = join(tmpdir(), `cffy-${crypto.randomUUID()}-tmp.mjs`)
  const clearURL = () => unlink(url)
  await writeFile(url, contents, 'utf8')
  return { url, clearURL }
}