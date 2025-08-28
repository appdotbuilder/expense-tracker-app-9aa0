import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, categoriesTable, monthlyBudgetsTable, expensesTable } from '../db/schema';
import { type GetMonthlyDataInput } from '../schema';
import { getMonthlyBudgets } from '../handlers/get_monthly_budgets';
import { eq } from 'drizzle-orm';

describe('getMonthlyBudgets', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  const testInput: GetMonthlyDataInput = {
    user_id: 1,
    year: 2024,
    month: 3
  };

  it('should return monthly budgets for user', async () => {
    // Create test user
    await db.insert(usersTable).values({
      email: 'test@example.com',
      password_hash: 'hashed',
      full_name: 'Test User'
    }).execute();

    // Create test category
    await db.insert(categoriesTable).values({
      user_id: 1,
      name: 'Food',
      type: 'expense'
    }).execute();

    // Create monthly budget
    await db.insert(monthlyBudgetsTable).values({
      user_id: 1,
      category_id: 1,
      budget_amount: '500.00',
      year: 2024,
      month: 3,
      remaining_amount: '500.00'
    }).execute();

    const result = await getMonthlyBudgets(testInput);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toBe(1);
    expect(result[0].category_id).toBe(1);
    expect(result[0].budget_amount).toBe(500);
    expect(result[0].remaining_amount).toBe(500);
    expect(result[0].year).toBe(2024);
    expect(result[0].month).toBe(3);
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
  });

  it('should calculate remaining amount based on expenses', async () => {
    // Create test user
    await db.insert(usersTable).values({
      email: 'test@example.com',
      password_hash: 'hashed',
      full_name: 'Test User'
    }).execute();

    // Create test category
    await db.insert(categoriesTable).values({
      user_id: 1,
      name: 'Food',
      type: 'expense'
    }).execute();

    // Create monthly budget
    await db.insert(monthlyBudgetsTable).values({
      user_id: 1,
      category_id: 1,
      budget_amount: '500.00',
      year: 2024,
      month: 3,
      remaining_amount: '500.00'
    }).execute();

    // Create expenses in March 2024
    await db.insert(expensesTable).values([
      {
        user_id: 1,
        category_id: 1,
        amount: '150.50',
        date: new Date('2024-03-15'),
        notes: 'Groceries'
      },
      {
        user_id: 1,
        category_id: 1,
        amount: '75.25',
        date: new Date('2024-03-20'),
        notes: 'Restaurant'
      }
    ]).execute();

    const result = await getMonthlyBudgets(testInput);

    expect(result).toHaveLength(1);
    expect(result[0].budget_amount).toBe(500);
    expect(result[0].remaining_amount).toBe(274.25); // 500 - 150.50 - 75.25
  });

  it('should update remaining amount in database', async () => {
    // Create test user
    await db.insert(usersTable).values({
      email: 'test@example.com',
      password_hash: 'hashed',
      full_name: 'Test User'
    }).execute();

    // Create test category
    await db.insert(categoriesTable).values({
      user_id: 1,
      name: 'Food',
      type: 'expense'
    }).execute();

    // Create monthly budget
    await db.insert(monthlyBudgetsTable).values({
      user_id: 1,
      category_id: 1,
      budget_amount: '300.00',
      year: 2024,
      month: 3,
      remaining_amount: '300.00'
    }).execute();

    // Create expense
    await db.insert(expensesTable).values({
      user_id: 1,
      category_id: 1,
      amount: '100.00',
      date: new Date('2024-03-10'),
      notes: 'Test expense'
    }).execute();

    await getMonthlyBudgets(testInput);

    // Verify database was updated
    const updatedBudget = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.user_id, 1))
      .execute();

    expect(updatedBudget).toHaveLength(1);
    expect(parseFloat(updatedBudget[0].remaining_amount)).toBe(200); // 300 - 100
  });

  it('should only include expenses from specified month', async () => {
    // Create test user
    await db.insert(usersTable).values({
      email: 'test@example.com',
      password_hash: 'hashed',
      full_name: 'Test User'
    }).execute();

    // Create test category
    await db.insert(categoriesTable).values({
      user_id: 1,
      name: 'Food',
      type: 'expense'
    }).execute();

    // Create monthly budget for March 2024
    await db.insert(monthlyBudgetsTable).values({
      user_id: 1,
      category_id: 1,
      budget_amount: '400.00',
      year: 2024,
      month: 3,
      remaining_amount: '400.00'
    }).execute();

    // Create expenses in different months
    await db.insert(expensesTable).values([
      {
        user_id: 1,
        category_id: 1,
        amount: '100.00',
        date: new Date('2024-02-15'), // February - should be excluded
        notes: 'February expense'
      },
      {
        user_id: 1,
        category_id: 1,
        amount: '150.00',
        date: new Date('2024-03-15'), // March - should be included
        notes: 'March expense'
      },
      {
        user_id: 1,
        category_id: 1,
        amount: '200.00',
        date: new Date('2024-04-15'), // April - should be excluded
        notes: 'April expense'
      }
    ]).execute();

    const result = await getMonthlyBudgets(testInput);

    expect(result).toHaveLength(1);
    expect(result[0].remaining_amount).toBe(250); // 400 - 150 (only March expense)
  });

  it('should handle multiple budgets for same user and month', async () => {
    // Create test user
    await db.insert(usersTable).values({
      email: 'test@example.com',
      password_hash: 'hashed',
      full_name: 'Test User'
    }).execute();

    // Create test categories
    await db.insert(categoriesTable).values([
      {
        user_id: 1,
        name: 'Food',
        type: 'expense'
      },
      {
        user_id: 1,
        name: 'Transport',
        type: 'expense'
      }
    ]).execute();

    // Create multiple monthly budgets
    await db.insert(monthlyBudgetsTable).values([
      {
        user_id: 1,
        category_id: 1,
        budget_amount: '500.00',
        year: 2024,
        month: 3,
        remaining_amount: '500.00'
      },
      {
        user_id: 1,
        category_id: 2,
        budget_amount: '200.00',
        year: 2024,
        month: 3,
        remaining_amount: '200.00'
      }
    ]).execute();

    // Create expenses for each category
    await db.insert(expensesTable).values([
      {
        user_id: 1,
        category_id: 1,
        amount: '100.00',
        date: new Date('2024-03-15'),
        notes: 'Food expense'
      },
      {
        user_id: 1,
        category_id: 2,
        amount: '50.00',
        date: new Date('2024-03-20'),
        notes: 'Transport expense'
      }
    ]).execute();

    const result = await getMonthlyBudgets(testInput);

    expect(result).toHaveLength(2);
    
    const foodBudget = result.find(b => b.category_id === 1);
    const transportBudget = result.find(b => b.category_id === 2);

    expect(foodBudget?.remaining_amount).toBe(400); // 500 - 100
    expect(transportBudget?.remaining_amount).toBe(150); // 200 - 50
  });

  it('should handle budget with no expenses', async () => {
    // Create test user
    await db.insert(usersTable).values({
      email: 'test@example.com',
      password_hash: 'hashed',
      full_name: 'Test User'
    }).execute();

    // Create test category
    await db.insert(categoriesTable).values({
      user_id: 1,
      name: 'Food',
      type: 'expense'
    }).execute();

    // Create monthly budget with no expenses
    await db.insert(monthlyBudgetsTable).values({
      user_id: 1,
      category_id: 1,
      budget_amount: '300.00',
      year: 2024,
      month: 3,
      remaining_amount: '300.00'
    }).execute();

    const result = await getMonthlyBudgets(testInput);

    expect(result).toHaveLength(1);
    expect(result[0].budget_amount).toBe(300);
    expect(result[0].remaining_amount).toBe(300); // No expenses, so full budget remains
  });

  it('should return empty array when no budgets exist', async () => {
    // Create test user but no budgets
    await db.insert(usersTable).values({
      email: 'test@example.com',
      password_hash: 'hashed',
      full_name: 'Test User'
    }).execute();

    const result = await getMonthlyBudgets(testInput);

    expect(result).toHaveLength(0);
  });

  it('should filter budgets by user_id', async () => {
    // Create multiple users
    await db.insert(usersTable).values([
      {
        email: 'user1@example.com',
        password_hash: 'hashed',
        full_name: 'User 1'
      },
      {
        email: 'user2@example.com',
        password_hash: 'hashed',
        full_name: 'User 2'
      }
    ]).execute();

    // Create categories for both users
    await db.insert(categoriesTable).values([
      {
        user_id: 1,
        name: 'Food',
        type: 'expense'
      },
      {
        user_id: 2,
        name: 'Food',
        type: 'expense'
      }
    ]).execute();

    // Create budgets for both users
    await db.insert(monthlyBudgetsTable).values([
      {
        user_id: 1,
        category_id: 1,
        budget_amount: '500.00',
        year: 2024,
        month: 3,
        remaining_amount: '500.00'
      },
      {
        user_id: 2,
        category_id: 2,
        budget_amount: '600.00',
        year: 2024,
        month: 3,
        remaining_amount: '600.00'
      }
    ]).execute();

    const result = await getMonthlyBudgets(testInput); // user_id: 1

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toBe(1);
    expect(result[0].budget_amount).toBe(500);
  });
});