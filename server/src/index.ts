import { initTRPC } from '@trpc/server';
import { createHTTPServer } from '@trpc/server/adapters/standalone';
import 'dotenv/config';
import cors from 'cors';
import superjson from 'superjson';

// Import schemas
import {
  registerUserInputSchema,
  loginUserInputSchema,
  createCategoryInputSchema,
  updateCategoryInputSchema,
  createIncomeSourceInputSchema,
  updateIncomeSourceInputSchema,
  createIncomeInputSchema,
  updateIncomeInputSchema,
  createExpenseInputSchema,
  updateExpenseInputSchema,
  createChitGroupInputSchema,
  updateChitGroupInputSchema,
  createChitInputSchema,
  updateChitInputSchema,
  createCreditorInputSchema,
  updateCreditorInputSchema,
  createCreditInputSchema,
  updateCreditInputSchema,
  createMonthlyBudgetInputSchema,
  updateMonthlyBudgetInputSchema,
  getUserDataInputSchema,
  getMonthlyDataInputSchema,
  deleteRecordInputSchema
} from './schema';

// Import handlers
import { registerUser } from './handlers/register_user';
import { loginUser } from './handlers/login_user';
import { createCategory } from './handlers/create_category';
import { getCategories } from './handlers/get_categories';
import { updateCategory } from './handlers/update_category';
import { deleteCategory } from './handlers/delete_category';
import { createIncomeSource } from './handlers/create_income_source';
import { getIncomeSources } from './handlers/get_income_sources';
import { createIncome } from './handlers/create_income';
import { getIncome } from './handlers/get_income';
import { updateIncome } from './handlers/update_income';
import { deleteIncome } from './handlers/delete_income';
import { createExpense } from './handlers/create_expense';
import { getExpenses } from './handlers/get_expenses';
import { updateExpense } from './handlers/update_expense';
import { deleteExpense } from './handlers/delete_expense';
import { createChitGroup } from './handlers/create_chit_group';
import { getChitGroups } from './handlers/get_chit_groups';
import { createChit } from './handlers/create_chit';
import { getChits } from './handlers/get_chits';
import { updateChit } from './handlers/update_chit';
import { deleteChit } from './handlers/delete_chit';
import { createCreditor } from './handlers/create_creditor';
import { getCreditors } from './handlers/get_creditors';
import { createCredit } from './handlers/create_credit';
import { getCredits } from './handlers/get_credits';
import { updateCredit } from './handlers/update_credit';
import { deleteCredit } from './handlers/delete_credit';
import { createMonthlyBudget } from './handlers/create_monthly_budget';
import { getMonthlyBudgets } from './handlers/get_monthly_budgets';
import { updateMonthlyBudget } from './handlers/update_monthly_budget';
import { getDashboardSummary } from './handlers/get_dashboard_summary';

const t = initTRPC.create({
  transformer: superjson,
});

const publicProcedure = t.procedure;
const router = t.router;

