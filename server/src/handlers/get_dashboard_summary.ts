import { db } from '../db';
import { 
  incomeTable, 
  expensesTable, 
  chitsTable, 
  creditsTable, 
  monthlyBudgetsTable,
  categoriesTable
} from '../db/schema';
import { type DashboardSummary, type GetUserDataInput } from '../schema';
import { eq, and, sum, sql } from 'drizzle-orm';

export async function getDashboardSummary(input: GetUserDataInput): Promise<DashboardSummary> {
  try {
    const { user_id } = input;
    const currentDate = new Date();
    const currentYear = currentDate.getFullYear();
    const currentMonth = currentDate.getMonth() + 1; // JavaScript months are 0-indexed

    // 1. Calculate total income
    const incomeResult = await db
      .select({ total: sum(incomeTable.amount) })
      .from(incomeTable)
      .where(eq(incomeTable.user_id, user_id))
      .execute();
    
    const totalIncome = incomeResult[0]?.total ? parseFloat(incomeResult[0].total) : 0;

    // 2. Calculate total expenses
    const expenseResult = await db
      .select({ total: sum(expensesTable.amount) })
      .from(expensesTable)
      .where(eq(expensesTable.user_id, user_id))
      .execute();
    
    const totalExpenses = expenseResult[0]?.total ? parseFloat(expenseResult[0].total) : 0;

    // 3. Calculate balance (income - expenses)
    const balance = totalIncome - totalExpenses;

    // 4. Calculate total chits
    const chitResult = await db
      .select({ total: sum(chitsTable.amount) })
      .from(chitsTable)
      .where(eq(chitsTable.user_id, user_id))
      .execute();
    
    const totalChits = chitResult[0]?.total ? parseFloat(chitResult[0].total) : 0;

    // 5. Calculate total pending credits (where is_paid = false)
    const pendingCreditsResult = await db
      .select({ total: sum(creditsTable.amount) })
      .from(creditsTable)
      .where(and(
        eq(creditsTable.user_id, user_id),
        eq(creditsTable.is_paid, false)
      ))
      .execute();
    
    const totalPendingCredits = pendingCreditsResult[0]?.total ? parseFloat(pendingCreditsResult[0].total) : 0;

    // 6. Get current month's category budgets with spent and remaining amounts
    const categoryBudgetsResult = await db
      .select({
        category_id: monthlyBudgetsTable.category_id,
        category_name: categoriesTable.name,
        budget_amount: monthlyBudgetsTable.budget_amount,
        remaining_amount: monthlyBudgetsTable.remaining_amount
      })
      .from(monthlyBudgetsTable)
      .innerJoin(categoriesTable, eq(monthlyBudgetsTable.category_id, categoriesTable.id))
      .where(and(
        eq(monthlyBudgetsTable.user_id, user_id),
        eq(monthlyBudgetsTable.year, currentYear),
        eq(monthlyBudgetsTable.month, currentMonth)
      ))
      .execute();

    // Calculate spent amounts for each category budget
    const categoryBudgets = await Promise.all(
      categoryBudgetsResult.map(async (budget) => {
        const spentResult = await db
          .select({ spent: sum(expensesTable.amount) })
          .from(expensesTable)
          .where(and(
            eq(expensesTable.user_id, user_id),
            eq(expensesTable.category_id, budget.category_id),
            sql`EXTRACT(YEAR FROM ${expensesTable.date}) = ${currentYear}`,
            sql`EXTRACT(MONTH FROM ${expensesTable.date}) = ${currentMonth}`
          ))
          .execute();

        const spentAmount = spentResult[0]?.spent ? parseFloat(spentResult[0].spent) : 0;

        return {
          category_id: budget.category_id,
          category_name: budget.category_name,
          budget_amount: parseFloat(budget.budget_amount),
          spent_amount: spentAmount,
          remaining_amount: parseFloat(budget.remaining_amount)
        };
      })
    );

    // 7. Return comprehensive dashboard summary
    return {
      total_income: totalIncome,
      total_expenses: totalExpenses,
      balance: balance,
      total_chits: totalChits,
      total_pending_credits: totalPendingCredits,
      category_budgets: categoryBudgets
    };
  } catch (error) {
    console.error('Dashboard summary retrieval failed:', error);
    throw error;
  }
}