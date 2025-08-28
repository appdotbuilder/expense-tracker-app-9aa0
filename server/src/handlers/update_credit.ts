import { db } from '../db';
import { creditsTable } from '../db/schema';
import { type UpdateCreditInput, type Credit } from '../schema';
import { eq } from 'drizzle-orm';

export const updateCredit = async (input: UpdateCreditInput): Promise<Credit> => {
  try {
    // First, check if the credit exists
    const existingCredit = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, input.id))
      .execute();

    if (existingCredit.length === 0) {
      throw new Error(`Credit with id ${input.id} not found`);
    }

    // Build the update object with only provided fields
    const updateData: any = {
      updated_at: new Date()
    };

    if (input.creditor_id !== undefined) {
      updateData.creditor_id = input.creditor_id;
    }

    if (input.amount !== undefined) {
      updateData.amount = input.amount.toString(); // Convert to string for numeric column
    }

    if (input.due_date !== undefined) {
      updateData.due_date = input.due_date;
    }

    if (input.notes !== undefined) {
      updateData.notes = input.notes;
    }

    if (input.is_paid !== undefined) {
      updateData.is_paid = input.is_paid;
    }

    // Update the credit record
    const result = await db.update(creditsTable)
      .set(updateData)
      .where(eq(creditsTable.id, input.id))
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const credit = result[0];
    return {
      ...credit,
      amount: parseFloat(credit.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Credit update failed:', error);
    throw error;
  }
};