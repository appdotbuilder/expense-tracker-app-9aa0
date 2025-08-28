import { db } from '../db';
import { incomeTable, incomeSourcesTable } from '../db/schema';
import { type UpdateIncomeInput, type Income } from '../schema';
import { eq, and } from 'drizzle-orm';

export const updateIncome = async (input: UpdateIncomeInput): Promise<Income> => {
  try {
    // First, get the existing income record to verify ownership and get current values
    const existingIncome = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, input.id))
      .execute();

    if (existingIncome.length === 0) {
      throw new Error(`Income record with id ${input.id} not found`);
    }

    const currentIncome = existingIncome[0];

    // If source_id is being updated, verify the new source exists and belongs to the same user
    if (input.source_id !== undefined) {
      const sourceExists = await db.select()
        .from(incomeSourcesTable)
        .where(
          and(
            eq(incomeSourcesTable.id, input.source_id),
            eq(incomeSourcesTable.user_id, currentIncome.user_id)
          )
        )
        .execute();

      if (sourceExists.length === 0) {
        throw new Error(`Income source with id ${input.source_id} not found or does not belong to user`);
      }
    }

    // Prepare update values - only include fields that are provided
    const updateValues: any = {
      updated_at: new Date()
    };

    if (input.source_id !== undefined) {
      updateValues.source_id = input.source_id;
    }
    if (input.amount !== undefined) {
      updateValues.amount = input.amount.toString(); // Convert number to string for numeric column
    }
    if (input.date !== undefined) {
      updateValues.date = input.date;
    }
    if (input.notes !== undefined) {
      updateValues.notes = input.notes;
    }

    // Update the income record
    const result = await db.update(incomeTable)
      .set(updateValues)
      .where(eq(incomeTable.id, input.id))
      .returning()
      .execute();

    if (result.length === 0) {
      throw new Error('Failed to update income record');
    }

    // Convert numeric fields back to numbers before returning
    const updatedIncome = result[0];
    return {
      ...updatedIncome,
      amount: parseFloat(updatedIncome.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Income update failed:', error);
    throw error;
  }
};