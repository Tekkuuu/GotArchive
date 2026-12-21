import {
	pgTable,
	primaryKey,
	foreignKey,
	index,
	pgEnum,
	uuid,
	text,
	integer,
	smallint,
	varchar,
	date,
	time,
	check,
	unique,
	boolean,
	timestamp,
	pgSchema
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import {
	ENTRY_TYPE_VALUES,
	FORMAT_VALUES,
	MENTION_TYPE_VALUES,
	SEASON_VALUES,
	USER_ROLE_VALUES
} from '../../enums';

export const typeSeason = pgEnum('typeSeason', SEASON_VALUES);
export const typeFormat = pgEnum('typeFormat', FORMAT_VALUES);
export const typeScheduleEntry = pgEnum('typeScheduleEntry', ENTRY_TYPE_VALUES);

export const bauthSchema = pgSchema('bauth');
export const typeUserRole = pgEnum('typeUserRole', USER_ROLE_VALUES);

export const genre = pgTable('genre', {
	genreId: uuid('genre_id').primaryKey().defaultRandom(),
	name: varchar('name').notNull().unique()
});

export const platform = pgTable(
	'platform',
	{
		platformId: uuid('platform_id').primaryKey().defaultRandom(),
		name: varchar('name').notNull(),
		url: varchar('url').notNull(),
		/** Full `<svg>` markup pasted from simple-icons; rendered as-is when present. */
		iconSvg: text('icon_svg'),
		/** Brand colour as `#rrggbb`; applied via `color` so the SVG inherits it. */
		iconColor: varchar('icon_color', { length: 7 })
	},
	(table) => [
		check(
			'check_icon_color_format',
			sql`${table.iconColor} IS NULL OR ${table.iconColor} ~ '^#[0-9a-fA-F]{6}$'`
		)
	]
);

export const anime = pgTable(
	'anime',
	{
		animeId: uuid('anime_id').primaryKey().defaultRandom(),
		titleNative: varchar('title_native').notNull(),
		titleRomaji: varchar('title_romaji'),
		titleEnglish: varchar('title_english'),
		logoUrl: varchar('logo_url'),
		shortTitle: varchar('short_title')
	},
	(table) => [
		unique('anime_titles_unique').on(table.titleNative, table.titleRomaji, table.titleEnglish)
	]
);

export const animeSeason = pgTable(
	'anime_season',
	{
		animeSeasonId: uuid('anime_season_id').primaryKey().defaultRandom(),
		animeId: uuid('anime_id').notNull(),
		sequence: smallint('sequence').notNull(),
		format: typeFormat('format').notNull(),
		titleNative: varchar('title_native').notNull(),
		titleRomaji: varchar('title_romaji'),
		titleEnglish: varchar('title_english'),
		shortTitle: varchar('short_title'),
		season: typeSeason('season'),
		year: smallint('year'),
		episodes: integer('episodes'),
		episodeProgress: integer('episode_progress').default(0).notNull(),
		// Episode numbers deliberately passed over (e.g. fillers). Stored as a set;
		// displayed/edited as a compact range string ("1-3,5,50-55").
		skippedEpisodes: smallint('skipped_episodes')
			.array()
			.notNull()
			.default(sql`'{}'::smallint[]`)
	},
	(table) => [
		unique('unique_anime_season').on(table.animeId, table.sequence),
		foreignKey({
			name: 'anime_fk',
			columns: [table.animeId],
			foreignColumns: [anime.animeId]
		}).onDelete('cascade')
	]
);

export const animeSeasonMetadata = pgTable(
	'anime_season_metadata',
	{
		animeSeasonMetadataId: uuid('anime_season_metadata_id').primaryKey().defaultRandom(),
		animeSeasonId: uuid('anime_season_id').notNull(),
		anilistId: integer('anilist_id'),
		malId: integer('mal_id'),
		note: text('note')
	},
	(table) => [
		foreignKey({
			name: 'anime_season_fk',
			columns: [table.animeSeasonId],
			foreignColumns: [animeSeason.animeSeasonId]
		}).onDelete('cascade'),
		// Metadata is consumed as 1:1 per season (see the leftJoins in the anime
		// loaders), so enforce exactly one metadata row per season.
		unique('unique_metadata_season').on(table.animeSeasonId),
		unique('unique_anilist_mal_combo').on(table.anilistId, table.malId)
	]
);

export const animeGenre = pgTable(
	'anime_genre',
	{
		animeId: uuid('anime_id').notNull(),
		genreId: uuid('genre_id').notNull()
	},
	(table) => [
		primaryKey({ columns: [table.animeId, table.genreId] }),
		foreignKey({
			name: 'anime_fk',
			columns: [table.animeId],
			foreignColumns: [anime.animeId]
		}).onDelete('cascade'),
		foreignKey({
			name: 'genre_fk',
			columns: [table.genreId],
			foreignColumns: [genre.genreId]
		}).onDelete('cascade')
	]
);

export const animeLink = pgTable(
	'anime_link',
	{
		animeId: uuid('anime_id').notNull(),
		url: varchar('url').notNull(),
		platformId: uuid('platform_id').notNull(),
		note: text('note')
	},
	(table) => [
		primaryKey({ columns: [table.animeId, table.url] }),
		foreignKey({
			name: 'anime_fk',
			columns: [table.animeId],
			foreignColumns: [anime.animeId]
		}).onDelete('cascade'),
		foreignKey({
			name: 'platform_fk',
			columns: [table.platformId],
			foreignColumns: [platform.platformId]
		}).onDelete('restrict')
	]
);

export const schedule = pgTable(
	'schedule',
	{
		scheduleId: uuid('schedule_id').primaryKey().defaultRandom(),
		year: smallint('year').notNull(),
		week: smallint('week').notNull(),
		note: text('note'),
		preview: boolean('preview').notNull().default(false)
	},
	(table) => [
		unique('unique_year_week').on(table.year, table.week),
		check('check_week_range', sql`${table.week} BETWEEN 1 AND 53`)
	]
);

export const logoIcon = pgTable(
	'logo_icon',
	{
		logoIconId: uuid('logo_icon_id').primaryKey().defaultRandom(),
		name: varchar('name').notNull().unique(),
		svg: text('svg').notNull(),
		defaultColor: varchar('default_color', { length: 7 }),
		createdAt: timestamp('created_at').notNull().defaultNow()
	},
	(table) => [
		check(
			'check_logo_icon_color_format',
			sql`${table.defaultColor} IS NULL OR ${table.defaultColor} ~ '^#[0-9a-fA-F]{6}$'`
		)
	]
);

export const scheduleSlot = pgTable(
	'schedule_slot',
	{
		scheduleSlotId: uuid('schedule_slot_id').primaryKey().defaultRandom(),
		dayOfWeek: smallint('day_of_week').notNull(), // 0 = Sunday, 6 = Saturday
		time: time('time'), // Optional - can be null for partial slot definitions
		type: typeScheduleEntry('type'), // Optional - can be null for partial slot definitions
		title: varchar('title'), // Optional - for non-anime slots or title override
		description: text('description'), // Optional - for non-anime slots
		logoUrl: varchar('logo_url'), // Optional - can be null
		logoText: varchar('logo_text', { length: 32 }), // Optional short text badge rendered as logo
		logoIconId: uuid('logo_icon_id'), // Optional icon from logo_icon library
		logoColor: varchar('logo_color', { length: 7 }), // Optional #rrggbb color for text/icon logo
		cancelledText: text('cancelled_text'), // Optional - default text if slot is cancelled
		note: text('note'), // Optional - internal notes about this slot
		isActive: boolean('is_active').notNull().default(true), // To disable/enable slots
		createdAt: date('created_at')
			.notNull()
			.default(sql`CURRENT_DATE`),
		updatedAt: date('updated_at')
			.notNull()
			.default(sql`CURRENT_DATE`)
	},
	(table) => [
		check('check_day_of_week_range', sql`${table.dayOfWeek} BETWEEN 0 AND 6`),
		foreignKey({
			name: 'schedule_slot_logo_icon_fk',
			columns: [table.logoIconId],
			foreignColumns: [logoIcon.logoIconId]
		}).onDelete('set null'),
		check(
			'check_slot_logo_color_format',
			sql`${table.logoColor} IS NULL OR ${table.logoColor} ~ '^#[0-9a-fA-F]{6}$'`
		)
	]
);

export const scheduleSlotAnime = pgTable(
	'schedule_slot_anime',
	{
		scheduleSlotId: uuid('schedule_slot_id').notNull(),
		animeId: uuid('anime_id').notNull(),
		episodeCount: smallint('episode_count').notNull().default(1),
		position: smallint('position').notNull().default(0)
	},
	(table) => [
		primaryKey({ columns: [table.scheduleSlotId, table.animeId] }),
		foreignKey({
			name: 'schedule_slot_fk',
			columns: [table.scheduleSlotId],
			foreignColumns: [scheduleSlot.scheduleSlotId]
		}).onDelete('cascade'),
		foreignKey({
			name: 'anime_fk',
			columns: [table.animeId],
			foreignColumns: [anime.animeId]
		}).onDelete('cascade'),
		index('schedule_slot_anime_anime_id_idx').on(table.animeId)
	]
);

export const scheduleEntry = pgTable(
	'schedule_entry',
	{
		scheduleEntryId: uuid('schedule_entry_id').primaryKey().defaultRandom(),
		scheduleId: uuid('schedule_id').notNull(),
		type: typeScheduleEntry('type').notNull(),
		date: date('date').notNull(),
		time: time('time'),
		note: text('note'),
		logoUrl: varchar('logo_url'),
		logoText: varchar('logo_text', { length: 32 }),
		logoIconId: uuid('logo_icon_id'),
		logoColor: varchar('logo_color', { length: 7 }),
		title: varchar('title'), // For non-anime entries or title override
		description: text('description'), // For non-anime entries
		cancelledText: text('cancelled_text'), // Text to display if this entry is cancelled
		isCancelled: boolean('is_cancelled').notNull().default(false) // Whether this entry is cancelled
	},
	(table) => [
		foreignKey({
			name: 'schedule_fk',
			columns: [table.scheduleId],
			foreignColumns: [schedule.scheduleId]
		}).onDelete('cascade'),
		foreignKey({
			name: 'schedule_entry_logo_icon_fk',
			columns: [table.logoIconId],
			foreignColumns: [logoIcon.logoIconId]
		}).onDelete('set null'),
		check(
			'check_entry_logo_color_format',
			sql`${table.logoColor} IS NULL OR ${table.logoColor} ~ '^#[0-9a-fA-F]{6}$'`
		),
		index('schedule_entry_schedule_id_idx').on(table.scheduleId),
		index('schedule_entry_date_idx').on(table.date)
	]
);

export const scheduleEntryAnimeSeason = pgTable(
	'schedule_entry_anime_season',
	{
		scheduleEntryId: uuid('schedule_entry_id').notNull(),
		animeSeasonId: uuid('anime_season_id').notNull(),
		episodes: text('episodes').notNull() // Episode ranges like "1-4", "10-12", etc.
	},
	(table) => [
		primaryKey({ columns: [table.scheduleEntryId, table.animeSeasonId] }),
		foreignKey({
			name: 'schedule_entry_fk',
			columns: [table.scheduleEntryId],
			foreignColumns: [scheduleEntry.scheduleEntryId]
		}).onDelete('cascade'),
		foreignKey({
			name: 'anime_season_fk',
			columns: [table.animeSeasonId],
			foreignColumns: [animeSeason.animeSeasonId]
		}).onDelete('cascade'),
		index('schedule_entry_anime_season_season_id_idx').on(table.animeSeasonId)
	]
);

export const scheduleSlotPlatform = pgTable(
	'schedule_slot_platform',
	{
		scheduleSlotId: uuid('schedule_slot_id').notNull(),
		platformId: uuid('platform_id').notNull()
	},
	(table) => [
		primaryKey({ columns: [table.scheduleSlotId, table.platformId] }),
		foreignKey({
			name: 'schedule_slot_fk',
			columns: [table.scheduleSlotId],
			foreignColumns: [scheduleSlot.scheduleSlotId]
		}).onDelete('cascade'),
		foreignKey({
			name: 'platform_fk',
			columns: [table.platformId],
			foreignColumns: [platform.platformId]
		}).onDelete('restrict')
	]
);

export const scheduleEntryPlatform = pgTable(
	'schedule_entry_platform',
	{
		scheduleEntryId: uuid('schedule_entry_id').notNull(),
		platformId: uuid('platform_id').notNull()
	},
	(table) => [
		primaryKey({ columns: [table.scheduleEntryId, table.platformId] }),
		foreignKey({
			name: 'schedule_entry_fk',
			columns: [table.scheduleEntryId],
			foreignColumns: [scheduleEntry.scheduleEntryId]
		}).onDelete('cascade'),
		foreignKey({
			name: 'platform_fk',
			columns: [table.platformId],
			foreignColumns: [platform.platformId]
		}).onDelete('restrict')
	]
);

export const bauthUser = bauthSchema.table('user', {
	id: text('id').primaryKey(),
	name: text('name').notNull(),
	email: text('email').notNull().unique(),
	emailVerified: boolean('email_verified').notNull().default(false),
	image: text('image'),
	role: typeUserRole('role').notNull().default('user'),
	createdAt: timestamp('created_at').notNull().defaultNow(),
	updatedAt: timestamp('updated_at').notNull().defaultNow()
});

export const bauthSession = bauthSchema.table(
	'session',
	{
		id: text('id').primaryKey(),
		expiresAt: timestamp('expires_at').notNull(),
		token: text('token').notNull().unique(),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		updatedAt: timestamp('updated_at').notNull().defaultNow(),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		userId: text('user_id')
			.notNull()
			.references(() => bauthUser.id, { onDelete: 'cascade' })
	},
	(table) => [index('bauth_session_user_id_idx').on(table.userId)]
);

export const bauthAccount = bauthSchema.table(
	'account',
	{
		id: text('id').primaryKey(),
		accountId: text('account_id').notNull(),
		providerId: text('provider_id').notNull(),
		userId: text('user_id')
			.notNull()
			.references(() => bauthUser.id, { onDelete: 'cascade' }),
		accessToken: text('access_token'),
		refreshToken: text('refresh_token'),
		idToken: text('id_token'),
		accessTokenExpiresAt: timestamp('access_token_expires_at'),
		refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
		scope: text('scope'),
		password: text('password'),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		updatedAt: timestamp('updated_at').notNull().defaultNow()
	},
	(table) => [
		index('bauth_account_user_id_idx').on(table.userId),
		index('bauth_account_provider_account_idx').on(table.providerId, table.accountId)
	]
);

export const bauthVerification = bauthSchema.table(
	'verification',
	{
		id: text('id').primaryKey(),
		identifier: text('identifier').notNull(),
		value: text('value').notNull(),
		expiresAt: timestamp('expires_at').notNull(),
		createdAt: timestamp('created_at').defaultNow(),
		updatedAt: timestamp('updated_at').defaultNow()
	},
	(table) => [index('bauth_verification_identifier_idx').on(table.identifier)]
);

// ---------------------------------------------------------------------------
// Discord announcement integration
// ---------------------------------------------------------------------------

export const typeDiscordMention = pgEnum('typeDiscordMention', MENTION_TYPE_VALUES);

/** Discord-specific tables, kept out of the public schedule schema. */
export const discordSchema = pgSchema('discord');

/** A Discord server channel a schedule can be announced to. */
export const discordTarget = discordSchema.table(
	'target',
	{
		targetId: uuid('target_id').primaryKey().defaultRandom(),
		guildId: text('guild_id').notNull(),
		channelId: text('channel_id').notNull(),
		label: text('label').notNull(),
		timeZone: text('time_zone').notNull().default('Europe/London'),
		mentionType: typeDiscordMention('mention_type').notNull().default('none'),
		mentionRoleId: text('mention_role_id'),
		enabled: boolean('enabled').notNull().default(true),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		updatedAt: timestamp('updated_at').notNull().defaultNow()
	},
	(table) => [unique('unique_discord_guild_channel').on(table.guildId, table.channelId)]
);

/** Maps a schedule to the message posted in a given target (one per pair). */
export const discordScheduleMessage = discordSchema.table(
	'schedule_message',
	{
		scheduleMessageId: uuid('schedule_message_id').primaryKey().defaultRandom(),
		scheduleId: uuid('schedule_id')
			.notNull()
			.references(() => schedule.scheduleId, { onDelete: 'cascade' }),
		targetId: uuid('target_id')
			.notNull()
			.references(() => discordTarget.targetId, { onDelete: 'cascade' }),
		messageId: text('message_id'),
		pingMessageId: text('ping_message_id'),
		lastSentAt: timestamp('last_sent_at'),
		createdAt: timestamp('created_at').notNull().defaultNow(),
		updatedAt: timestamp('updated_at').notNull().defaultNow()
	},
	(table) => [unique('unique_schedule_target').on(table.scheduleId, table.targetId)]
);
