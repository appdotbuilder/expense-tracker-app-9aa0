import { db } from '../db';
import { creditorsTable, usersTable } from '../db/schema';
import { type CreateCreditorInput, type Creditor } from '../schema';
import { eq } from 'drizzle-orm';

export const createCreditor = async (input: CreateCreditorInput): Promise<Creditor> => {
  try {
    // Validate that the user exists
    const user = await db.select()
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (user.length === 0) {
      throw new Error(`User with id ${input.user_id} not found`);
    }

    // Insert creditor record
    const result = await db.insert(creditorsTable)
      .values({
        user_id: input.user_id,
        name: input.name,
        contact_info: input.contact_info
      })
      .returning()
      .execute();

    return result[0];
  } catch (error) {
    console.error('Creditor creation failed:', error);
    throw error;
  }
};