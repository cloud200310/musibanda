BEGIN;

DO $$
BEGIN
  IF current_database() <> 'railway' THEN
    RAISE EXCEPTION 'Refusing destructive reset: expected database "railway", connected to "%".', current_database();
  END IF;
END;
$$;

DO $$
BEGIN
  IF to_regclass('public.musibanda_migration_history') IS NOT NULL THEN
    RAISE EXCEPTION 'Refusing migration 008: public.musibanda_migration_history exists. Inspect its purpose and resolve it manually; this migration will not modify or delete it.';
  END IF;
END;
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'user_id'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'musician_profiles'
      AND column_name = 'musician_profile_id'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'bookings' AND column_name = 'booking_id'
  ) THEN
    RAISE EXCEPTION 'Migration 008 appears to have already been applied; refusing to reset data again.';
  END IF;
END;
$$;

SET LOCAL search_path TO public;

DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS user_profile_images;
DROP TABLE IF EXISTS notifications;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS bookings;
DROP TABLE IF EXISTS musician_profiles;
DROP TABLE IF EXISTS users;

CREATE TABLE users (
  user_id UUID PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  middle_name VARCHAR(100),
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  contact_number VARCHAR(38),
  role VARCHAR(30) NOT NULL,
  account_status VARCHAR(30) NOT NULL DEFAULT 'active',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX users_email_lower_unique ON users (LOWER(email));
CREATE INDEX users_role_created_at_idx ON users (role, created_at DESC);

CREATE TABLE sessions (
  token_hash CHAR(64) PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);

CREATE TABLE musician_profiles (
  musician_profile_id UUID PRIMARY KEY,
  user_id UUID NOT NULL UNIQUE REFERENCES users(user_id),
  stage_name VARCHAR(150) NOT NULL,
  bio TEXT,
  genres TEXT[] DEFAULT '{}',
  starting_price DECIMAL(10, 2),
  event_types TEXT[] DEFAULT '{}',
  city_municipality VARCHAR(100),
  province VARCHAR(100),
  profile_image_url TEXT,
  youtube_video_url TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX musician_profiles_city_municipality_idx ON musician_profiles (city_municipality);
CREATE INDEX musician_profiles_province_idx ON musician_profiles (province);

CREATE TABLE bookings (
  booking_id UUID PRIMARY KEY,
  customer_id UUID NOT NULL REFERENCES users(user_id),
  musician_id UUID NOT NULL REFERENCES users(user_id),
  event_date DATE NOT NULL,
  start_time TIME NOT NULL,
  duration DECIMAL(5, 2) NOT NULL,
  street VARCHAR(150) NOT NULL,
  barangay VARCHAR(100) NOT NULL,
  city_municipality VARCHAR(100) NOT NULL,
  province VARCHAR(100) NOT NULL,
  postal_code VARCHAR(20),
  event_type VARCHAR(100),
  event_details TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX bookings_created_at_idx ON bookings (created_at DESC);
CREATE INDEX bookings_status_created_at_idx ON bookings (status, created_at DESC);
CREATE INDEX bookings_event_schedule_idx ON bookings (event_date, start_time);
CREATE INDEX bookings_customer_created_at_idx ON bookings (customer_id, created_at DESC);
CREATE INDEX bookings_musician_status_schedule_idx
  ON bookings (musician_id, status, event_date, start_time);

DO $$
DECLARE
  unexpected_tables TEXT;
BEGIN
  SELECT string_agg(tablename, ', ' ORDER BY tablename)
  INTO unexpected_tables
  FROM pg_catalog.pg_tables
  WHERE schemaname = 'public'
    AND tablename NOT IN ('users', 'musician_profiles', 'bookings', 'sessions');

  IF unexpected_tables IS NOT NULL THEN
    RAISE EXCEPTION 'Unexpected public tables remain after reset: %', unexpected_tables;
  END IF;
END;
$$;

COMMIT;
