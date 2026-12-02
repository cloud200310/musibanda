import { useEffect, useState } from 'react'
import SearchableSelect, { type SearchableOption } from './SearchableSelect'
import {
  emptyPhilippineLocation,
  loadPhilippineLocationData,
  type PhilippineLocationData,
  type PhilippineLocationSelection,
} from '../lib/philippineLocations'

export default function PhilippineLocationPicker({
  value,
  onChange,
}: {
  value: PhilippineLocationSelection
  onChange: (value: PhilippineLocationSelection) => void
}) {
  const [locationData, setLocationData] = useState<PhilippineLocationData | null>(null)
  const [loadError, setLoadError] = useState('')

  useEffect(() => {
    let active = true
    loadPhilippineLocationData()
      .then((data) => {
        if (active) setLocationData(data)
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Could not load Philippine locations.')
      })
    return () => {
      active = false
    }
  }, [])

  if (loadError) return <p role="alert" className="text-sm text-rose-300">Philippine locations could not be loaded. {loadError}</p>
  if (!locationData) return <p role="status" className="text-sm text-slate-400">Loading Philippine locations…</p>

  const regionProvinces = locationData.provinces.filter((province) => province.regionCode === value.regionCode)
  const regionHasProvinces = regionProvinces.length > 0
  const cityLocations = locationData.citiesMunicipalities.filter((locality) => (
    locality.regionCode === value.regionCode
    && (!regionHasProvinces || !value.provinceCode || locality.provinceCode === value.provinceCode)
  ))
  const regionOptions: SearchableOption[] = locationData.regions.map(({ code, name }) => ({ value: code, label: name }))
  const provinceOptions = regionProvinces.map(({ code, name }) => ({ value: code, label: name }))
  const cityOptions = cityLocations.map(({ code, name }) => ({ value: code, label: name }))
  const selectedLocality = locationData.citiesMunicipalities.find((item) => item.code === value.cityMunicipalityCode)

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <SearchableSelect
        label="Region"
        value={value.regionCode}
        options={regionOptions}
        placeholder="Search regions"
        onChange={(regionCode) => onChange({
          regionCode,
          provinceCode: '',
          cityMunicipalityCode: '',
          city: '',
        })}
      />
      <SearchableSelect
        label="Province"
        value={value.provinceCode}
        options={provinceOptions}
        placeholder={regionHasProvinces ? 'Search provinces' : 'No province for this region'}
        disabled={!value.regionCode || !regionHasProvinces}
        onChange={(provinceCode) => onChange({
          ...value,
          provinceCode,
          cityMunicipalityCode: '',
          city: '',
        })}
      />
      <SearchableSelect
        label="City or municipality"
        value={value.cityMunicipalityCode}
        options={cityOptions}
        placeholder="Search cities or municipalities"
        disabled={!value.regionCode || (regionHasProvinces && !value.provinceCode)}
        onChange={(cityMunicipalityCode) => {
          const locality = locationData.citiesMunicipalities.find((item) => item.code === cityMunicipalityCode)
          if (!locality) return
          onChange({
            ...value,
            provinceCode: locality.provinceCode ?? '',
            cityMunicipalityCode,
            city: locality.name,
          })
        }}
      />
      {value.city && !selectedLocality && (
        <p className="text-xs text-amber-200 sm:col-span-3">
          Previously saved location: {value.city}. Choose a location from the official list to enable structured filters.
        </p>
      )}
      {(value.regionCode || value.provinceCode || value.cityMunicipalityCode) && (
        <button
          type="button"
          onClick={() => onChange(emptyPhilippineLocation)}
          className="justify-self-start text-xs font-semibold text-slate-400 transition hover:text-white sm:col-span-3"
        >
          Clear location
        </button>
      )}
    </div>
  )
}
