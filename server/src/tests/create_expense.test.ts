import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, categoriesTable, expensesTable, monthlyBudgetsTable } from '../db/schema';
import { type CreateExpenseInput } from '../schema';
import { createExpense } from '../handlers/create_expense';
import { eq, and } from 'drizzle-orm';

// Test user data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashed_password',
  full_name: 'Test User'
};

// Test category data
const testCategory = {
  name: 'Groceries',
  type: 'expense' as const
};

// Test expense input
const testExpenseInput: CreateExpenseInput = {
  user_id: 1, // Will be set after user creation
  category_id: 1, // Will be set after category creation
  amount: 50.75,
  date: new Date('2023-12-15'),
  notes: 'Weekly grocery shopping'
};

describe('createExpense', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create an expense', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const createdUser = userResult[0];

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        ...testCategory,
        user_id: createdUser.id
      })
      .returning()
      .execute();
    
    const createdCategory = categoryResult[0];

    // Update input with actual IDs
    const expenseInput = {
      ...testExpenseInput,
      user_id: createdUser.id,
      category_id: createdCategory.id
    };

    const result = await createExpense(expenseInput);

    // Basic field validation
    expect(result.user_id).toEqual(createdUser.id);
    expect(result.category_id).toEqual(createdCategory.id);
    expect(result.amount).toEqual(50.75);
    expect(typeof result.amount).toBe('number');
    expect(result.date).toEqual(new Date('2023-12-15'));
    expect(result.notes).toEqual('Weekly grocery shopping');
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should save expense to database', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const createdUser = userResult[0];

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        ...testCategory,
        user_id: createdUser.id
      })
      .returning()
      .execute();
    
    const createdCategory = categoryResult[0];

    // Update input with actual IDs
    const expenseInput = {
      ...testExpenseInput,
      user_id: createdUser.id,
      category_id: createdCategory.id
    };

    const result = await createExpense(expenseInput);

    // Query database to verify expense was saved
    const expenses = await db.select()
      .from(expensesTable)
      .where(eq(expensesTable.id, result.id))
      .execute();

    expect(expenses).toHaveLength(1);
    expect(expenses[0].user_id).toEqual(createdUser.id);
    expect(expenses[0].category_id).toEqual(createdCategory.id);
    expect(parseFloat(expenses[0].amount)).toEqual(50.75);
    expect(expenses[0].date).toEqual(new Date('2023-12-15'));
    expect(expenses[0].notes).toEqual('Weekly grocery shopping');
    expect(expenses[0].created_at).toBeInstanceOf(Date);
    expect(expenses[0].updated_at).toBeInstanceOf(Date);
  });

  it('should update monthly budget remaining amount when budget exists', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const createdUser = userResult[0];

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        ...testCategory,
        user_id: createdUser.id
      })
      .returning()
      .execute();
    
    const createdCategory = categoryResult[0];

    // Create monthly budget
    const budgetResult = await db.insert(monthlyBudgetsTable)
      .values({
        user_id: createdUser.id,
        category_id: createdCategory.id,
        budget_amount: '200.00', // String for numeric column
        year: 2023,
        month: 12,
        remaining_amount: '200.00' // String for numeric column
      })
      .returning()
      .execute();
    
    const createdBudget = budgetResult[0];

    // Update input with actual IDs
    const expenseInput = {
      ...testExpenseInput,
      user_id: createdUser.id,
      category_id: createdCategory.id
    };

    await createExpense(expenseInput);

    // Verify budget remaining amount was updated
    const updatedBudgets = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.id, createdBudget.id))
      .execute();

    expect(updatedBudgets).toHaveLength(1);
    expect(parseFloat(updatedBudgets[0].remaining_amount)).toEqual(149.25); // 200.00 - 50.75
    expect(updatedBudgets[0].updated_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    const expenseInput = {
      ...testExpenseInput,
      user_id: 999, // Non-existent user ID
      category_id: 1
    };

    await expect(createExpense(expenseInput)).rejects.toThrow(/User with id 999 does not exist/i);
  });

  it('should throw error when category does not exist', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const createdUser = userResult[0];

    const expenseInput = {
      ...testExpenseInput,
      user_id: createdUser.id,
      category_id: 999 // Non-existent category ID
    };

    await expect(createExpense(expenseInput)).rejects.toThrow(/Category with id 999 does not exist or does not belong to user/i);
  });

  it('should throw error when category does not belong to user', async () => {
    // Create first user
    const user1Result = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const createdUser1 = user1Result[0];

    // Create second user
    const user2Result = await db.insert(usersTable)
      .values({
        ...testUser,
        email: 'test2@example.com'
      })
      .returning()
      .execute();
    
    const createdUser2 = user2Result[0];

    // Create category for user1
    const categoryResult = await db.insert(categoriesTable)
      .values({
        ...testCategory,
        user_id: createdUser1.id
      })
      .returning()
      .execute();
    
    const createdCategory = categoryResult[0];

    // Try to create expense for user2 with user1's category
    const expenseInput = {
      ...testExpenseInput,
      user_id: createdUser2.id,
      category_id: createdCategory.id
    };

    await expect(createExpense(expenseInput)).rejects.toThrow(/Category with id .* does not exist or does not belong to user/i);
  });

  it('should handle null notes field correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    
    const createdUser = userResult[0];

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        ...testCategory,
        user_id: createdUser.id
      })
      .returning()
      .execute();
    
    const createdCategory = categoryResult[0];

    // Create expense with null notes
    const expenseInput = {
      ...testExpenseInput,
      user_id: createdUser.id,
      category_id: createdCategory.id,
      notes: null
    };

    const result = await createExpense(expenseInput);

    expect(result.notes).toBeNull();
    expect(result.amount).toEqual(50.75);
    expect(typeof result.amount).toBe('number');
  });
});