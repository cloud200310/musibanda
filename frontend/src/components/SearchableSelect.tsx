import { useId, useMemo, useState } from 'react'

export type SearchableOption = {
  value: string
  label: string
}

export default function SearchableSelect({
  label,
  value,
  options,
  placeholder,
  disabled = false,
  onChange,
}: {
  label: string
  value: string
  options: SearchableOption[]
  placeholder: string
  disabled?: boolean
  onChange: (value: string) => void
}) {
  const inputId = useId()
  const listId = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const selectedLabel = options.find((option) => option.value === value)?.label ?? ''
  const visibleOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    return options
      .filter((option) => !normalizedQuery || option.label.toLocaleLowerCase().includes(normalizedQuery))
      .slice(0, 100)
  }, [options, query])

  function closeAfterBlur() {
    window.setTimeout(() => setOpen(false), 120)
  }

  return (
    <div className="relative min-w-0">
      <label htmlFor={inputId} className="block text-xs font-semibold text-slate-300">{label}</label>
      <input
        id={inputId}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listId}
        autoComplete="off"
        disabled={disabled}
        value={open ? query : selectedLabel}
        onFocus={() => {
          setQuery('')
          setOpen(true)
        }}
        onBlur={closeAfterBlur}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false)
        }}
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15 disabled:cursor-not-allowed disabled:opacity-50"
      />
      {open && !disabled && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-[#303642] bg-[#1B1F29] shadow-xl shadow-black/30">
          <div id={listId} role="listbox" aria-label={`${label} options`} className="max-h-60 overflow-y-auto p-1">
            {visibleOptions.length > 0 ? visibleOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={option.value === value}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(option.value)
                  setQuery('')
                  setOpen(false)
                }}
                className={`block w-full rounded-lg px-3 py-2 text-left text-sm transition hover:bg-blue-600/20 hover:text-blue-200 ${option.value === value ? 'bg-blue-600/15 text-blue-200' : 'text-slate-200'}`}
              >
                {option.label}
              </button>
            )) : (
              <p className="px-3 py-3 text-sm text-slate-400">No matching options.</p>
            )}
          </div>
          {options.length > 100 && visibleOptions.length === 100 && (
            <p className="border-t border-[#303642] px-3 py-2 text-xs text-slate-400">Showing the first 100 matches. Type to narrow the results.</p>
          )}
        </div>
      )}
    </div>
  )
}
