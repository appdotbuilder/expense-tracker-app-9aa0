import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, categoriesTable, expensesTable } from '../db/schema';
import { type GetUserDataInput, type CreateExpenseInput } from '../schema';
import { getExpenses } from '../handlers/get_expenses';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashed_password',
  full_name: 'Test User'
};

const testCategory = {
  user_id: 1,
  name: 'Food',
  type: 'expense' as const
};

const testExpense1: CreateExpenseInput = {
  user_id: 1,
  category_id: 1,
  amount: 25.50,
  date: new Date('2024-01-15'),
  notes: 'Lunch expense'
};

const testExpense2: CreateExpenseInput = {
  user_id: 1,
  category_id: 1,
  amount: 100.00,
  date: new Date('2024-01-20'),
  notes: null
};

const testInput: GetUserDataInput = {
  user_id: 1
};

describe('getExpenses', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return empty array when no expenses exist', async () => {
    // Create user but no expenses
    await db.insert(usersTable).values(testUser).execute();

    const result = await getExpenses(testInput);

    expect(result).toEqual([]);
  });

  it('should return user expenses with correct data types', async () => {
    // Create prerequisite data
    await db.insert(usersTable).values(testUser).execute();
    await db.insert(categoriesTable).values(testCategory).execute();

    // Create test expense
    await db.insert(expensesTable).values({
      ...testExpense1,
      amount: testExpense1.amount.toString() // Convert to string for storage
    }).execute();

    const result = await getExpenses(testInput);

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(1);
    expect(result[0].category_id).toEqual(1);
    expect(result[0].amount).toEqual(25.50);
    expect(typeof result[0].amount).toBe('number'); // Verify numeric conversion
    expect(result[0].date).toBeInstanceOf(Date);
    expect(result[0].notes).toEqual('Lunch expense');
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
  });

  it('should return multiple expenses for the same user', async () => {
    // Create prerequisite data
    await db.insert(usersTable).values(testUser).execute();
    await db.insert(categoriesTable).values(testCategory).execute();

    // Create multiple expenses
    await db.insert(expensesTable).values([
      {
        ...testExpense1,
        amount: testExpense1.amount.toString()
      },
      {
        ...testExpense2,
        amount: testExpense2.amount.toString()
      }
    ]).execute();

    const result = await getExpenses(testInput);

    expect(result).toHaveLength(2);
    
    // Verify both expenses are returned
    const amounts = result.map(e => e.amount).sort((a, b) => a - b);
    expect(amounts).toEqual([25.50, 100.00]);
    
    // Verify all amounts are numbers
    result.forEach(expense => {
      expect(typeof expense.amount).toBe('number');
    });
  });

  it('should filter expenses by user_id correctly', async () => {
    // Create two users
    await db.insert(usersTable).values([
      testUser,
      { ...testUser, email: 'user2@example.com' }
    ]).execute();

    // Create categories for both users
    await db.insert(categoriesTable).values([
      testCategory,
      { ...testCategory, user_id: 2 }
    ]).execute();

    // Create expenses for both users
    await db.insert(expensesTable).values([
      {
        ...testExpense1,
        amount: testExpense1.amount.toString()
      },
      {
        ...testExpense2,
        user_id: 2,
        category_id: 2,
        amount: testExpense2.amount.toString()
      }
    ]).execute();

    // Get expenses for user 1
    const result = await getExpenses({ user_id: 1 });

    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(1);
    expect(result[0].amount).toEqual(25.50);
  });

  it('should handle null notes correctly', async () => {
    // Create prerequisite data
    await db.insert(usersTable).values(testUser).execute();
    await db.insert(categoriesTable).values(testCategory).execute();

    // Create expense with null notes
    await db.insert(expensesTable).values({
      ...testExpense2,
      amount: testExpense2.amount.toString()
    }).execute();

    const result = await getExpenses(testInput);

    expect(result).toHaveLength(1);
    expect(result[0].notes).toBeNull();
  });

  it('should verify data exists in database after creation', async () => {
    // Create prerequisite data
    await db.insert(usersTable).values(testUser).execute();
    await db.insert(categoriesTable).values(testCategory).execute();

    // Create test expense
    await db.insert(expensesTable).values({
      ...testExpense1,
      amount: testExpense1.amount.toString()
    }).execute();

    // Verify expense was inserted
    const dbExpenses = await db.select()
      .from(expensesTable)
      .where(eq(expensesTable.user_id, 1))
      .execute();

    expect(dbExpenses).toHaveLength(1);
    expect(parseFloat(dbExpenses[0].amount)).toEqual(25.50);

    // Verify handler returns same data
    const result = await getExpenses(testInput);
    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(dbExpenses[0].id);
  });

  it('should handle decimal amounts correctly', async () => {
    // Create prerequisite data
    await db.insert(usersTable).values(testUser).execute();
    await db.insert(categoriesTable).values(testCategory).execute();

    const decimalExpense = {
      user_id: 1,
      category_id: 1,
      amount: '123.45', // Store as string
      date: new Date('2024-01-15'),
      notes: 'Decimal test'
    };

    await db.insert(expensesTable).values(decimalExpense).execute();

    const result = await getExpenses(testInput);

    expect(result).toHaveLength(1);
    expect(result[0].amount).toEqual(123.45);
    expect(typeof result[0].amount).toBe('number');
  });
});