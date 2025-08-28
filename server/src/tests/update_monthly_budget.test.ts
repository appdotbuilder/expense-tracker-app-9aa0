import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, categoriesTable, monthlyBudgetsTable } from '../db/schema';
import { type UpdateMonthlyBudgetInput } from '../schema';
import { updateMonthlyBudget } from '../handlers/update_monthly_budget';
import { eq } from 'drizzle-orm';

describe('updateMonthlyBudget', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testCategoryId: number;
  let testBudgetId: number;

  beforeEach(async () => {
    // Create test user
    const user = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    testUserId = user[0].id;

    // Create test category
    const category = await db.insert(categoriesTable)
      .values({
        user_id: testUserId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();
    testCategoryId = category[0].id;

    // Create test monthly budget
    const budget = await db.insert(monthlyBudgetsTable)
      .values({
        user_id: testUserId,
        category_id: testCategoryId,
        budget_amount: '1000.00',
        year: 2024,
        month: 1,
        remaining_amount: '750.00' // 250 spent
      })
      .returning()
      .execute();
    testBudgetId = budget[0].id;
  });

  it('should update budget amount only', async () => {
    const input: UpdateMonthlyBudgetInput = {
      id: testBudgetId,
      budget_amount: 1200.00
    };

    const result = await updateMonthlyBudget(input);

    // Basic field validation
    expect(result.id).toEqual(testBudgetId);
    expect(result.budget_amount).toEqual(1200.00);
    expect(typeof result.budget_amount).toBe('number');
    expect(result.remaining_amount).toEqual(950.00); // 1200 - 250 (spent)
    expect(typeof result.remaining_amount).toBe('number');
    expect(result.user_id).toEqual(testUserId);
    expect(result.category_id).toEqual(testCategoryId);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update remaining amount only', async () => {
    const input: UpdateMonthlyBudgetInput = {
      id: testBudgetId,
      remaining_amount: 600.00
    };

    const result = await updateMonthlyBudget(input);

    expect(result.id).toEqual(testBudgetId);
    expect(result.budget_amount).toEqual(1000.00); // Unchanged
    expect(result.remaining_amount).toEqual(600.00); // Updated
    expect(typeof result.remaining_amount).toBe('number');
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should update both budget and remaining amount', async () => {
    const input: UpdateMonthlyBudgetInput = {
      id: testBudgetId,
      budget_amount: 1500.00,
      remaining_amount: 800.00
    };

    const result = await updateMonthlyBudget(input);

    expect(result.id).toEqual(testBudgetId);
    expect(result.budget_amount).toEqual(1500.00);
    expect(result.remaining_amount).toEqual(800.00); // Explicit value takes precedence
    expect(typeof result.budget_amount).toBe('number');
    expect(typeof result.remaining_amount).toBe('number');
  });

  it('should save updates to database', async () => {
    const input: UpdateMonthlyBudgetInput = {
      id: testBudgetId,
      budget_amount: 1300.00
    };

    await updateMonthlyBudget(input);

    // Query database directly to verify changes
    const budgets = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.id, testBudgetId))
      .execute();

    expect(budgets).toHaveLength(1);
    expect(parseFloat(budgets[0].budget_amount)).toEqual(1300.00);
    expect(parseFloat(budgets[0].remaining_amount)).toEqual(1050.00); // 1300 - 250 spent
    expect(budgets[0].updated_at).toBeInstanceOf(Date);
  });

  it('should handle no changes gracefully', async () => {
    const input: UpdateMonthlyBudgetInput = {
      id: testBudgetId
    };

    const result = await updateMonthlyBudget(input);

    // Should return existing budget with proper conversions
    expect(result.id).toEqual(testBudgetId);
    expect(result.budget_amount).toEqual(1000.00);
    expect(result.remaining_amount).toEqual(750.00);
    expect(typeof result.budget_amount).toBe('number');
    expect(typeof result.remaining_amount).toBe('number');
  });

  it('should throw error for non-existent budget', async () => {
    const input: UpdateMonthlyBudgetInput = {
      id: 99999,
      budget_amount: 500.00
    };

    await expect(updateMonthlyBudget(input)).rejects.toThrow(/Monthly budget with id 99999 not found/i);
  });

  it('should recalculate remaining amount correctly when budget increases', async () => {
    // Start with budget: 1000, remaining: 750, spent: 250
    const input: UpdateMonthlyBudgetInput = {
      id: testBudgetId,
      budget_amount: 1400.00 // Increase by 400
    };

    const result = await updateMonthlyBudget(input);

    expect(result.budget_amount).toEqual(1400.00);
    expect(result.remaining_amount).toEqual(1150.00); // 1400 - 250 spent
  });

  it('should recalculate remaining amount correctly when budget decreases', async () => {
    // Start with budget: 1000, remaining: 750, spent: 250
    const input: UpdateMonthlyBudgetInput = {
      id: testBudgetId,
      budget_amount: 800.00 // Decrease by 200
    };

    const result = await updateMonthlyBudget(input);

    expect(result.budget_amount).toEqual(800.00);
    expect(result.remaining_amount).toEqual(550.00); // 800 - 250 spent
  });

  it('should handle budget decrease below spent amount', async () => {
    // Start with budget: 1000, remaining: 750, spent: 250
    const input: UpdateMonthlyBudgetInput = {
      id: testBudgetId,
      budget_amount: 100.00 // Much less than spent amount
    };

    const result = await updateMonthlyBudget(input);

    expect(result.budget_amount).toEqual(100.00);
    expect(result.remaining_amount).toEqual(-150.00); // 100 - 250 spent (negative)
  });
});