import { serial, text, pgTable, timestamp, numeric, integer, boolean, pgEnum } from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// Enums
export const categoryTypeEnum = pgEnum('category_type', ['expense', 'income']);

// Users table
export const usersTable = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  full_name: text('full_name').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Categories table
export const categoriesTable = pgTable('categories', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  name: text('name').notNull(),
  type: categoryTypeEnum('type').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Income sources table
export const incomeSourcesTable = pgTable('income_sources', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  name: text('name').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Chit groups table
export const chitGroupsTable = pgTable('chit_groups', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  name: text('name').notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Creditors table
export const creditorsTable = pgTable('creditors', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  name: text('name').notNull(),
  contact_info: text('contact_info'), // Nullable field
  created_at: timestamp('created_at').defaultNow().notNull(),
});

// Monthly budgets table
export const monthlyBudgetsTable = pgTable('monthly_budgets', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  category_id: integer('category_id').notNull(),
  budget_amount: numeric('budget_amount', { precision: 10, scale: 2 }).notNull(),
  year: integer('year').notNull(),
  month: integer('month').notNull(),
  remaining_amount: numeric('remaining_amount', { precision: 10, scale: 2 }).notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Income table
export const incomeTable = pgTable('income', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  source_id: integer('source_id').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  date: timestamp('date').notNull(),
  notes: text('notes'), // Nullable field
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Expenses table
export const expensesTable = pgTable('expenses', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  category_id: integer('category_id').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  date: timestamp('date').notNull(),
  notes: text('notes'), // Nullable field
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Chits table
export const chitsTable = pgTable('chits', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  chit_group_id: integer('chit_group_id').notNull(),
  chit_name: text('chit_name').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  start_date: timestamp('start_date').notNull(),
  notes: text('notes'), // Nullable field
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Credits table
export const creditsTable = pgTable('credits', {
  id: serial('id').primaryKey(),
  user_id: integer('user_id').notNull(),
  creditor_id: integer('creditor_id').notNull(),
  amount: numeric('amount', { precision: 10, scale: 2 }).notNull(),
  due_date: timestamp('due_date').notNull(),
  notes: text('notes'), // Nullable field
  is_paid: boolean('is_paid').default(false).notNull(),
  created_at: timestamp('created_at').defaultNow().notNull(),
  updated_at: timestamp('updated_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(usersTable, ({ many }) => ({
  categories: many(categoriesTable),
  incomeSources: many(incomeSourcesTable),
  chitGroups: many(chitGroupsTable),
  creditors: many(creditorsTable),
  monthlyBudgets: many(monthlyBudgetsTable),
  income: many(incomeTable),
  expenses: many(expensesTable),
  chits: many(chitsTable),
  credits: many(creditsTable),
}));

export const categoriesRelations = relations(categoriesTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [categoriesTable.user_id],
    references: [usersTable.id],
  }),
  monthlyBudgets: many(monthlyBudgetsTable),
  expenses: many(expensesTable),
}));

export const incomeSourcesRelations = relations(incomeSourcesTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [incomeSourcesTable.user_id],
    references: [usersTable.id],
  }),
  income: many(incomeTable),
}));

export const chitGroupsRelations = relations(chitGroupsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [chitGroupsTable.user_id],
    references: [usersTable.id],
  }),
  chits: many(chitsTable),
}));

export const creditorsRelations = relations(creditorsTable, ({ one, many }) => ({
  user: one(usersTable, {
    fields: [creditorsTable.user_id],
    references: [usersTable.id],
  }),
  credits: many(creditsTable),
}));

export const monthlyBudgetsRelations = relations(monthlyBudgetsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [monthlyBudgetsTable.user_id],
    references: [usersTable.id],
  }),
  category: one(categoriesTable, {
    fields: [monthlyBudgetsTable.category_id],
    references: [categoriesTable.id],
  }),
}));

export const incomeRelations = relations(incomeTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [incomeTable.user_id],
    references: [usersTable.id],
  }),
  source: one(incomeSourcesTable, {
    fields: [incomeTable.source_id],
    references: [incomeSourcesTable.id],
  }),
}));

export const expensesRelations = relations(expensesTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [expensesTable.user_id],
    references: [usersTable.id],
  }),
  category: one(categoriesTable, {
    fields: [expensesTable.category_id],
    references: [categoriesTable.id],
  }),
}));

export const chitsRelations = relations(chitsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [chitsTable.user_id],
    references: [usersTable.id],
  }),
  chitGroup: one(chitGroupsTable, {
    fields: [chitsTable.chit_group_id],
    references: [chitGroupsTable.id],
  }),
}));

export const creditsRelations = relations(creditsTable, ({ one }) => ({
  user: one(usersTable, {
    fields: [creditsTable.user_id],
    references: [usersTable.id],
  }),
  creditor: one(creditorsTable, {
    fields: [creditsTable.creditor_id],
    references: [creditorsTable.id],
  }),
}));

// TypeScript types for table operations
export type User = typeof usersTable.$inferSelect;
export type NewUser = typeof usersTable.$inferInsert;

export type Category = typeof categoriesTable.$inferSelect;
export type NewCategory = typeof categoriesTable.$inferInsert;

export type IncomeSource = typeof incomeSourcesTable.$inferSelect;
export type NewIncomeSource = typeof incomeSourcesTable.$inferInsert;

export type ChitGroup = typeof chitGroupsTable.$inferSelect;
export type NewChitGroup = typeof chitGroupsTable.$inferInsert;

export type Creditor = typeof creditorsTable.$inferSelect;
export type NewCreditor = typeof creditorsTable.$inferInsert;

export type MonthlyBudget = typeof monthlyBudgetsTable.$inferSelect;
export type NewMonthlyBudget = typeof monthlyBudgetsTable.$inferInsert;

export type Income = typeof incomeTable.$inferSelect;
export type NewIncome = typeof incomeTable.$inferInsert;

export type Expense = typeof expensesTable.$inferSelect;
export type NewExpense = typeof expensesTable.$inferInsert;

export type Chit = typeof chitsTable.$inferSelect;
export type NewChit = typeof chitsTable.$inferInsert;

export type Credit = typeof creditsTable.$inferSelect;
export type NewCredit = typeof creditsTable.$inferInsert;

// Export all tables for proper query building
export const tables = {
  users: usersTable,
  categories: categoriesTable,
  incomeSources: incomeSourcesTable,
  chitGroups: chitGroupsTable,
  creditors: creditorsTable,
  monthlyBudgets: monthlyBudgetsTable,
  income: incomeTable,
  expenses: expensesTable,
  chits: chitsTable,
  credits: creditsTable,
};