import { sqliteTable, text, integer } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
  id:           text('id').primaryKey(),
  email:        text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt:    integer('created_at', { mode: 'timestamp' }).notNull(),
});

export const walkthroughs = sqliteTable('walkthroughs', {
  id:          text('id').primaryKey(),
  userId:      text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title:       text('title').notNull(),
  origin:      text('origin').notNull(),
  pathPattern: text('path_pattern').notNull(),
  steps:       text('steps', { mode: 'json' }).notNull().$type<Step[]>(),
  createdAt:   integer('created_at', { mode: 'timestamp' }).notNull(),
  updatedAt:   integer('updated_at', { mode: 'timestamp' }).notNull(),
});

// Shared types (also used by extension via copy or shared package)
export interface StepSelector {
  primary:             string;   // stable attr selector  e.g. button[data-testid="submit"]
  textFallback?:       string;   // tag + text content    e.g. button:text("Save")
  structuralFallback?: string;   // nth-of-type path      (last resort)
  label?:              string;   // human-readable hint
}

export interface Step {
  id:             string;
  title:          string;
  description:    string;
  selector:       StepSelector;
  advanceTrigger: 'next-button' | 'click-target' | 'input-change';
  order:          number;
}
