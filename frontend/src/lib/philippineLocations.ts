export type PhilippineLocationData = {
  source: string
  regions: { code: string; name: string }[]
  provinces: { code: string; name: string; regionCode: string }[]
  citiesMunicipalities: {
    code: string
    name: string
    provinceCode: string | null
    regionCode: string
    isCity: boolean
    isMunicipality: boolean
  }[]
}

let locationDataPromise: Promise<PhilippineLocationData> | undefined

export function loadPhilippineLocationData() {
  if (!locationDataPromise) {
    locationDataPromise = import('../data/philippine-locations.json')
      .then((module) => module.default)
      .catch((error: unknown) => {
        locationDataPromise = undefined
        throw error
      })
  }
  return locationDataPromise
}

export type PhilippineLocationSelection = {
  regionCode: string
  provinceCode: string
  cityMunicipalityCode: string
  city: string
}

export const emptyPhilippineLocation: PhilippineLocationSelection = {
  regionCode: '',
  provinceCode: '',
  cityMunicipalityCode: '',
  city: '',
}
