CREATE TABLE IF NOT EXISTS companion_installations (
  installation_id text PRIMARY KEY,
  device_model text NOT NULL DEFAULT 'EYEVUE CY03-71AA',
  device_type text NOT NULL DEFAULT 'TK80121',
  firmware_version text NOT NULL DEFAULT 'V1.5.7',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS companion_privacy_preferences (
  installation_id text PRIMARY KEY REFERENCES companion_installations(installation_id) ON DELETE CASCADE,
  cloud_ai_consent boolean NOT NULL DEFAULT false,
  photo_analysis_consent boolean NOT NULL DEFAULT false,
  voice_consent boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);
