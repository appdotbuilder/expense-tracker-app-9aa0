import { db } from '../db';
import { categoriesTable, usersTable } from '../db/schema';
import { type CreateCategoryInput, type Category } from '../schema';
import { eq } from 'drizzle-orm';

export const createCategory = async (input: CreateCategoryInput): Promise<Category> => {
  try {
    // 1. Validate that the user exists
    const userExists = await db.select({ id: usersTable.id })
      .from(usersTable)
      .where(eq(usersTable.id, input.user_id))
      .execute();

    if (userExists.length === 0) {
      throw new Error(`User with id ${input.user_id} does not exist`);
    }

    // 2. Insert new category record into database
    const result = await db.insert(categoriesTable)
      .values({
        user_id: input.user_id,
        name: input.name,
        type: input.type
      })
      .returning()
      .execute();

    // 3. Return the created category
    return result[0];
  } catch (error) {
    console.error('Category creation failed:', error);
    throw error;
  }
};