ALTER TABLE musician_profiles
  ADD COLUMN starting_price NUMERIC(12, 2) CHECK (starting_price IS NULL OR starting_price >= 0),
  ADD COLUMN event_types TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN profile_image_url TEXT;
