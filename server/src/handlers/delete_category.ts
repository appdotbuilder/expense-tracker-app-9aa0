import { db } from '../db';
import { categoriesTable, expensesTable, monthlyBudgetsTable } from '../db/schema';
import { type DeleteRecordInput } from '../schema';
import { eq } from 'drizzle-orm';

export async function deleteCategory(input: DeleteRecordInput): Promise<void> {
  try {
    // 1. Find the category by id to verify it exists
    const categories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, input.id))
      .execute();

    if (categories.length === 0) {
      throw new Error(`Category with id ${input.id} not found`);
    }

    // 2. Check if category is in use by expenses
    const expenseUsage = await db.select()
      .from(expensesTable)
      .where(eq(expensesTable.category_id, input.id))
      .execute();

    if (expenseUsage.length > 0) {
      throw new Error('Cannot delete category as it is being used by existing expenses');
    }

    // 3. Check if category is in use by monthly budgets
    const budgetUsage = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.category_id, input.id))
      .execute();

    if (budgetUsage.length > 0) {
      throw new Error('Cannot delete category as it is being used by existing monthly budgets');
    }

    // 4. Delete the category from database
    await db.delete(categoriesTable)
      .where(eq(categoriesTable.id, input.id))
      .execute();

  } catch (error) {
    console.error('Category deletion failed:', error);
    throw error;
  }
}