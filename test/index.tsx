import Styles from "./index.css"
import { Button } from "./Button.tsx"

export const App = () => {
  const title = "JSX Cffy Static"

  return (
    <>
      <Styles media="all" />
      <h1>{title}</h1>
      <Button id="btn">Click</Button>
    </>
  )
}