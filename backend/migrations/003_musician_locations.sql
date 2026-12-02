ALTER TABLE musician_profiles
  ADD COLUMN region_code TEXT,
  ADD COLUMN province_code TEXT,
  ADD COLUMN city_municipality_code TEXT;

CREATE INDEX musician_profiles_region_code_idx ON musician_profiles (region_code);
CREATE INDEX musician_profiles_province_code_idx ON musician_profiles (province_code);
CREATE INDEX musician_profiles_city_municipality_code_idx ON musician_profiles (city_municipality_code);
