import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { categoriesTable, usersTable, expensesTable, monthlyBudgetsTable } from '../db/schema';
import { type DeleteRecordInput } from '../schema';
import { deleteCategory } from '../handlers/delete_category';
import { eq } from 'drizzle-orm';

// Test input
const testInput: DeleteRecordInput = {
  id: 1
};

describe('deleteCategory', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete a category successfully', async () => {
    // Create a test user first
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = users[0].id;

    // Create a test category
    const categories = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Test Category',
        type: 'expense'
      })
      .returning()
      .execute();

    const categoryId = categories[0].id;

    // Delete the category
    await deleteCategory({ id: categoryId });

    // Verify category is deleted
    const remainingCategories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, categoryId))
      .execute();

    expect(remainingCategories).toHaveLength(0);
  });

  it('should throw error when category does not exist', async () => {
    const nonExistentId = 999;

    await expect(deleteCategory({ id: nonExistentId }))
      .rejects.toThrow(/Category with id 999 not found/i);
  });

  it('should throw error when category is used by expenses', async () => {
    // Create a test user first
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = users[0].id;

    // Create a test category
    const categories = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Test Category',
        type: 'expense'
      })
      .returning()
      .execute();

    const categoryId = categories[0].id;

    // Create an expense using this category
    await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '100.00',
        date: new Date(),
        notes: null
      })
      .execute();

    // Attempt to delete the category
    await expect(deleteCategory({ id: categoryId }))
      .rejects.toThrow(/Cannot delete category as it is being used by existing expenses/i);

    // Verify category still exists
    const remainingCategories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, categoryId))
      .execute();

    expect(remainingCategories).toHaveLength(1);
  });

  it('should throw error when category is used by monthly budgets', async () => {
    // Create a test user first
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = users[0].id;

    // Create a test category
    const categories = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Test Category',
        type: 'expense'
      })
      .returning()
      .execute();

    const categoryId = categories[0].id;

    // Create a monthly budget using this category
    await db.insert(monthlyBudgetsTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        budget_amount: '500.00',
        year: 2024,
        month: 1,
        remaining_amount: '500.00'
      })
      .execute();

    // Attempt to delete the category
    await expect(deleteCategory({ id: categoryId }))
      .rejects.toThrow(/Cannot delete category as it is being used by existing monthly budgets/i);

    // Verify category still exists
    const remainingCategories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, categoryId))
      .execute();

    expect(remainingCategories).toHaveLength(1);
  });

  it('should throw error when category is used by both expenses and budgets', async () => {
    // Create a test user first
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = users[0].id;

    // Create a test category
    const categories = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Test Category',
        type: 'expense'
      })
      .returning()
      .execute();

    const categoryId = categories[0].id;

    // Create an expense using this category
    await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '100.00',
        date: new Date(),
        notes: null
      })
      .execute();

    // Create a monthly budget using this category
    await db.insert(monthlyBudgetsTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        budget_amount: '500.00',
        year: 2024,
        month: 1,
        remaining_amount: '500.00'
      })
      .execute();

    // Attempt to delete the category - should fail on expenses first
    await expect(deleteCategory({ id: categoryId }))
      .rejects.toThrow(/Cannot delete category as it is being used by existing expenses/i);

    // Verify category still exists
    const remainingCategories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, categoryId))
      .execute();

    expect(remainingCategories).toHaveLength(1);
  });

  it('should handle deletion of income type category', async () => {
    // Create a test user first
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = users[0].id;

    // Create an income type category
    const categories = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Salary Category',
        type: 'income'
      })
      .returning()
      .execute();

    const categoryId = categories[0].id;

    // Delete the income category
    await deleteCategory({ id: categoryId });

    // Verify category is deleted
    const remainingCategories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, categoryId))
      .execute();

    expect(remainingCategories).toHaveLength(0);
  });

  it('should verify category was actually deleted from database', async () => {
    // Create a test user first
    const users = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = users[0].id;

    // Create multiple test categories
    const categories = await db.insert(categoriesTable)
      .values([
        {
          user_id: userId,
          name: 'Category 1',
          type: 'expense'
        },
        {
          user_id: userId,
          name: 'Category 2',
          type: 'expense'
        }
      ])
      .returning()
      .execute();

    const categoryToDeleteId = categories[0].id;
    const categoryToKeepId = categories[1].id;

    // Verify both categories exist initially
    const initialCategories = await db.select()
      .from(categoriesTable)
      .execute();
    
    expect(initialCategories).toHaveLength(2);

    // Delete one category
    await deleteCategory({ id: categoryToDeleteId });

    // Verify only one category remains
    const remainingCategories = await db.select()
      .from(categoriesTable)
      .execute();

    expect(remainingCategories).toHaveLength(1);
    expect(remainingCategories[0].id).toEqual(categoryToKeepId);
    expect(remainingCategories[0].name).toEqual('Category 2');
  });
});