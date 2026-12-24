// Database tables (Drizzle ORM). After changing this file run `npm run db:generate -w @xomdao/server`
// to write a migration into `apps/server/drizzle/`; the server applies pending migrations on start.
// Rooms and games still live in memory (see rooms.service.ts); accounts, finished games
// (match history), the ledger, stats and Bạn bè (friends, chat) are stored here. Each module owns
// its own tables. The tables marked "Unused" belong to dropped modules: they stay, with their
// data, and no code reads or writes them.
import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  json,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Lowercase letters and digits, unique. Changes once at most: when a guest claims the account. */
  username: text('username').notNull().unique(),
  /** scrypt: `salt:hash`, both hex (see accounts.service.ts). */
  passwordHash: text('password_hash').notNull(),
  /** Display name shown in games; not unique, can change any time. */
  name: text('name').notNull(),
  avatar: text('avatar').notNull(),
  /** The ring drawn around the avatar (`Frame` in @xomdao/shared). */
  frame: text('frame').notNull().default('gold'),
  /** The back of their cards (`CardBack` in @xomdao/shared). */
  cardBack: text('card_back').notNull().default('lattice'),
  /** Made with only a name: the username and password are random until the player claims it. */
  guest: boolean('guest').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/** One row per logged-in browser. Only a hash of the token is stored. */
export const sessions = pgTable(
  'sessions',
  {
    tokenHash: text('token_hash').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('sessions_user_id_idx').on(t.userId)],
);

/**
 * A settled Match with at least one account at the table (see matches.service.ts). `id` is the
 * Match's id, so a Match is recorded once.
 */
export const matches = pgTable('matches', {
  id: uuid('id').primaryKey().defaultRandom(),
  gameId: text('game_id').notNull(),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }).notNull(),
});

/** Who sat at a finished game, as they were then. Bots have no `userId`. */
export const matchPlayers = pgTable(
  'match_players',
  {
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    seat: integer('seat').notNull(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    avatar: text('avatar'),
    frame: text('frame'),
    bot: boolean('bot').notNull().default(false),
    won: boolean('won').notNull().default(false),
    left: boolean('left').notNull().default(false),
    /** 1 is best; `null` for games recorded before places. */
    place: integer('place'),
    score: doublePrecision('score'),
  },
  (t) => [
    primaryKey({ columns: [t.matchId, t.seat] }),
    index('match_players_user_id_idx').on(t.userId),
  ],
);

/**
 * Ledger (apps/server/src/ledger): one row per change to a balance. `key` makes a change happen
 * once (a game's reward is keyed by its match id). Only the ledger writes these two tables.
 */
export const ledgerEntries = pgTable(
  'ledger_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** Namespaced: `core:coin`. */
    resource: text('resource').notNull(),
    /** Above 0 adds, below 0 spends. */
    amount: bigint('amount', { mode: 'number' }).notNull(),
    /** Why, for people reading the table: `match:caro`. */
    reason: text('reason').notNull(),
    key: text('key').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('ledger_entries_user_id_idx').on(t.userId)],
);

/** Each account's balance per resource: the sum of its ledger rows. */
export const balances = pgTable(
  'balances',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    resource: text('resource').notNull(),
    amount: bigint('amount', { mode: 'number' }).notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.userId, t.resource] })],
);

/** Unused. Vật phẩm: every item that could be owned and was sold at Chợ (migration 0008). */
export const items = pgTable(
  'items',
  {
    id: text('id').primaryKey(),
    /** `ItemSlot` in @xomdao/shared. */
    slot: text('slot').notNull(),
    /** One of `ITEM_LOOKS[slot]`: the art the client draws. */
    look: text('look').notNull(),
    name: text('name').notNull(),
    /** In `core:coin`; 0 = everyone has it. */
    price: integer('price').notNull(),
    /** The shop's order among items of the same price. */
    position: integer('position').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('items_slot_look').on(t.slot, t.look)],
);

