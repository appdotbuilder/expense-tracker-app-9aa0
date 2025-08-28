import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, categoriesTable, expensesTable, monthlyBudgetsTable } from '../db/schema';
import { type DeleteRecordInput } from '../schema';
import { deleteExpense } from '../handlers/delete_expense';
import { eq, and } from 'drizzle-orm';

describe('deleteExpense', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should delete an expense and update monthly budget', async () => {
    // Create test user
    const user = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = user[0].id;

    // Create test category
    const category = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();

    const categoryId = category[0].id;

    // Create monthly budget
    const budget = await db.insert(monthlyBudgetsTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        budget_amount: '1000.00',
        year: 2024,
        month: 1,
        remaining_amount: '500.00' // Already spent 500
      })
      .returning()
      .execute();

    // Create test expense
    const expense = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '150.00',
        date: new Date('2024-01-15'),
        notes: 'Test expense'
      })
      .returning()
      .execute();

    const expenseId = expense[0].id;

    // Delete the expense
    const input: DeleteRecordInput = { id: expenseId };
    await deleteExpense(input);

    // Verify expense is deleted
    const deletedExpense = await db.select()
      .from(expensesTable)
      .where(eq(expensesTable.id, expenseId))
      .execute();

    expect(deletedExpense).toHaveLength(0);

    // Verify budget remaining amount is updated correctly
    const updatedBudget = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.id, budget[0].id))
      .execute();

    expect(updatedBudget).toHaveLength(1);
    expect(parseFloat(updatedBudget[0].remaining_amount)).toEqual(650.00); // 500 + 150
    expect(updatedBudget[0].updated_at).toBeInstanceOf(Date);
  });

  it('should delete expense without budget adjustment when no matching budget exists', async () => {
    // Create test user
    const user = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = user[0].id;

    // Create test category
    const category = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();

    const categoryId = category[0].id;

    // Create test expense (no budget created)
    const expense = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '75.50',
        date: new Date('2024-01-15'),
        notes: 'Test expense without budget'
      })
      .returning()
      .execute();

    const expenseId = expense[0].id;

    // Delete the expense
    const input: DeleteRecordInput = { id: expenseId };
    await deleteExpense(input);

    // Verify expense is deleted
    const deletedExpense = await db.select()
      .from(expensesTable)
      .where(eq(expensesTable.id, expenseId))
      .execute();

    expect(deletedExpense).toHaveLength(0);

    // Verify no budget was affected
    const budgets = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.user_id, userId))
      .execute();

    expect(budgets).toHaveLength(0);
  });

  it('should delete expense with different month/year budget correctly', async () => {
    // Create test user
    const user = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = user[0].id;

    // Create test category
    const category = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();

    const categoryId = category[0].id;

    // Create budget for January 2024
    const budget1 = await db.insert(monthlyBudgetsTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        budget_amount: '1000.00',
        year: 2024,
        month: 1,
        remaining_amount: '800.00'
      })
      .returning()
      .execute();

    // Create budget for February 2024
    const budget2 = await db.insert(monthlyBudgetsTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        budget_amount: '1200.00',
        year: 2024,
        month: 2,
        remaining_amount: '900.00'
      })
      .returning()
      .execute();

    // Create expense for February 2024
    const expense = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '100.00',
        date: new Date('2024-02-10'),
        notes: 'February expense'
      })
      .returning()
      .execute();

    const expenseId = expense[0].id;

    // Delete the expense
    const input: DeleteRecordInput = { id: expenseId };
    await deleteExpense(input);

    // Verify expense is deleted
    const deletedExpense = await db.select()
      .from(expensesTable)
      .where(eq(expensesTable.id, expenseId))
      .execute();

    expect(deletedExpense).toHaveLength(0);

    // Verify only February budget is updated
    const updatedBudget1 = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.id, budget1[0].id))
      .execute();

    const updatedBudget2 = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.id, budget2[0].id))
      .execute();

    // January budget should remain unchanged
    expect(parseFloat(updatedBudget1[0].remaining_amount)).toEqual(800.00);

    // February budget should be updated (900 + 100)
    expect(parseFloat(updatedBudget2[0].remaining_amount)).toEqual(1000.00);
  });

  it('should throw error when expense does not exist', async () => {
    const input: DeleteRecordInput = { id: 999 };

    await expect(deleteExpense(input)).rejects.toThrow(/expense not found/i);
  });

  it('should handle numeric amount conversion correctly', async () => {
    // Create test user
    const user = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashedpassword',
        full_name: 'Test User'
      })
      .returning()
      .execute();

    const userId = user[0].id;

    // Create test category
    const category = await db.insert(categoriesTable)
      .values({
        user_id: userId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();

    const categoryId = category[0].id;

    // Create monthly budget
    const budget = await db.insert(monthlyBudgetsTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        budget_amount: '1000.50',
        year: 2024,
        month: 3,
        remaining_amount: '250.75'
      })
      .returning()
      .execute();

    // Create test expense with decimal amount
    const expense = await db.insert(expensesTable)
      .values({
        user_id: userId,
        category_id: categoryId,
        amount: '49.25',
        date: new Date('2024-03-15'),
        notes: 'Decimal amount expense'
      })
      .returning()
      .execute();

    const expenseId = expense[0].id;

    // Delete the expense
    const input: DeleteRecordInput = { id: expenseId };
    await deleteExpense(input);

    // Verify budget remaining amount calculation with decimals
    const updatedBudget = await db.select()
      .from(monthlyBudgetsTable)
      .where(eq(monthlyBudgetsTable.id, budget[0].id))
      .execute();

    expect(parseFloat(updatedBudget[0].remaining_amount)).toEqual(300.00); // 250.75 + 49.25
  });
});