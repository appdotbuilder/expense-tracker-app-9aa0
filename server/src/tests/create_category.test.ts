import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { categoriesTable, usersTable } from '../db/schema';
import { type CreateCategoryInput } from '../schema';
import { createCategory } from '../handlers/create_category';
import { eq } from 'drizzle-orm';

describe('createCategory', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create a test user
  const createTestUser = async () => {
    const result = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    return result[0];
  };

  it('should create an expense category', async () => {
    const testUser = await createTestUser();
    
    const testInput: CreateCategoryInput = {
      user_id: testUser.id,
      name: 'Groceries',
      type: 'expense'
    };

    const result = await createCategory(testInput);

    // Basic field validation
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.user_id).toEqual(testUser.id);
    expect(result.name).toEqual('Groceries');
    expect(result.type).toEqual('expense');
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should create an income category', async () => {
    const testUser = await createTestUser();
    
    const testInput: CreateCategoryInput = {
      user_id: testUser.id,
      name: 'Salary',
      type: 'income'
    };

    const result = await createCategory(testInput);

    // Basic field validation
    expect(result.id).toBeDefined();
    expect(typeof result.id).toBe('number');
    expect(result.user_id).toEqual(testUser.id);
    expect(result.name).toEqual('Salary');
    expect(result.type).toEqual('income');
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save category to database', async () => {
    const testUser = await createTestUser();
    
    const testInput: CreateCategoryInput = {
      user_id: testUser.id,
      name: 'Entertainment',
      type: 'expense'
    };

    const result = await createCategory(testInput);

    // Query the database to verify the category was saved
    const categories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.id, result.id))
      .execute();

    expect(categories).toHaveLength(1);
    expect(categories[0].id).toEqual(result.id);
    expect(categories[0].user_id).toEqual(testUser.id);
    expect(categories[0].name).toEqual('Entertainment');
    expect(categories[0].type).toEqual('expense');
    expect(categories[0].created_at).toBeInstanceOf(Date);
  });

  it('should create multiple categories for the same user', async () => {
    const testUser = await createTestUser();
    
    const expenseInput: CreateCategoryInput = {
      user_id: testUser.id,
      name: 'Food',
      type: 'expense'
    };

    const incomeInput: CreateCategoryInput = {
      user_id: testUser.id,
      name: 'Freelance',
      type: 'income'
    };

    const expenseCategory = await createCategory(expenseInput);
    const incomeCategory = await createCategory(incomeInput);

    // Verify both categories were created
    expect(expenseCategory.id).toBeDefined();
    expect(incomeCategory.id).toBeDefined();
    expect(expenseCategory.id).not.toEqual(incomeCategory.id);
    
    expect(expenseCategory.name).toEqual('Food');
    expect(expenseCategory.type).toEqual('expense');
    
    expect(incomeCategory.name).toEqual('Freelance');
    expect(incomeCategory.type).toEqual('income');

    // Verify both are in the database
    const categories = await db.select()
      .from(categoriesTable)
      .where(eq(categoriesTable.user_id, testUser.id))
      .execute();

    expect(categories).toHaveLength(2);
  });

  it('should throw error when user does not exist', async () => {
    const testInput: CreateCategoryInput = {
      user_id: 99999, // Non-existent user ID
      name: 'Test Category',
      type: 'expense'
    };

    expect(createCategory(testInput)).rejects.toThrow(/user with id 99999 does not exist/i);
  });

  it('should handle categories with same name but different types', async () => {
    const testUser = await createTestUser();
    
    const expenseInput: CreateCategoryInput = {
      user_id: testUser.id,
      name: 'Business',
      type: 'expense'
    };

    const incomeInput: CreateCategoryInput = {
      user_id: testUser.id,
      name: 'Business',
      type: 'income'
    };

    const expenseCategory = await createCategory(expenseInput);
    const incomeCategory = await createCategory(incomeInput);

    expect(expenseCategory.name).toEqual('Business');
    expect(expenseCategory.type).toEqual('expense');
    
    expect(incomeCategory.name).toEqual('Business');
    expect(incomeCategory.type).toEqual('income');

    // Both should be successfully created
    expect(expenseCategory.id).toBeDefined();
    expect(incomeCategory.id).toBeDefined();
    expect(expenseCategory.id).not.toEqual(incomeCategory.id);
  });
});