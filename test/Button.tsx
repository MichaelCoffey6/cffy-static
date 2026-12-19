export const Button: React.FC<{ id: string, children: string }> = ({ id, children }) => {
  const className = "btn"

  return (
    <button id={id} className={className}>{children}</button>
  )
}