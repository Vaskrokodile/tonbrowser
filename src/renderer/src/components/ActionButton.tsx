export function ActionButton({
  onClick,
  title,
  ariaLabel,
  children,
  active
}: {
  onClick: () => void
  title: string
  ariaLabel: string
  children: React.ReactNode
  active?: boolean
}) {
  return (
    <button
      onClick={onClick}
      className={`h-8 w-8 rounded-lg flex items-center justify-center transition-all duration-150 ${
        active
          ? 'text-accent bg-accent-soft'
          : 'text-ink-500 hover:text-ink-800 hover:bg-surface-300/50'
      }`}
      aria-label={ariaLabel}
      title={title}
    >
      {children}
    </button>
  )
}