/** Unused. Túi đồ: the items each account bought or won (`items`). */
export const inventoryItems = pgTable(
  'inventory_items',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    itemId: text('item_id').notNull(),
    acquiredAt: timestamp('acquired_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.itemId] })],
);

/** Unused. Sự kiện: the points each game of an event gave each account, once per game. */
export const eventPoints = pgTable(
  'event_points',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    eventId: text('event_id').notNull(),
    matchId: text('match_id').notNull(),
    points: integer('points').notNull(),
    earnedAt: timestamp('earned_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.eventId, t.matchId] })],
);

/** Unused. The event reward tiers (indexes into `meta.event.tiers`) each account claimed. */
export const eventClaims = pgTable(
  'event_claims',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    eventId: text('event_id').notNull(),
    tier: integer('tier').notNull(),
    claimedAt: timestamp('claimed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.eventId, t.tier] })],
);

/**
 * Thống kê (apps/server/src/stats): each account's count of each stat in each game (`played`,
 * `won`, a game's own `ctx.stat`), and its experience as game `core`, stat `xp`. Only the Stats
 * module writes it.
 */
export const playerStats = pgTable(
  'player_stats',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    gameId: text('game_id').notNull(),
    name: text('name').notNull(),
    value: integer('value').notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.gameId, t.name] }),
    index('player_stats_board').on(t.gameId, t.name, t.value),
  ],
);

/** The games already counted in `player_stats`, so a game counts once per account. */
export const statMatches = pgTable(
  'stat_matches',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    matchId: text('match_id').notNull(),
    countedAt: timestamp('counted_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.matchId] })],
);

/** Unused. The achievement ids each account reached. */
export const achievements = pgTable(
  'achievements',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    achievementId: text('achievement_id').notNull(),
    unlockedAt: timestamp('unlocked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.achievementId] })],
);

/**
 * Bạn bè: one row per pair of accounts (see friends.service.ts). `requesterId` asked
 * `addresseeId`; the row is a pending request until `acceptedAt` is set.
 */
export const friendships = pgTable(
  'friendships',
  {
    requesterId: uuid('requester_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    addresseeId: uuid('addressee_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
  },
  (t) => [
    primaryKey({ columns: [t.requesterId, t.addresseeId] }),
    index('friendships_addressee_idx').on(t.addresseeId),
  ],
);

/** Chat between friends, kept for good (the client reads the newest few). */
export const friendMessages = pgTable(
  'friend_messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    fromId: uuid('from_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    toId: uuid('to_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    text: text('text').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
    /** When the receiver read it (`chat:history`), or null. */
    readAt: timestamp('read_at', { withTimezone: true }),
  },
  (t) => [
    index('friend_messages_pair_idx').on(t.fromId, t.toId, t.sentAt),
    index('friend_messages_to_idx').on(t.toId, t.readAt),
  ],
);

/**
 * Unused. Nhiệm vụ hằng ngày: how far each account was with each of a day's quests, and whether it
 * took the reward. `day` is the date in Vietnam ("2026-10-23").
 */
export const questProgress = pgTable(
  'quest_progress',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    day: text('day').notNull(),
    questId: text('quest_id').notNull(),
    count: integer('count').notNull().default(0),
    claimed: boolean('claimed').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day, t.questId] })],
);

/** Unused. Hộp thư: letters from Xóm Đảo; `userId` null is a letter to everyone. */
export const letters = pgTable(
  'letters',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    coins: integer('coins').notNull().default(0),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('letters_user_idx').on(t.userId, t.sentAt)],
);

/** Unused. Who read or took the coins of which letter (one row per reader). */
export const letterReceipts = pgTable(
  'letter_receipts',
  {
    letterId: uuid('letter_id')
      .notNull()
      .references(() => letters.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    readAt: timestamp('read_at', { withTimezone: true }),
    claimed: boolean('claimed').notNull().default(false),
  },
  (t) => [primaryKey({ columns: [t.letterId, t.userId] })],
);

/**
 * Bản lưu (apps/server/src/saves): the run each account can go on with in each solo Game. `json`
 * keeps the order of the state's keys, which `jsonb` does not. Only the Saves module writes it.
 */
export const soloSaves = pgTable(
  'solo_saves',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    gameId: text('game_id').notNull(),
    data: json('data').notNull(),
    score: integer('score').notNull(),
    savedAt: timestamp('saved_at', { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.gameId] })],
);

/** Games switched off without a deploy (`npm run games`): gone from the lobby, no new Rooms. */
export const disabledGames = pgTable('disabled_games', {
  gameId: text('game_id').primaryKey(),
  disabledAt: timestamp('disabled_at', { withTimezone: true }).notNull().defaultNow(),
});
