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
          ? 'text-accent bg-accent-soft border border-accent/30'
          : 'text-ink-600 hover:text-ink-900 hover:bg-white/10 border border-transparent'
      }`}
      aria-label={ariaLabel}
      title={title}
    >
      {children}
    </button>
  )
}
