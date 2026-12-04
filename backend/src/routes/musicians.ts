import { Router, type NextFunction, type Response } from 'express'
import { z } from 'zod'
import { pool } from '../db/pool.js'
import type { AuthenticatedUser } from '../middleware/auth.js'

const router = Router()
const regionCodeSchema = z.string().regex(/^\d{2}0{7}$/)
const provinceCodeSchema = z.string().regex(/^\d{4}0{5}$/)
const cityMunicipalityCodeSchema = z.string().regex(/^\d{7}00$/)
function getYouTubeVideoId(value: string): string | null {
  try {
    const url = new URL(value)
    if (!['http:', 'https:'].includes(url.protocol)) return null

    let videoId: string | null = null
    if (url.hostname === 'youtu.be') {
      videoId = url.pathname.split('/').filter(Boolean)[0] ?? null
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(url.hostname)) {
      videoId = url.pathname === '/watch'
        ? url.searchParams.get('v')
        : url.pathname.match(/^\/(?:embed|shorts|live)\/([^/]+)/)?.[1] ?? null
    }

    return videoId !== null && /^[A-Za-z0-9_-]{11}$/.test(videoId) ? videoId : null
  } catch {
    return null
  }
}

const youtubeVideoUrlSchema = z.string().trim().max(2048).url()
  .refine((value) => getYouTubeVideoId(value) !== null, 'Enter a valid YouTube video link.')
  .transform((value) => {
    const videoId = getYouTubeVideoId(value)
    return videoId ? `https://www.youtube.com/watch?v=${videoId}` : value
  })
export const searchSchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  event: z.string().trim().max(80).optional(),
  genre: z.string().trim().max(80).optional(),
  genres: z.string().trim().max(1619).optional(),
  location: z.string().trim().max(120).optional(),
  regionCode: regionCodeSchema.optional(),
  provinceCode: provinceCodeSchema.optional(),
  cityMunicipalityCode: cityMunicipalityCodeSchema.optional(),
  minPrice: z.coerce.number().finite().min(0).max(100000000).optional(),
  maxPrice: z.coerce.number().finite().min(0).max(100000000).optional(),
  sort: z.enum(['name', 'price_asc', 'price_desc']).optional().default('name'),
}).superRefine((filters, context) => {
  if (filters.provinceCode && !filters.regionCode) {
    context.addIssue({ code: 'custom', path: ['regionCode'], message: 'Select a region for this province.' })
  }
  if (filters.cityMunicipalityCode && !filters.regionCode) {
    context.addIssue({ code: 'custom', path: ['regionCode'], message: 'Select a region for this city or municipality.' })
  }
  if (filters.regionCode && filters.provinceCode && filters.regionCode.slice(0, 2) !== filters.provinceCode.slice(0, 2)) {
    context.addIssue({ code: 'custom', path: ['provinceCode'], message: 'The province does not belong to the selected region.' })
  }
  if (filters.regionCode && filters.cityMunicipalityCode && filters.regionCode.slice(0, 2) !== filters.cityMunicipalityCode.slice(0, 2)) {
    context.addIssue({ code: 'custom', path: ['cityMunicipalityCode'], message: 'The city or municipality does not belong to the selected region.' })
  }
  if (filters.provinceCode && filters.cityMunicipalityCode && filters.provinceCode.slice(0, 4) !== filters.cityMunicipalityCode.slice(0, 4)) {
    context.addIssue({ code: 'custom', path: ['cityMunicipalityCode'], message: 'The city or municipality does not belong to the selected province.' })
  }
  const requestedGenres = filters.genres?.trim() ? filters.genres.split(',').map((genre) => genre.trim()) : []
  if (requestedGenres.length > 20 || requestedGenres.some((genre) => genre.length === 0 || genre.length > 80)) {
    context.addIssue({ code: 'custom', path: ['genres'], message: 'Choose up to 20 valid genres.' })
  }
  if (new Set(requestedGenres).size !== requestedGenres.length) {
    context.addIssue({ code: 'custom', path: ['genres'], message: 'Choose each genre only once.' })
  }
  if (filters.minPrice !== undefined && filters.maxPrice !== undefined && filters.minPrice > filters.maxPrice) {
    context.addIssue({ code: 'custom', path: ['maxPrice'], message: 'Maximum price must be greater than or equal to minimum price.' })
  }
})
const uniqueValues = (values: string[]) => new Set(values).size === values.length
export const profileSchema = z.object({
  stageName: z.string().trim().min(2).max(120),
  bio: z.string().trim().max(2000),
  genres: z.array(z.string().trim().min(1).max(50)).max(20).refine(uniqueValues, 'Choose each genre only once.'),
  city: z.string().trim().max(120),
  regionCode: regionCodeSchema.nullable().optional().default(null),
  provinceCode: provinceCodeSchema.nullable().optional().default(null),
  cityMunicipalityCode: cityMunicipalityCodeSchema.nullable().optional().default(null),
  startingPrice: z.number().finite().min(0).max(100000000).nullable(),
  eventTypes: z.array(z.string().trim().min(1).max(80)).max(25).refine(uniqueValues, 'Choose each event type only once.'),
  youtubeVideoUrl: youtubeVideoUrlSchema.nullable().optional().default(null),
}).superRefine((profile, context) => {
  if (profile.provinceCode && !profile.regionCode) {
    context.addIssue({ code: 'custom', path: ['regionCode'], message: 'Select a region for this province.' })
  }
  if (profile.cityMunicipalityCode && !profile.regionCode) {
    context.addIssue({ code: 'custom', path: ['regionCode'], message: 'Select a region for this city or municipality.' })
  }
  if (profile.regionCode && profile.provinceCode && profile.regionCode.slice(0, 2) !== profile.provinceCode.slice(0, 2)) {
    context.addIssue({ code: 'custom', path: ['provinceCode'], message: 'The province does not belong to the selected region.' })
  }
  if (profile.regionCode && profile.cityMunicipalityCode && profile.regionCode.slice(0, 2) !== profile.cityMunicipalityCode.slice(0, 2)) {
    context.addIssue({ code: 'custom', path: ['cityMunicipalityCode'], message: 'The city or municipality does not belong to the selected region.' })
  }
  if (profile.provinceCode && profile.cityMunicipalityCode && profile.provinceCode.slice(0, 4) !== profile.cityMunicipalityCode.slice(0, 4)) {
    context.addIssue({ code: 'custom', path: ['cityMunicipalityCode'], message: 'The city or municipality does not belong to the selected province.' })
  }
})
const completeProfilePredicate = `
  AND NULLIF(BTRIM(p.stage_name), '') IS NOT NULL
  AND CARDINALITY(p.genres) > 0
  AND NULLIF(BTRIM(p.city), '') IS NOT NULL
`

