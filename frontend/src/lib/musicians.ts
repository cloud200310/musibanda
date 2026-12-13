export const musicGenres = [
  'Acoustic',
  'Alternative',
  'Blues',
  'Classical',
  'Country',
  'Disco',
  'Electronic',
  'Folk',
  'Funk',
  'Gospel',
  'Hip-Hop',
  'Indie',
  'Jazz',
  'K-Pop',
  'Latin',
  'Metal',
  'OPM',
  'Pop',
  'Punk',
  'R&B',
  'Reggae',
  'Religious',
  'Rock',
  'Soul',
  'Worship',
  'Other',
] as const

export type MusicianProfile = {
  id: string
  stage_name: string
  bio: string
  genres: string[]
  city_municipality: string | null
  province: string | null
  starting_price: string | null
  event_types: string[]
  profile_image_url: string | null
  youtube_video_url: string | null
}
