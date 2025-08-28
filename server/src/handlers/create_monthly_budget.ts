import { db } from '../db';
import { monthlyBudgetsTable, usersTable, categoriesTable, expensesTable } from '../db/schema';
import { type CreateMonthlyBudgetInput, type MonthlyBudget } from '../schema';
import { eq, and, sum, sql } from 'drizzle-orm';

export const createMonthlyBudget = async (input: CreateMonthlyBudgetInput): Promise<MonthlyBudget> => {
  try {
    // 1. Validate the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with ID ${input.user_id} not found`);
    }

    // 2. Validate the category exists and belongs to the user
    const category = await db.select()
      .from(categoriesTable)
      .where(and(
        eq(categoriesTable.id, input.category_id),
        eq(categoriesTable.user_id, input.user_id)
      ))
      .execute();

    if (category.length === 0) {
      throw new Error(`Category with ID ${input.category_id} not found or does not belong to user ${input.user_id}`);
    }

    // 3. Check if budget for this category/month/year already exists
    const existingBudget = await db.select()
      .from(monthlyBudgetsTable)
      .where(and(
        eq(monthlyBudgetsTable.user_id, input.user_id),
        eq(monthlyBudgetsTable.category_id, input.category_id),
        eq(monthlyBudgetsTable.year, input.year),
        eq(monthlyBudgetsTable.month, input.month)
      ))
      .execute();

    if (existingBudget.length > 0) {
      throw new Error(`Monthly budget for category ${input.category_id} in ${input.month}/${input.year} already exists`);
    }

    // 4. Calculate remaining amount based on existing expenses for the month
    const expenseResult = await db.select({
      total: sum(expensesTable.amount)
    })
      .from(expensesTable)
      .where(and(
        eq(expensesTable.user_id, input.user_id),
        eq(expensesTable.category_id, input.category_id),
        sql`EXTRACT(YEAR FROM ${expensesTable.date}) = ${input.year}`,
        sql`EXTRACT(MONTH FROM ${expensesTable.date}) = ${input.month}`
      ))
      .execute();

    const totalExpenses = expenseResult[0]?.total ? parseFloat(expenseResult[0].total) : 0;
    const remainingAmount = input.budget_amount - totalExpenses;

    // 5. Insert new monthly budget record into database
    const result = await db.insert(monthlyBudgetsTable)
      .values({
        user_id: input.user_id,
        category_id: input.category_id,
        budget_amount: input.budget_amount.toString(),
        year: input.year,
        month: input.month,
        remaining_amount: remainingAmount.toString()
      })
      .returning()
      .execute();

    // 6. Convert numeric fields back to numbers before returning
    const budget = result[0];
    return {
      ...budget,
      budget_amount: parseFloat(budget.budget_amount),
      remaining_amount: parseFloat(budget.remaining_amount)
    };
  } catch (error) {
    console.error('Monthly budget creation failed:', error);
    throw error;
  }
};