function isMusician(user: AuthenticatedUser | undefined): user is AuthenticatedUser {
  return user?.role === 'musician'
}

router.get('/', async (req, res, next) => {
  const parsed = searchSchema.safeParse(req.query)
  if (!parsed.success) {
    res.status(400).json({ message: 'Check the musician search filters and try again.' })
    return
  }

  const {
    search,
    event,
    genre,
    genres,
    location,
    regionCode,
    provinceCode,
    cityMunicipalityCode,
    minPrice,
    maxPrice,
    sort,
  } = parsed.data
  const selectedGenres = genres?.trim()
    ? genres.split(',').map((value) => value.trim())
    : genre ? [genre] : []
  const orderBy = sort === 'price_asc'
    ? 'p.starting_price ASC NULLS LAST, p.stage_name ASC'
    : sort === 'price_desc'
      ? 'p.starting_price DESC NULLS LAST, p.stage_name ASC'
      : 'p.stage_name ASC'

  try {
    const result = await pool.query(
      `SELECT u.id, p.stage_name, p.bio, p.genres, p.city, p.region_code,
              p.province_code, p.city_municipality_code, p.starting_price,
              p.event_types, p.profile_image_url, p.youtube_video_url
       FROM users u
       JOIN musician_profiles p ON p.user_id = u.id
       WHERE u.role = 'musician' AND u.is_active = TRUE
         ${completeProfilePredicate}
         AND ($1 = '' OR p.stage_name ILIKE $2 OR p.bio ILIKE $2 OR p.city ILIKE $2
              OR EXISTS (SELECT 1 FROM unnest(p.genres) AS g(value) WHERE g.value ILIKE $2))
         AND ($3::text IS NULL OR $3 = ANY(p.event_types))
         AND ($4::text[] IS NULL OR EXISTS (
              SELECT 1
              FROM unnest(p.genres) AS profile_genre(value)
              JOIN unnest($4::text[]) AS selected_genre(value)
                ON LOWER(profile_genre.value) = LOWER(selected_genre.value)
         ))
         AND ($5::text IS NULL OR p.city ILIKE $6)
         AND ($7::text IS NULL OR p.region_code = $7)
         AND ($8::text IS NULL OR p.province_code = $8)
         AND ($9::text IS NULL OR p.city_municipality_code = $9)
         AND ($10::numeric IS NULL OR p.starting_price >= $10)
         AND ($11::numeric IS NULL OR p.starting_price <= $11)
       ORDER BY ${orderBy}
       LIMIT 100`,
      [
        search,
        `%${search}%`,
        event ?? null,
        selectedGenres.length ? selectedGenres : null,
        location ?? null,
        location ? `%${location}%` : null,
        regionCode ?? null,
        provinceCode ?? null,
        cityMunicipalityCode ?? null,
        minPrice ?? null,
        maxPrice ?? null,
      ],
    )
    res.setHeader('Cache-Control', 'no-store')
    res.json({ musicians: result.rows })
  } catch (error) {
    next(error)
  }
})

