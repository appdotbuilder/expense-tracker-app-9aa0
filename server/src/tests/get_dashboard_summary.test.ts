import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { 
  usersTable,
  categoriesTable,
  incomeSourcesTable,
  creditorsTable,
  chitGroupsTable,
  incomeTable,
  expensesTable,
  chitsTable,
  creditsTable,
  monthlyBudgetsTable
} from '../db/schema';
import { type GetUserDataInput } from '../schema';
import { getDashboardSummary } from '../handlers/get_dashboard_summary';

describe('getDashboardSummary', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  let testUserId: number;
  let testCategoryId: number;
  let testIncomeSourceId: number;
  let testCreditorId: number;
  let testChitGroupId: number;

  // Helper to create test user and prerequisite data
  const createTestData = async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values({
        email: 'test@example.com',
        password_hash: 'hashed_password',
        full_name: 'Test User'
      })
      .returning()
      .execute();
    
    testUserId = userResult[0].id;

    // Create test category (expense type)
    const categoryResult = await db.insert(categoriesTable)
      .values({
        user_id: testUserId,
        name: 'Food',
        type: 'expense'
      })
      .returning()
      .execute();
    
    testCategoryId = categoryResult[0].id;

    // Create test income source
    const incomeSourceResult = await db.insert(incomeSourcesTable)
      .values({
        user_id: testUserId,
        name: 'Salary'
      })
      .returning()
      .execute();
    
    testIncomeSourceId = incomeSourceResult[0].id;

    // Create test creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: testUserId,
        name: 'Bank',
        contact_info: '123-456-7890'
      })
      .returning()
      .execute();
    
    testCreditorId = creditorResult[0].id;

    // Create test chit group
    const chitGroupResult = await db.insert(chitGroupsTable)
      .values({
        user_id: testUserId,
        name: 'Monthly Chit'
      })
      .returning()
      .execute();
    
    testChitGroupId = chitGroupResult[0].id;
  };

  const testInput: GetUserDataInput = {
    user_id: 0 // Will be set after creating test data
  };

  it('should return empty dashboard summary for user with no data', async () => {
    await createTestData();
    testInput.user_id = testUserId;

    const result = await getDashboardSummary(testInput);

    expect(result.total_income).toEqual(0);
    expect(result.total_expenses).toEqual(0);
    expect(result.balance).toEqual(0);
    expect(result.total_chits).toEqual(0);
    expect(result.total_pending_credits).toEqual(0);
    expect(result.category_budgets).toHaveLength(0);
  });

  it('should calculate total income correctly', async () => {
    await createTestData();
    testInput.user_id = testUserId;

    // Add income records
    await db.insert(incomeTable)
      .values([
        {
          user_id: testUserId,
          source_id: testIncomeSourceId,
          amount: '1000.00',
          date: new Date('2024-01-15'),
          notes: 'First income'
        },
        {
          user_id: testUserId,
          source_id: testIncomeSourceId,
          amount: '1500.50',
          date: new Date('2024-02-15'),
          notes: 'Second income'
        }
      ])
      .execute();

    const result = await getDashboardSummary(testInput);

    expect(result.total_income).toEqual(2500.50);
    expect(result.balance).toEqual(2500.50); // No expenses
  });

  it('should calculate total expenses correctly', async () => {
    await createTestData();
    testInput.user_id = testUserId;

    // Add expense records
    await db.insert(expensesTable)
      .values([
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '100.25',
          date: new Date('2024-01-10'),
          notes: 'Groceries'
        },
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '75.50',
          date: new Date('2024-01-20'),
          notes: 'Restaurant'
        }
      ])
      .execute();

    const result = await getDashboardSummary(testInput);

    expect(result.total_expenses).toEqual(175.75);
    expect(result.balance).toEqual(-175.75); // No income
  });

  it('should calculate balance correctly with both income and expenses', async () => {
    await createTestData();
    testInput.user_id = testUserId;

    // Add income
    await db.insert(incomeTable)
      .values({
        user_id: testUserId,
        source_id: testIncomeSourceId,
        amount: '2000.00',
        date: new Date('2024-01-01'),
        notes: 'Salary'
      })
      .execute();

    // Add expenses
    await db.insert(expensesTable)
      .values({
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '750.25',
        date: new Date('2024-01-15'),
        notes: 'Monthly expenses'
      })
      .execute();

    const result = await getDashboardSummary(testInput);

    expect(result.total_income).toEqual(2000.00);
    expect(result.total_expenses).toEqual(750.25);
    expect(result.balance).toEqual(1249.75);
  });

  it('should calculate total chits correctly', async () => {
    await createTestData();
    testInput.user_id = testUserId;

    // Add chit records
    await db.insert(chitsTable)
      .values([
        {
          user_id: testUserId,
          chit_group_id: testChitGroupId,
          chit_name: 'Chit 1',
          amount: '5000.00',
          start_date: new Date('2024-01-01'),
          notes: 'First chit'
        },
        {
          user_id: testUserId,
          chit_group_id: testChitGroupId,
          chit_name: 'Chit 2',
          amount: '3000.00',
          start_date: new Date('2024-02-01'),
          notes: 'Second chit'
        }
      ])
      .execute();

    const result = await getDashboardSummary(testInput);

    expect(result.total_chits).toEqual(8000.00);
  });

  it('should calculate pending credits correctly', async () => {
    await createTestData();
    testInput.user_id = testUserId;

    // Add credit records with mixed paid status
    await db.insert(creditsTable)
      .values([
        {
          user_id: testUserId,
          creditor_id: testCreditorId,
          amount: '1000.00',
          due_date: new Date('2024-03-01'),
          is_paid: false,
          notes: 'Unpaid credit'
        },
        {
          user_id: testUserId,
          creditor_id: testCreditorId,
          amount: '500.00',
          due_date: new Date('2024-02-01'),
          is_paid: true,
          notes: 'Paid credit'
        },
        {
          user_id: testUserId,
          creditor_id: testCreditorId,
          amount: '750.50',
          due_date: new Date('2024-04-01'),
          is_paid: false,
          notes: 'Another unpaid credit'
        }
      ])
      .execute();

    const result = await getDashboardSummary(testInput);

    expect(result.total_pending_credits).toEqual(1750.50); // Only unpaid credits
  });

  it('should include current month category budgets with spent amounts', async () => {
    await createTestData();
    testInput.user_id = testUserId;

    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;

    // Create monthly budget for current month
    await db.insert(monthlyBudgetsTable)
      .values({
        user_id: testUserId,
        category_id: testCategoryId,
        budget_amount: '500.00',
        year: currentYear,
        month: currentMonth,
        remaining_amount: '300.00'
      })
      .execute();

    // Add expenses for current month
    await db.insert(expensesTable)
      .values([
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '100.00',
          date: new Date(currentYear, currentMonth - 1, 5), // Current month
          notes: 'Current month expense 1'
        },
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '100.00',
          date: new Date(currentYear, currentMonth - 1, 15), // Current month
          notes: 'Current month expense 2'
        },
        {
          user_id: testUserId,
          category_id: testCategoryId,
          amount: '50.00',
          date: new Date(currentYear, currentMonth - 2, 15), // Previous month - should not be included
          notes: 'Previous month expense'
        }
      ])
      .execute();

    const result = await getDashboardSummary(testInput);

    expect(result.category_budgets).toHaveLength(1);
    expect(result.category_budgets[0].category_id).toEqual(testCategoryId);
    expect(result.category_budgets[0].category_name).toEqual('Food');
    expect(result.category_budgets[0].budget_amount).toEqual(500.00);
    expect(result.category_budgets[0].spent_amount).toEqual(200.00); // Only current month expenses
    expect(result.category_budgets[0].remaining_amount).toEqual(300.00);
  });

  it('should return comprehensive dashboard summary with all data', async () => {
    await createTestData();
    testInput.user_id = testUserId;

    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1;

    // Add income
    await db.insert(incomeTable)
      .values({
        user_id: testUserId,
        source_id: testIncomeSourceId,
        amount: '3000.00',
        date: new Date('2024-01-01'),
        notes: 'Monthly salary'
      })
      .execute();

    // Add expenses
    await db.insert(expensesTable)
      .values({
        user_id: testUserId,
        category_id: testCategoryId,
        amount: '200.00',
        date: new Date(currentYear, currentMonth - 1, 10),
        notes: 'Food expenses'
      })
      .execute();

    // Add chits
    await db.insert(chitsTable)
      .values({
        user_id: testUserId,
        chit_group_id: testChitGroupId,
        chit_name: 'Investment Chit',
        amount: '10000.00',
        start_date: new Date('2024-01-01'),
        notes: 'Investment chit'
      })
      .execute();

    // Add pending credits
    await db.insert(creditsTable)
      .values({
        user_id: testUserId,
        creditor_id: testCreditorId,
        amount: '1500.00',
        due_date: new Date('2024-04-01'),
        is_paid: false,
        notes: 'Pending loan payment'
      })
      .execute();

    // Add monthly budget
    await db.insert(monthlyBudgetsTable)
      .values({
        user_id: testUserId,
        category_id: testCategoryId,
        budget_amount: '500.00',
        year: currentYear,
        month: currentMonth,
        remaining_amount: '300.00'
      })
      .execute();

    const result = await getDashboardSummary(testInput);

    // Verify all calculated values
    expect(result.total_income).toEqual(3000.00);
    expect(result.total_expenses).toEqual(200.00);
    expect(result.balance).toEqual(2800.00);
    expect(result.total_chits).toEqual(10000.00);
    expect(result.total_pending_credits).toEqual(1500.00);
    expect(result.category_budgets).toHaveLength(1);
    expect(result.category_budgets[0].category_name).toEqual('Food');
    expect(result.category_budgets[0].budget_amount).toEqual(500.00);
    expect(result.category_budgets[0].spent_amount).toEqual(200.00);
    expect(result.category_budgets[0].remaining_amount).toEqual(300.00);
  });

  it('should only return data for the specified user', async () => {
    await createTestData();

    // Create another user with data
    const anotherUserResult = await db.insert(usersTable)
      .values({
        email: 'another@example.com',
        password_hash: 'another_hash',
        full_name: 'Another User'
      })
      .returning()
      .execute();
    
    const anotherUserId = anotherUserResult[0].id;

    // Add data for another user
    await db.insert(incomeTable)
      .values({
        user_id: anotherUserId,
        source_id: testIncomeSourceId,
        amount: '5000.00',
        date: new Date('2024-01-01'),
        notes: 'Another user income'
      })
      .execute();

    // Add data for test user
    await db.insert(incomeTable)
      .values({
        user_id: testUserId,
        source_id: testIncomeSourceId,
        amount: '1000.00',
        date: new Date('2024-01-01'),
        notes: 'Test user income'
      })
      .execute();

    testInput.user_id = testUserId;
    const result = await getDashboardSummary(testInput);

    // Should only include test user's data, not another user's data
    expect(result.total_income).toEqual(1000.00);
  });
});