const appRouter = router({
  // Health check
  healthcheck: publicProcedure.query(() => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }),

  // User Authentication
  registerUser: publicProcedure
    .input(registerUserInputSchema)
    .mutation(({ input }) => registerUser(input)),

  loginUser: publicProcedure
    .input(loginUserInputSchema)
    .mutation(({ input }) => loginUser(input)),

  // Categories Management
  createCategory: publicProcedure
    .input(createCategoryInputSchema)
    .mutation(({ input }) => createCategory(input)),

  getCategories: publicProcedure
    .input(getUserDataInputSchema)
    .query(({ input }) => getCategories(input)),

  updateCategory: publicProcedure
    .input(updateCategoryInputSchema)
    .mutation(({ input }) => updateCategory(input)),

  deleteCategory: publicProcedure
    .input(deleteRecordInputSchema)
    .mutation(({ input }) => deleteCategory(input)),

  // Income Sources Management
  createIncomeSource: publicProcedure
    .input(createIncomeSourceInputSchema)
    .mutation(({ input }) => createIncomeSource(input)),

  getIncomeSources: publicProcedure
    .input(getUserDataInputSchema)
    .query(({ input }) => getIncomeSources(input)),

  // Income Management
  createIncome: publicProcedure
    .input(createIncomeInputSchema)
    .mutation(({ input }) => createIncome(input)),

  getIncome: publicProcedure
    .input(getUserDataInputSchema)
    .query(({ input }) => getIncome(input)),

  updateIncome: publicProcedure
    .input(updateIncomeInputSchema)
    .mutation(({ input }) => updateIncome(input)),

  deleteIncome: publicProcedure
    .input(deleteRecordInputSchema)
    .mutation(({ input }) => deleteIncome(input)),

  // Expense Management
  createExpense: publicProcedure
    .input(createExpenseInputSchema)
    .mutation(({ input }) => createExpense(input)),

  getExpenses: publicProcedure
    .input(getUserDataInputSchema)
    .query(({ input }) => getExpenses(input)),

  updateExpense: publicProcedure
    .input(updateExpenseInputSchema)
    .mutation(({ input }) => updateExpense(input)),

  deleteExpense: publicProcedure
    .input(deleteRecordInputSchema)
    .mutation(({ input }) => deleteExpense(input)),

  // Chit Groups Management
  createChitGroup: publicProcedure
    .input(createChitGroupInputSchema)
    .mutation(({ input }) => createChitGroup(input)),

  getChitGroups: publicProcedure
    .input(getUserDataInputSchema)
    .query(({ input }) => getChitGroups(input)),

  // Chits Management
  createChit: publicProcedure
    .input(createChitInputSchema)
    .mutation(({ input }) => createChit(input)),

  getChits: publicProcedure
    .input(getUserDataInputSchema)
    .query(({ input }) => getChits(input)),

  updateChit: publicProcedure
    .input(updateChitInputSchema)
    .mutation(({ input }) => updateChit(input)),

  deleteChit: publicProcedure
    .input(deleteRecordInputSchema)
    .mutation(({ input }) => deleteChit(input)),

  // Creditors Management
  createCreditor: publicProcedure
    .input(createCreditorInputSchema)
    .mutation(({ input }) => createCreditor(input)),

  getCreditors: publicProcedure
    .input(getUserDataInputSchema)
    .query(({ input }) => getCreditors(input)),

  // Credits Management
  createCredit: publicProcedure
    .input(createCreditInputSchema)
    .mutation(({ input }) => createCredit(input)),

  getCredits: publicProcedure
    .input(getUserDataInputSchema)
    .query(({ input }) => getCredits(input)),

  updateCredit: publicProcedure
    .input(updateCreditInputSchema)
    .mutation(({ input }) => updateCredit(input)),

  deleteCredit: publicProcedure
    .input(deleteRecordInputSchema)
    .mutation(({ input }) => deleteCredit(input)),

  // Monthly Budget Management
  createMonthlyBudget: publicProcedure
    .input(createMonthlyBudgetInputSchema)
    .mutation(({ input }) => createMonthlyBudget(input)),

  getMonthlyBudgets: publicProcedure
    .input(getMonthlyDataInputSchema)
    .query(({ input }) => getMonthlyBudgets(input)),

  updateMonthlyBudget: publicProcedure
    .input(updateMonthlyBudgetInputSchema)
    .mutation(({ input }) => updateMonthlyBudget(input)),

  // Dashboard
  getDashboardSummary: publicProcedure
    .input(getUserDataInputSchema)
    .query(({ input }) => getDashboardSummary(input)),
});

export type AppRouter = typeof appRouter;

async function start() {
  const port = process.env['SERVER_PORT'] || 2022;
  const server = createHTTPServer({
    middleware: (req, res, next) => {
      cors()(req, res, next);
    },
    router: appRouter,
    createContext() {
      return {};
    },
  });
  server.listen(port);
  console.log(`TRPC server listening at port: ${port}`);
}

start();