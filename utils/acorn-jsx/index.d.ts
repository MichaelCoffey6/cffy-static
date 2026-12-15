import * as acorn from "acorn"
import jsx from "acorn-jsx"

declare const acornJSX: {
  acorn: typeof acorn,
  jsx: typeof jsx
}

export default acornJSX