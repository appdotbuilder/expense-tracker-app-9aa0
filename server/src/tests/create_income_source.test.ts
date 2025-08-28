import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, incomeSourcesTable } from '../db/schema';
import { type CreateIncomeSourceInput } from '../schema';
import { createIncomeSource } from '../handlers/create_income_source';
import { eq } from 'drizzle-orm';

// Test user data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashed_password',
  full_name: 'Test User'
};

// Test input
const testInput: CreateIncomeSourceInput = {
  user_id: 1,
  name: 'Test Income Source'
};

describe('createIncomeSource', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create an income source', async () => {
    // Create prerequisite user
    await db.insert(usersTable)
      .values(testUser)
      .execute();

    const result = await createIncomeSource(testInput);

    // Basic field validation
    expect(result.id).toBeDefined();
    expect(result.user_id).toEqual(1);
    expect(result.name).toEqual('Test Income Source');
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save income source to database', async () => {
    // Create prerequisite user
    await db.insert(usersTable)
      .values(testUser)
      .execute();

    const result = await createIncomeSource(testInput);

    // Verify database record
    const incomeSources = await db.select()
      .from(incomeSourcesTable)
      .where(eq(incomeSourcesTable.id, result.id))
      .execute();

    expect(incomeSources).toHaveLength(1);
    expect(incomeSources[0].user_id).toEqual(1);
    expect(incomeSources[0].name).toEqual('Test Income Source');
    expect(incomeSources[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    // Don't create user first - should cause foreign key constraint error
    
    expect(createIncomeSource(testInput))
      .rejects
      .toThrow(/user.*not found/i);
  });

  it('should create multiple income sources for same user', async () => {
    // Create prerequisite user
    await db.insert(usersTable)
      .values(testUser)
      .execute();

    const input1: CreateIncomeSourceInput = {
      user_id: 1,
      name: 'Salary'
    };

    const input2: CreateIncomeSourceInput = {
      user_id: 1,
      name: 'Freelance'
    };

    const result1 = await createIncomeSource(input1);
    const result2 = await createIncomeSource(input2);

    expect(result1.id).not.toEqual(result2.id);
    expect(result1.user_id).toEqual(1);
    expect(result2.user_id).toEqual(1);
    expect(result1.name).toEqual('Salary');
    expect(result2.name).toEqual('Freelance');

    // Verify both records exist in database
    const allIncomeSources = await db.select()
      .from(incomeSourcesTable)
      .where(eq(incomeSourcesTable.user_id, 1))
      .execute();

    expect(allIncomeSources).toHaveLength(2);
  });

  it('should handle special characters in name', async () => {
    // Create prerequisite user
    await db.insert(usersTable)
      .values(testUser)
      .execute();

    const specialInput: CreateIncomeSourceInput = {
      user_id: 1,
      name: "Side Hustle & Co.'s Income"
    };

    const result = await createIncomeSource(specialInput);

    expect(result.name).toEqual("Side Hustle & Co.'s Income");

    // Verify in database
    const incomeSource = await db.select()
      .from(incomeSourcesTable)
      .where(eq(incomeSourcesTable.id, result.id))
      .execute();

    expect(incomeSource[0].name).toEqual("Side Hustle & Co.'s Income");
  });
});