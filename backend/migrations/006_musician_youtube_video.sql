ALTER TABLE musician_profiles
  ADD COLUMN youtube_video_url TEXT
    CHECK (
      youtube_video_url IS NULL OR
      youtube_video_url ~ '^https://www\.youtube\.com/watch\?v=[A-Za-z0-9_-]{11}$'
    );
