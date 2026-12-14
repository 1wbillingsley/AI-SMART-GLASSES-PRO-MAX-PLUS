import { boolean, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const companionInstallations = pgTable('companion_installations', {
  installationId: text('installation_id').primaryKey(),
  deviceModel: text('device_model').notNull().default('EYEVUE CY03-71AA'),
  deviceType: text('device_type').notNull().default('TK80121'),
  firmwareVersion: text('firmware_version').notNull().default('V1.5.7'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const companionPrivacyPreferences = pgTable('companion_privacy_preferences', {
  installationId: text('installation_id')
    .primaryKey()
    .references(() => companionInstallations.installationId, { onDelete: 'cascade' }),
  cloudAiConsent: boolean('cloud_ai_consent').notNull().default(false),
  photoAnalysisConsent: boolean('photo_analysis_consent').notNull().default(false),
  voiceConsent: boolean('voice_consent').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type CompanionInstallation = typeof companionInstallations.$inferSelect;
export type CompanionPrivacyPreference = typeof companionPrivacyPreferences.$inferSelect;
