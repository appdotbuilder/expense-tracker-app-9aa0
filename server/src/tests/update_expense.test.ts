import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, categoriesTable, expensesTable, monthlyBudgetsTable } from '../db/schema';
import { type UpdateExpenseInput } from '../schema';
import { updateExpense } from '../handlers/update_expense';
import { eq, and } from 'drizzle-orm';

describe('updateExpense', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should update basic expense fields', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();
    const categoryId = categoryResult[0].id;

    // Create test expense
    const expenseResult = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '100.50',
        date: new Date('2024-01-15'),
        notes: 'Original notes'
      })
      .returning()
      .execute();
    const expenseId = expenseResult[0].id;

    // Update expense
    const updateInput: UpdateExpenseInput = {
      id: expenseId,
      amount: 150.75,
      notes: 'Updated notes'
    };

    const result = await updateExpense(updateInput);

    // Verify updated fields
    expect(result.id).toEqual(expenseId);
    expect(result.amount).toEqual(150.75);
    expect(result.notes).toEqual('Updated notes');
    expect(result.category_id).toEqual(categoryId);
    expect(result.user_id).toEqual(userId);
    expect(result.updated_at).toBeInstanceOf(Date);
    expect(typeof result.amount).toBe('number');
  });

  it('should update expense category and adjust budgets', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create two test categories
    const categoryResult1 = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();
    const oldCategoryId = categoryResult1[0].id;

    const categoryResult2 = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Transport',
        type: 'expense'
      })
      .returning()
      .execute();
    const newCategoryId = categoryResult2[0].id;

    // Create monthly budgets for both categories
    await db.insert(monthlyBudgetsTable)
      .values({
        user_id: userId,
        category_id: oldCategoryId,
        budget_amount: '1000.00',
        year: 2024,
        month: 1,
        remaining_amount: '900.00' // Already has 100 spent
      })
      .execute();

    await db.insert(monthlyBudgetsTable)
      .values({
        user_id: userId,
        category_id: newCategoryId,
        budget_amount: '500.00',
        year: 2024,
        month: 1,
        remaining_amount: '500.00' // No spending yet
      })
      .execute();

    // Create test expense in old category
    const expenseResult = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: oldCategoryId,
        amount: '100.00',
        date: new Date('2024-01-15'),
        notes: 'Test expense'
      })
      .returning()
      .execute();
    const expenseId = expenseResult[0].id;

    // Update expense to new category
    const updateInput: UpdateExpenseInput = {
      id: expenseId,
      category_id: newCategoryId
    };

    const result = await updateExpense(updateInput);

    // Verify expense update
    expect(result.category_id).toEqual(newCategoryId);

    // Verify budget adjustments
    const oldBudget = await db.select()
      .from(monthlyBudgetsTable)
      .where(and(
        eq(monthlyBudgetsTable.user_id, userId),
        eq(monthlyBudgetsTable.category_id, oldCategoryId),
        eq(monthlyBudgetsTable.year, 2024),
        eq(monthlyBudgetsTable.month, 1)
      ))
      .execute();

    const newBudget = await db.select()
      .from(monthlyBudgetsTable)
      .where(and(
        eq(monthlyBudgetsTable.user_id, userId),
        eq(monthlyBudgetsTable.category_id, newCategoryId),
        eq(monthlyBudgetsTable.year, 2024),
        eq(monthlyBudgetsTable.month, 1)
      ))
      .execute();

    // Old category should have amount restored (900 + 100 = 1000)
    expect(parseFloat(oldBudget[0].remaining_amount)).toEqual(1000.00);
    // New category should have amount deducted (500 - 100 = 400)
    expect(parseFloat(newBudget[0].remaining_amount)).toEqual(400.00);
  });

  it('should update expense amount and adjust budget accordingly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();
    const categoryId = categoryResult[0].id;

    // Create monthly budget
    await db.insert(monthlyBudgetsTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        budget_amount: '1000.00',
        year: 2024,
        month: 1,
        remaining_amount: '900.00' // Already has 100 spent
      })
      .execute();

    // Create test expense
    const expenseResult = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '100.00',
        date: new Date('2024-01-15'),
        notes: 'Test expense'
      })
      .returning()
      .execute();
    const expenseId = expenseResult[0].id;

    // Update expense amount from 100 to 150
    const updateInput: UpdateExpenseInput = {
      id: expenseId,
      amount: 150.00
    };

    const result = await updateExpense(updateInput);

    // Verify expense update
    expect(result.amount).toEqual(150.00);

    // Verify budget adjustment (difference of 50 deducted)
    const budget = await db.select()
      .from(monthlyBudgetsTable)
      .where(and(
        eq(monthlyBudgetsTable.user_id, userId),
        eq(monthlyBudgetsTable.category_id, categoryId),
        eq(monthlyBudgetsTable.year, 2024),
        eq(monthlyBudgetsTable.month, 1)
      ))
      .execute();

    // Budget should be reduced by the difference (900 - 50 = 850)
    expect(parseFloat(budget[0].remaining_amount)).toEqual(850.00);
  });

  it('should update expense date field', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();
    const categoryId = categoryResult[0].id;

    // Create test expense
    const expenseResult = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '100.00',
        date: new Date('2024-01-15'),
        notes: 'Test expense'
      })
      .returning()
      .execute();
    const expenseId = expenseResult[0].id;

    // Update expense date
    const newDate = new Date('2024-02-20');
    const updateInput: UpdateExpenseInput = {
      id: expenseId,
      date: newDate
    };

    const result = await updateExpense(updateInput);

    // Verify date update
    expect(result.date).toEqual(newDate);
  });

  it('should handle partial updates correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();
    const categoryId = categoryResult[0].id;

    // Create test expense
    const expenseResult = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '100.00',
        date: new Date('2024-01-15'),
        notes: 'Original notes'
      })
      .returning()
      .execute();
    const expenseId = expenseResult[0].id;

    // Update only notes
    const updateInput: UpdateExpenseInput = {
      id: expenseId,
      notes: 'Updated notes only'
    };

    const result = await updateExpense(updateInput);

    // Verify only notes changed, other fields remained the same
    expect(result.notes).toEqual('Updated notes only');
    expect(result.amount).toEqual(100.00);
    expect(result.category_id).toEqual(categoryId);
    expect(result.date).toEqual(new Date('2024-01-15'));
  });

  it('should throw error for non-existent expense', async () => {
    const updateInput: UpdateExpenseInput = {
      id: 99999,
      amount: 100.00
    };

    await expect(updateExpense(updateInput)).rejects.toThrow(/expense not found/i);
  });

  it('should handle null notes correctly', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test category
    const categoryResult = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();
    const categoryId = categoryResult[0].id;

    // Create test expense with notes
    const expenseResult = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '100.00',
        date: new Date('2024-01-15'),
        notes: 'Some notes'
      })
      .returning()
      .execute();
    const expenseId = expenseResult[0].id;

    // Update notes to null
    const updateInput: UpdateExpenseInput = {
      id: expenseId,
      notes: null
    };

    const result = await updateExpense(updateInput);

    // Verify notes is now null
    expect(result.notes).toBeNull();
  });
});