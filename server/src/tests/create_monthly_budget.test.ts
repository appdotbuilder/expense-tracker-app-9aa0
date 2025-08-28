import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, categoriesTable, expensesTable, monthlyBudgetsTable } from '../db/schema';
import { type CreateMonthlyBudgetInput } from '../schema';
import { createMonthlyBudget } from '../handlers/create_monthly_budget';
import { eq, and } from 'drizzle-orm';

describe('createMonthlyBudget', () => {
  let testUserId: number;
  let testCategoryId: number;

  beforeEach(async () => {
    await createDB();

    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    testUserId = userResult[0].id;

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        user_id: testUserId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();

    testCategoryId = categoryResult[0].id;
  });

  afterEach(resetDB);

  const testInput: CreateMonthlyBudgetInput = {
    user_id: 0, // Will be set in tests
    category_id: 0, // Will be set in tests
    budget_amount: 1000,
    year: 2024,
    month: 3
  };

  it('should create a monthly budget with no existing expenses', async () => {
    const input = {
      ...testInput,
      user_id: testUserId,
      category_id: testCategoryId
    };

    const result = await createMonthlyBudget(input);

    // Basic field validation
    expect(result.user_id).toEqual(testUserId);
    expect(result.category_id).toEqual(testCategoryId);
    expect(result.budget_amount).toEqual(1000);
    expect(result.year).toEqual(2024);
    expect(result.month).toEqual(3);
    expect(result.remaining_amount).toEqual(1000); // No expenses, so remaining equals budget
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(typeof result.budget_amount).toBe('number');
    expect(typeof result.remaining_amount).toBe('number');
  });

  it('should create a monthly budget with existing expenses', async () => {
    const input = {
      ...testInput,
      user_id: testUserId,
      category_id: testCategoryId,
      budget_amount: 1000
    };

    // Create some expenses for the same month/year
    await db.insert(expensesTable)
      .values([
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '150.50',
          date: new Date('2024-03-15'),
          notes: null
        },
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '200.25',
          date: new Date('2024-03-20'),
          notes: null
        }
      ])
      .execute();

    const result = await createMonthlyBudget(input);

    expect(result.budget_amount).toEqual(1000);
    expect(result.remaining_amount).toEqual(649.25); // 1000 - (150.50 + 200.25)
  });

  it('should only consider expenses from the same month and year', async () => {
    const input = {
      ...testInput,
      user_id: testUserId,
      category_id: testCategoryId,
      year: 2024,
      month: 3
    };

    // Create expenses in different months/years
    await db.insert(expensesTable)
      .values([
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '100.00',
          date: new Date('2024-03-15'), // Same month/year - should count
          notes: null
        },
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '200.00',
          date: new Date('2024-04-15'), // Different month - should not count
          notes: null
        },
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '300.00',
          date: new Date('2023-03-15'), // Different year - should not count
          notes: null
        }
      ])
      .execute();

    const result = await createMonthlyBudget(input);

    expect(result.budget_amount).toEqual(1000);
    expect(result.remaining_amount).toEqual(900); // 1000 - 100 (only March 2024 expense)
  });

  it('should save budget to database correctly', async () => {
    const input = {
      ...testInput,
      user_id: testUserId,
      category_id: testCategoryId
    };

    const result = await createMonthlyBudget(input);

    // Query database to verify budget was saved
    const budgets = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.id, result.id))
      .execute();

    expect(budgets).toHaveLength(1);
    expect(budgets[0].user_id).toEqual(testUserId);
    expect(budgets[0].category_id).toEqual(testCategoryId);
    expect(parseFloat(budgets[0].budget_amount)).toEqual(1000);
    expect(budgets[0].year).toEqual(2024);
    expect(budgets[0].month).toEqual(3);
    expect(budgets[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error if user does not exist', async () => {
    const input = {
      ...testInput,
      user_id: 99999, // Non-existent user
      category_id: testCategoryId
    };

    expect(createMonthlyBudget(input)).rejects.toThrow(/User with ID 99999 not found/i);
  });

  it('should throw error if category does not exist', async () => {
    const input = {
      ...testInput,
      user_id: testUserId,
      category_id: 99999 // Non-existent category
    };

    expect(createMonthlyBudget(input)).rejects.toThrow(/Category with ID 99999 not found/i);
  });

  it('should throw error if category does not belong to user', async () => {
    // Create another user
    const otherUserResult = await db.insert(usersTable)
      .values({
        email: 'other@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Other User'
      })
      .returning()
      .execute();

    const otherUserId = otherUserResult[0].id;

    // Create category for other user
    const otherCategoryResult = await db.insert(categoriesTable)
      .values({
        user_id: otherUserId,
        name: 'Other Category',
        type: 'expense'
      })
      .returning()
      .execute();

    const otherCategoryId = otherCategoryResult[0].id;

    const input = {
      ...testInput,
      user_id: testUserId, // First user
      category_id: otherCategoryId // Category belongs to second user
    };

    expect(createMonthlyBudget(input)).rejects.toThrow(/does not belong to user/i);
  });

  it('should throw error if budget already exists for same category/month/year', async () => {
    const input = {
      ...testInput,
      user_id: testUserId,
      category_id: testCategoryId
    };

    // Create first budget
    await createMonthlyBudget(input);

    // Try to create duplicate budget
    expect(createMonthlyBudget(input)).rejects.toThrow(/Monthly budget .* already exists/i);
  });

  it('should allow creating budget for same category in different month', async () => {
    const input = {
      ...testInput,
      user_id: testUserId,
      category_id: testCategoryId,
      month: 3
    };

    // Create first budget for March
    const marchBudget = await createMonthlyBudget(input);

    // Create second budget for April (should succeed)
    const aprilInput = { ...input, month: 4 };
    const aprilBudget = await createMonthlyBudget(aprilInput);

    expect(marchBudget.month).toEqual(3);
    expect(aprilBudget.month).toEqual(4);
    expect(marchBudget.id).not.toEqual(aprilBudget.id);
  });

  it('should handle budget with negative remaining amount', async () => {
    const input = {
      ...testInput,
      user_id: testUserId,
      category_id: testCategoryId,
      budget_amount: 500 // Lower budget amount
    };

    // Create expenses that exceed budget
    await db.insert(expensesTable)
      .values({
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '750.00', // More than budget
        date: new Date('2024-03-15'),
        notes: null
      })
      .execute();

    const result = await createMonthlyBudget(input);

    expect(result.budget_amount).toEqual(500);
    expect(result.remaining_amount).toEqual(-250); // 500 - 750 = -250
  });
});