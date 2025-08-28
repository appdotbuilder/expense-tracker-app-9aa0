import { db } from '../db';
import { incomeTable } from '../db/schema';
import { eq } from 'drizzle-orm';
import { type DeleteRecordInput } from '../schema';

export const deleteIncome = async (input: DeleteRecordInput): Promise<void> => {
  try {
    // First verify the income record exists
    const existingIncome = await db.select()
      .from(incomeTable)
      .where(eq(incomeTable.id, input.id))
      .execute();

    if (existingIncome.length === 0) {
      throw new Error(`Income record with id ${input.id} not found`);
    }

    // Delete the income record
    const result = await db.delete(incomeTable)
      .where(eq(incomeTable.id, input.id))
      .execute();

    // Verify deletion was successful
    if (result.rowCount === 0) {
      throw new Error(`Failed to delete income record with id ${input.id}`);
    }
  } catch (error) {
    console.error('Income deletion failed:', error);
    throw error;
  }
};