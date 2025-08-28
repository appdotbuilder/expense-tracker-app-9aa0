import { z } from 'zod';

// User schema
export const userSchema = z.object({
  id: z.number(),
  email: z.string().email(),
  password_hash: z.string(),
  full_name: z.string(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type User = z.infer<typeof userSchema>;

// User input schemas
export const registerUserInputSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  full_name: z.string()
});

export type RegisterUserInput = z.infer<typeof registerUserInputSchema>;

export const loginUserInputSchema = z.object({
  email: z.string().email(),
  password: z.string()
});

export type LoginUserInput = z.infer<typeof loginUserInputSchema>;

// Category schema
export const categorySchema = z.object({
  id: z.number(),
  user_id: z.number(),
  name: z.string(),
  type: z.enum(['expense', 'income']),
  created_at: z.coerce.date()
});

export type Category = z.infer<typeof categorySchema>;

export const createCategoryInputSchema = z.object({
  user_id: z.number(),
  name: z.string(),
  type: z.enum(['expense', 'income'])
});

export type CreateCategoryInput = z.infer<typeof createCategoryInputSchema>;

export const updateCategoryInputSchema = z.object({
  id: z.number(),
  name: z.string().optional(),
  type: z.enum(['expense', 'income']).optional()
});

export type UpdateCategoryInput = z.infer<typeof updateCategoryInputSchema>;

// Income Source schema
export const incomeSourceSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  name: z.string(),
  created_at: z.coerce.date()
});

export type IncomeSource = z.infer<typeof incomeSourceSchema>;

export const createIncomeSourceInputSchema = z.object({
  user_id: z.number(),
  name: z.string()
});

export type CreateIncomeSourceInput = z.infer<typeof createIncomeSourceInputSchema>;

export const updateIncomeSourceInputSchema = z.object({
  id: z.number(),
  name: z.string().optional()
});

export type UpdateIncomeSourceInput = z.infer<typeof updateIncomeSourceInputSchema>;

// Chit Group schema
export const chitGroupSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  name: z.string(),
  created_at: z.coerce.date()
});

export type ChitGroup = z.infer<typeof chitGroupSchema>;

export const createChitGroupInputSchema = z.object({
  user_id: z.number(),
  name: z.string()
});

export type CreateChitGroupInput = z.infer<typeof createChitGroupInputSchema>;

export const updateChitGroupInputSchema = z.object({
  id: z.number(),
  name: z.string().optional()
});

export type UpdateChitGroupInput = z.infer<typeof updateChitGroupInputSchema>;

// Creditor schema
export const creditorSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  name: z.string(),
  contact_info: z.string().nullable(),
  created_at: z.coerce.date()
});

export type Creditor = z.infer<typeof creditorSchema>;

export const createCreditorInputSchema = z.object({
  user_id: z.number(),
  name: z.string(),
  contact_info: z.string().nullable()
});

export type CreateCreditorInput = z.infer<typeof createCreditorInputSchema>;

export const updateCreditorInputSchema = z.object({
  id: z.number(),
  name: z.string().optional(),
  contact_info: z.string().nullable().optional()
});

export type UpdateCreditorInput = z.infer<typeof updateCreditorInputSchema>;