router.get('/featured', async (_req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT u.id, p.stage_name, p.bio, p.genres, p.city, p.region_code,
              p.province_code, p.city_municipality_code, p.starting_price,
              p.event_types, p.profile_image_url, p.youtube_video_url
       FROM users u
       JOIN musician_profiles p ON p.user_id = u.id
       WHERE u.role = 'musician' AND u.is_active = TRUE
         ${completeProfilePredicate}
       ORDER BY p.stage_name ASC
       LIMIT 12`,
    )
    res.setHeader('Cache-Control', 'no-store')
    res.json({ musicians: result.rows })
  } catch (error) {
    next(error)
  }
})

router.get('/me/profile', async (req, res, next) => {
  if (!isMusician(req.user)) {
    res.status(403).json({ message: 'A musician account is required.' })
    return
  }
  await sendMusicianProfile(req.user.id, res, next, false)
})

router.patch('/me/profile', async (req, res, next) => {
  if (!isMusician(req.user)) {
    res.status(403).json({ message: 'A musician account is required.' })
    return
  }
  const parsed = profileSchema.safeParse(req.body)
  if (!parsed.success) {
    res.status(400).json({ message: parsed.error.issues[0]?.message ?? 'Check the profile details and try again.' })
    return
  }
  const profile = parsed.data
  try {
    const result = await pool.query(
      `INSERT INTO musician_profiles (
         user_id, stage_name, bio, genres, city, region_code, province_code,
         city_municipality_code, starting_price, event_types, youtube_video_url, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
       ON CONFLICT (user_id) DO UPDATE
       SET stage_name = EXCLUDED.stage_name, bio = EXCLUDED.bio,
           genres = EXCLUDED.genres, city = EXCLUDED.city,
           region_code = EXCLUDED.region_code, province_code = EXCLUDED.province_code,
           city_municipality_code = EXCLUDED.city_municipality_code,
           starting_price = EXCLUDED.starting_price, event_types = EXCLUDED.event_types,
           youtube_video_url = EXCLUDED.youtube_video_url,
           updated_at = NOW()
       RETURNING user_id AS id, stage_name, bio, genres, city, region_code,
                 province_code, city_municipality_code, starting_price,
                 event_types, profile_image_url, youtube_video_url`,
      [
        req.user.id,
        profile.stageName,
        profile.bio,
        profile.genres,
        profile.city,
        profile.regionCode,
        profile.provinceCode,
        profile.cityMunicipalityCode,
        profile.startingPrice,
        profile.eventTypes,
        profile.youtubeVideoUrl,
      ],
    )
    if (!result.rows[0]) {
      res.status(404).json({ message: 'Musician profile not found.' })
      return
    }
    res.setHeader('Cache-Control', 'no-store')
    res.json({ musician: result.rows[0] })
  } catch (error) {
    next(error)
  }
})

router.get('/:id', async (req, res, next) => {
  const id = z.string().uuid().safeParse(req.params.id)
  if (!id.success) {
    res.status(400).json({ message: 'Invalid musician ID.' })
    return
  }
  await sendMusicianProfile(id.data, res, next)
})

async function sendMusicianProfile(
  id: string,
  res: Response,
  next: NextFunction,
  requireCompleteProfile = true,
) {
  try {
    const result = await pool.query(
      `SELECT u.id, p.stage_name, p.bio, p.genres, p.city, p.region_code,
              p.province_code, p.city_municipality_code, p.starting_price,
              p.event_types, p.profile_image_url, p.youtube_video_url
       FROM users u
       JOIN musician_profiles p ON p.user_id = u.id
       WHERE u.id = $1 AND u.role = 'musician' AND u.is_active = TRUE
         ${requireCompleteProfile ? completeProfilePredicate : ''}`,
      [id],
    )
    const musician = result.rows[0]
    if (!musician) {
      res.status(404).json({ message: 'Musician profile not found.' })
      return
    }
    res.setHeader('Cache-Control', 'no-store')
    res.json({ musician })
  } catch (error) {
    next(error)
  }
}

export default router
