import { db } from '../db';
import { monthlyBudgetsTable } from '../db/schema';
import { type UpdateMonthlyBudgetInput, type MonthlyBudget } from '../schema';
import { eq } from 'drizzle-orm';

export const updateMonthlyBudget = async (input: UpdateMonthlyBudgetInput): Promise<MonthlyBudget> => {
  try {
    // First, find the existing monthly budget
    const existingBudgets = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.id, input.id))
      .execute();

    if (existingBudgets.length === 0) {
      throw new Error(`Monthly budget with id ${input.id} not found`);
    }

    const existingBudget = existingBudgets[0];

    // Prepare the update values
    const updateValues: any = {};

    if (input.budget_amount !== undefined) {
      updateValues.budget_amount = input.budget_amount.toString();
      // When budget amount changes, recalculate remaining amount
      // Get current spent amount (budget_amount - remaining_amount from existing)
      const currentSpent = parseFloat(existingBudget.budget_amount) - parseFloat(existingBudget.remaining_amount);
      updateValues.remaining_amount = (input.budget_amount - currentSpent).toString();
    }

    if (input.remaining_amount !== undefined) {
      updateValues.remaining_amount = input.remaining_amount.toString();
    }

    // Only update if there are actual changes
    if (Object.keys(updateValues).length === 0) {
      // No changes, return existing budget with proper type conversion
      return {
        ...existingBudget,
        budget_amount: parseFloat(existingBudget.budget_amount),
        remaining_amount: parseFloat(existingBudget.remaining_amount)
      };
    }

    // Add updated_at timestamp
    updateValues.updated_at = new Date();

    // Update the monthly budget
    const result = await db.update(monthlyBudgetsTable)
      .set(updateValues)
      .where(eq(monthlyBudgetsTable.id, input.id))
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const updatedBudget = result[0];
    return {
      ...updatedBudget,
      budget_amount: parseFloat(updatedBudget.budget_amount),
      remaining_amount: parseFloat(updatedBudget.remaining_amount)
    };
  } catch (error) {
    console.error('Monthly budget update failed:', error);
    throw error;
  }
};