// Monthly Budget schema
export const monthlyBudgetSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  category_id: z.number(),
  budget_amount: z.number(),
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
  remaining_amount: z.number(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type MonthlyBudget = z.infer<typeof monthlyBudgetSchema>;

export const createMonthlyBudgetInputSchema = z.object({
  user_id: z.number(),
  category_id: z.number(),
  budget_amount: z.number().positive(),
  year: z.number().int(),
  month: z.number().int().min(1).max(12)
});

export type CreateMonthlyBudgetInput = z.infer<typeof createMonthlyBudgetInputSchema>;

export const updateMonthlyBudgetInputSchema = z.object({
  id: z.number(),
  budget_amount: z.number().positive().optional(),
  remaining_amount: z.number().optional()
});

export type UpdateMonthlyBudgetInput = z.infer<typeof updateMonthlyBudgetInputSchema>;

// Income schema
export const incomeSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  source_id: z.number(),
  amount: z.number(),
  date: z.coerce.date(),
  notes: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Income = z.infer<typeof incomeSchema>;

export const createIncomeInputSchema = z.object({
  user_id: z.number(),
  source_id: z.number(),
  amount: z.number().positive(),
  date: z.coerce.date(),
  notes: z.string().nullable()
});

export type CreateIncomeInput = z.infer<typeof createIncomeInputSchema>;

export const updateIncomeInputSchema = z.object({
  id: z.number(),
  source_id: z.number().optional(),
  amount: z.number().positive().optional(),
  date: z.coerce.date().optional(),
  notes: z.string().nullable().optional()
});

export type UpdateIncomeInput = z.infer<typeof updateIncomeInputSchema>;

// Expense schema
export const expenseSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  category_id: z.number(),
  amount: z.number(),
  date: z.coerce.date(),
  notes: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Expense = z.infer<typeof expenseSchema>;

export const createExpenseInputSchema = z.object({
  user_id: z.number(),
  category_id: z.number(),
  amount: z.number().positive(),
  date: z.coerce.date(),
  notes: z.string().nullable()
});

export type CreateExpenseInput = z.infer<typeof createExpenseInputSchema>;

export const updateExpenseInputSchema = z.object({
  id: z.number(),
  category_id: z.number().optional(),
  amount: z.number().positive().optional(),
  date: z.coerce.date().optional(),
  notes: z.string().nullable().optional()
});

export type UpdateExpenseInput = z.infer<typeof updateExpenseInputSchema>;

// Chit schema
export const chitSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  chit_group_id: z.number(),
  chit_name: z.string(),
  amount: z.number(),
  start_date: z.coerce.date(),
  notes: z.string().nullable(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Chit = z.infer<typeof chitSchema>;

export const createChitInputSchema = z.object({
  user_id: z.number(),
  chit_group_id: z.number(),
  chit_name: z.string(),
  amount: z.number().positive(),
  start_date: z.coerce.date(),
  notes: z.string().nullable()
});

export type CreateChitInput = z.infer<typeof createChitInputSchema>;

export const updateChitInputSchema = z.object({
  id: z.number(),
  chit_group_id: z.number().optional(),
  chit_name: z.string().optional(),
  amount: z.number().positive().optional(),
  start_date: z.coerce.date().optional(),
  notes: z.string().nullable().optional()
});

export type UpdateChitInput = z.infer<typeof updateChitInputSchema>;

// Credit schema
export const creditSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  creditor_id: z.number(),
  amount: z.number(),
  due_date: z.coerce.date(),
  notes: z.string().nullable(),
  is_paid: z.boolean(),
  created_at: z.coerce.date(),
  updated_at: z.coerce.date()
});

export type Credit = z.infer<typeof creditSchema>;

export const createCreditInputSchema = z.object({
  user_id: z.number(),
  creditor_id: z.number(),
  amount: z.number().positive(),
  due_date: z.coerce.date(),
  notes: z.string().nullable()
});

export type CreateCreditInput = z.infer<typeof createCreditInputSchema>;

export const updateCreditInputSchema = z.object({
  id: z.number(),
  creditor_id: z.number().optional(),
  amount: z.number().positive().optional(),
  due_date: z.coerce.date().optional(),
  notes: z.string().nullable().optional(),
  is_paid: z.boolean().optional()
});

export type UpdateCreditInput = z.infer<typeof updateCreditInputSchema>;

// Dashboard summary schema
export const dashboardSummarySchema = z.object({
  total_income: z.number(),
  total_expenses: z.number(),
  balance: z.number(),
  total_chits: z.number(),
  total_pending_credits: z.number(),
  category_budgets: z.array(z.object({
    category_id: z.number(),
    category_name: z.string(),
    budget_amount: z.number(),
    spent_amount: z.number(),
    remaining_amount: z.number()
  }))
});

export type DashboardSummary = z.infer<typeof dashboardSummarySchema>;

// Query input schemas
export const getUserDataInputSchema = z.object({
  user_id: z.number()
});

export type GetUserDataInput = z.infer<typeof getUserDataInputSchema>;

export const getMonthlyDataInputSchema = z.object({
  user_id: z.number(),
  year: z.number().int(),
  month: z.number().int().min(1).max(12)
});

export type GetMonthlyDataInput = z.infer<typeof getMonthlyDataInputSchema>;

export const deleteRecordInputSchema = z.object({
  id: z.number()
});

export type DeleteRecordInput = z.infer<typeof deleteRecordInputSchema>;