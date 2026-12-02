import { useId, useMemo, useState } from 'react'
import type { SearchableOption } from './SearchableSelect'

export default function SearchableMultiSelect({
  label,
  values,
  options,
  placeholder,
  onChange,
}: {
  label: string
  values: string[]
  options: SearchableOption[]
  placeholder: string
  onChange: (values: string[]) => void
}) {
  const inputId = useId()
  const listId = useId()
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const visibleOptions = useMemo(() => {
    const normalizedQuery = query.trim().toLocaleLowerCase()
    return options.filter((option) => !normalizedQuery || option.label.toLocaleLowerCase().includes(normalizedQuery))
  }, [options, query])

  function toggle(value: string) {
    onChange(values.includes(value) ? values.filter((item) => item !== value) : [...values, value])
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
        value={query}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onChange={(event) => {
          setQuery(event.target.value)
          setOpen(true)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setOpen(false)
        }}
        placeholder={placeholder}
        className="mt-2 w-full rounded-xl border border-[#303642] bg-[#111827] px-3 py-3 text-sm text-white placeholder:text-slate-500 outline-none transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
      />
      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {values.map((value) => {
            const option = options.find((item) => item.value === value)
            return (
              <button
                key={value}
                type="button"
                onClick={() => toggle(value)}
                aria-label={`Remove ${option?.label ?? value}`}
                className="rounded-full border border-blue-500/40 bg-blue-600/15 px-3 py-1 text-xs font-medium text-blue-200 transition hover:bg-blue-600/25"
              >
                {option?.label ?? value} ×
              </button>
            )
          })}
        </div>
      )}
      {open && (
        <div className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-[#303642] bg-[#1B1F29] shadow-xl shadow-black/30">
          <div id={listId} role="listbox" aria-label={`${label} options`} aria-multiselectable="true" className="max-h-60 overflow-y-auto p-1">
            {visibleOptions.length > 0 ? visibleOptions.map((option) => (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={values.includes(option.value)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  toggle(option.value)
                  setQuery('')
                  setOpen(false)
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition hover:bg-blue-600/20 ${values.includes(option.value) ? 'text-blue-200' : 'text-slate-200'}`}
              >
                <span aria-hidden="true" className={`grid h-4 w-4 place-items-center rounded border text-[10px] ${values.includes(option.value) ? 'border-blue-400 bg-blue-600 text-white' : 'border-slate-500'}`}>
                  {values.includes(option.value) ? '✓' : ''}
                </span>
                {option.label}
              </button>
            )) : (
              <p className="px-3 py-3 text-sm text-slate-400">No matching options.</p>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
