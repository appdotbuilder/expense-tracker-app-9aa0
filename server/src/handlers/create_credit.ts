import { db } from '../db';
import { creditsTable, usersTable, creditorsTable } from '../db/schema';
import { type CreateCreditInput, type Credit } from '../schema';
import { eq } from 'drizzle-orm';

export const createCredit = async (input: CreateCreditInput): Promise<Credit> => {
  try {
    // Validate that user exists
    const userExists = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (userExists.length === 0) {
      throw new Error(`User with id ${input.user_id} does not exist`);
    }

    // Validate that creditor exists and belongs to the user
    const creditorExists = await db.select()
      .from(creditorsTable)
      .where(eq(creditorsTable.id, input.creditor_id))
      .execute();

    if (creditorExists.length === 0) {
      throw new Error(`Creditor with id ${input.creditor_id} does not exist`);
    }

    if (creditorExists[0].user_id !== input.user_id) {
      throw new Error(`Creditor with id ${input.creditor_id} does not belong to user ${input.user_id}`);
    }

    // Insert credit record
    const result = await db.insert(creditsTable)
      .values({
        user_id: input.user_id,
        creditor_id: input.creditor_id,
        amount: input.amount.toString(), // Convert number to string for numeric column
        due_date: input.due_date,
        notes: input.notes,
        is_paid: false // Default value as per requirements
      })
      .returning()
      .execute();

    // Convert numeric fields back to numbers before returning
    const credit = result[0];
    return {
      ...credit,
      amount: parseFloat(credit.amount) // Convert string back to number
    };
  } catch (error) {
    console.error('Credit creation failed:', error);
    throw error;
  }
};