import { Module, Global } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as BetterSqlite3 from 'better-sqlite3';
const Database = (BetterSqlite3 as unknown as { default: typeof BetterSqlite3 }).default ?? BetterSqlite3;
import { drizzle, BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import * as schema from './schema';
import * as path from 'path';
import * as fs from 'fs';

export const DB = Symbol('DB');
export type DrizzleDB = BetterSQLite3Database<typeof schema>;

@Global()
@Module({
  providers: [{
    provide: DB,
    inject: [ConfigService],
    useFactory: (config: ConfigService) => {
      const url    = config.getOrThrow<string>('DATABASE_URL').replace(/^file:/, '');
      const dbPath = path.resolve(url);
      const dir    = path.dirname(dbPath);

      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

      const sqlite = new Database(dbPath);
      sqlite.pragma('journal_mode = WAL');
      sqlite.pragma('foreign_keys = ON');

      // Create tables if they don't exist (no migration runner needed for dev)
      sqlite.exec(`
        CREATE TABLE IF NOT EXISTS users (
          id            TEXT PRIMARY KEY,
          email         TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          created_at    INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS walkthroughs (
          id           TEXT PRIMARY KEY,
          user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          title        TEXT NOT NULL,
          origin       TEXT NOT NULL,
          path_pattern TEXT NOT NULL,
          steps        TEXT NOT NULL DEFAULT '[]',
          created_at   INTEGER NOT NULL,
          updated_at   INTEGER NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_wt_user   ON walkthroughs(user_id);
        CREATE INDEX IF NOT EXISTS idx_wt_origin ON walkthroughs(origin, path_pattern);
      `);

      const db = drizzle(sqlite, { schema });

      // Graceful shutdown
      const close = () => { sqlite.close(); process.exit(0); };
      process.once('SIGTERM', close);
      process.once('SIGINT',  close);

      return db;
    },
  }],
  exports: [DB],
})
export class DatabaseModule {}
