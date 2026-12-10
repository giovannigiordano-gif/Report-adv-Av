import {
  pgTable, uuid, text, boolean, timestamp, jsonb, integer, date, pgEnum, index, primaryKey, customType,
} from "drizzle-orm/pg-core";

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() { return "bytea"; },
});

export const roleEnum = pgEnum("role", ["admin", "coach"]);
export const frequencyEnum = pgEnum("schedule_frequency", ["weekly", "monthly", "every_n_days"]);
export const periodKindEnum = pgEnum("schedule_period_kind", ["last_7_days", "previous_week", "last_30_days", "previous_month"]);
export const reportStatusEnum = pgEnum("report_status", ["generated", "sending", "sent", "failed"]);
export const triggerEnum = pgEnum("report_trigger", ["manual", "schedule"]);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  phone: text("phone"),
  role: roleEnum("role").notNull().default("coach"),
  passwordHash: text("password_hash").notNull(),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: text("id").primaryKey(), // sha256 del token in cookie
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const clients = pgTable("clients", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  logoData: text("logo_data"), // data URL (PNG/JPEG/SVG rasterizzato) del logo cliente, opzionale
  adAccountId: text("ad_account_id"), // es. act_123456 (o demo_*)
  adAccountName: text("ad_account_name"),
  igUserId: text("ig_user_id"),
  igUsername: text("ig_username"),
  igPictureUrl: text("ig_picture_url"),
  coachId: uuid("coach_id").references(() => users.id, { onDelete: "set null" }),
  recipients: jsonb("recipients").$type<string[]>().notNull().default([]),
  active: boolean("active").notNull().default(true),
  demoProfile: text("demo_profile"), // se valorizzato il cliente usa dati demo
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("clients_coach_idx").on(t.coachId)]);

export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  encrypted: boolean("encrypted").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Cache generica (insights Meta/Instagram, miniature, ecc.). */
export const cacheEntries = pgTable("cache_entries", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  fetchedAt: timestamp("fetched_at", { withTimezone: true }).notNull().defaultNow(),
});

export const analyses = pgTable("analyses", {
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  since: date("since", { mode: "string" }).notNull(),
  until: date("until", { mode: "string" }).notNull(),
  text: text("text").notNull(),
  source: text("source").notNull().default("ai"), // ai | template | manual
  updatedBy: uuid("updated_by").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [primaryKey({ columns: [t.clientId, t.since, t.until] })]);

export const schedules = pgTable("schedules", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  frequency: frequencyEnum("frequency").notNull(),
  weekday: integer("weekday"), // 1=lunedì … 7=domenica
  dayOfMonth: integer("day_of_month"), // 1..31 (se il mese è più corto, ultimo giorno)
  everyNDays: integer("every_n_days"),
  anchorDate: date("anchor_date", { mode: "string" }), // inizio conteggio per "ogni N giorni"
  timeOfDay: text("time_of_day").notNull().default("09:00"), // HH:MM
  timezone: text("timezone").notNull().default("Europe/Rome"),
  periodKind: periodKindEnum("period_kind").notNull().default("previous_week"),
  recipients: jsonb("recipients").$type<string[]>().notNull().default([]), // vuoto = destinatari del cliente
  ccCoach: boolean("cc_coach").notNull().default(true),
  generateAnalysis: boolean("generate_analysis").notNull().default(true),
  active: boolean("active").notNull().default(true),
  nextRunAt: timestamp("next_run_at", { withTimezone: true }),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastStatus: text("last_status"),
  lastError: text("last_error"),
  retryCount: integer("retry_count").notNull().default(0),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("schedules_next_idx").on(t.active, t.nextRunAt), index("schedules_client_idx").on(t.clientId)]);

export const reports = pgTable("reports", {
  id: uuid("id").primaryKey().defaultRandom(),
  clientId: uuid("client_id").notNull().references(() => clients.id, { onDelete: "cascade" }),
  scheduleId: uuid("schedule_id").references(() => schedules.id, { onDelete: "set null" }),
  since: date("since", { mode: "string" }).notNull(),
  until: date("until", { mode: "string" }).notNull(),
  filename: text("filename").notNull(),
  pdfUrl: text("pdf_url"), // Vercel Blob (privato) se configurato
  pdfData: bytea("pdf_data"), // fallback: PDF salvato nel DB
  analysis: text("analysis"),
  status: reportStatusEnum("status").notNull().default("generated"),
  trigger: triggerEnum("trigger").notNull().default("manual"),
  recipients: jsonb("recipients").$type<string[]>().notNull().default([]),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  error: text("error"),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("reports_client_idx").on(t.clientId, t.createdAt)]);

export type User = typeof users.$inferSelect;
export type Client = typeof clients.$inferSelect;
export type Schedule = typeof schedules.$inferSelect;
export type Report = typeof reports.$inferSelect;

/* ───────── Connettore Claude (OAuth + MCP) ───────── */

/** Client OAuth registrati dinamicamente da Claude (RFC 7591). */
export const oauthClients = pgTable("oauth_clients", {
  id: text("id").primaryKey(),
  name: text("name"),
  redirectUris: jsonb("redirect_uris").$type<string[]>().notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Codici di autorizzazione monouso (salvati come hash). */
export const oauthCodes = pgTable("oauth_codes", {
  codeHash: text("code_hash").primaryKey(),
  clientId: text("client_id").notNull(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  redirectUri: text("redirect_uri").notNull(),
  codeChallenge: text("code_challenge").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

/** Un collegamento Claude ↔ coach: token di accesso e refresh (solo hash). Revocabile. */
export const claudeGrants = pgTable("claude_grants", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  clientId: text("client_id").notNull(),
  accessHash: text("access_hash").notNull(),
  accessExpiresAt: timestamp("access_expires_at", { withTimezone: true }).notNull(),
  refreshHash: text("refresh_hash").notNull(),
  refreshExpiresAt: timestamp("refresh_expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (t) => [index("claude_grants_user_idx").on(t.userId), index("claude_grants_access_idx").on(t.accessHash), index("claude_grants_refresh_idx").on(t.refreshHash)]);
