import { db } from '../db';
import { categoriesTable } from '../db/schema';
import { type Category, type GetUserDataInput } from '../schema';
import { eq } from 'drizzle-orm';

export const getCategories = async (input: GetUserDataInput): Promise<Category[]> => {
  try {
    // Query categories table filtered by user_id
    const results = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.user_id, input.user_id))
      .execute();

    // Return the list of categories (no numeric conversions needed for this table)
    return results;
  } catch (error) {
    console.error('Categories retrieval failed:', error);
    throw error;
  }
};