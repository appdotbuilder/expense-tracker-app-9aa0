import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, creditorsTable, creditsTable } from '../db/schema';
import { type GetUserDataInput } from '../schema';
import { getCredits } from '../handlers/get_credits';
import { eq } from 'drizzle-orm';

// Test setup data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashed_password',
  full_name: 'Test User'
};

const testCreditor = {
  user_id: 1, // Will be updated with actual user ID
  name: 'Test Creditor',
  contact_info: '123-456-7890'
};

const testCredit = {
  user_id: 1, // Will be updated with actual user ID
  creditor_id: 1, // Will be updated with actual creditor ID
  amount: 1500.50,
  due_date: new Date('2024-12-31'),
  notes: 'Test credit note',
  is_paid: false
};

const testInput: GetUserDataInput = {
  user_id: 1 // Will be updated with actual user ID
};

describe('getCredits', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should get all credits for a user', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        ...testCreditor,
        user_id: userId
      })
      .returning()
      .execute();
    const creditorId = creditorResult[0].id;

    // Create test credit
    await db.insert(creditsTable)
      .values({
        ...testCredit,
        user_id: userId,
        creditor_id: creditorId,
        amount: testCredit.amount.toString() // Convert to string for insertion
      })
      .execute();

    // Test the handler
    const result = await getCredits({ user_id: userId });

    // Verify results
    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(userId);
    expect(result[0].creditor_id).toEqual(creditorId);
    expect(result[0].amount).toEqual(1500.50);
    expect(typeof result[0].amount).toBe('number'); // Verify numeric conversion
    expect(result[0].due_date).toBeInstanceOf(Date);
    expect(result[0].notes).toEqual('Test credit note');
    expect(result[0].is_paid).toBe(false);
    expect(result[0].id).toBeDefined();
    expect(result[0].created_at).toBeInstanceOf(Date);
    expect(result[0].updated_at).toBeInstanceOf(Date);
  });

  it('should return multiple credits for a user', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        ...testCreditor,
        user_id: userId
      })
      .returning()
      .execute();
    const creditorId = creditorResult[0].id;

    // Create multiple test credits
    await db.insert(creditsTable)
      .values([
        {
          user_id: userId,
          creditor_id: creditorId,
          amount: '1000.00',
          due_date: new Date('2024-11-30'),
          notes: 'First credit',
          is_paid: false
        },
        {
          user_id: userId,
          creditor_id: creditorId,
          amount: '2500.75',
          due_date: new Date('2024-12-15'),
          notes: 'Second credit',
          is_paid: true
        }
      ])
      .execute();

    // Test the handler
    const result = await getCredits({ user_id: userId });

    // Verify results
    expect(result).toHaveLength(2);
    expect(result[0].amount).toEqual(1000.00);
    expect(result[1].amount).toEqual(2500.75);
    expect(typeof result[0].amount).toBe('number');
    expect(typeof result[1].amount).toBe('number');
    expect(result[0].is_paid).toBe(false);
    expect(result[1].is_paid).toBe(true);
  });

  it('should return empty array for user with no credits', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Test the handler without creating any credits
    const result = await getCredits({ user_id: userId });

    // Verify empty results
    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should only return credits for the specified user', async () => {
    // Create two test users
    const user1Result = await db.insert(usersTable)
      .values({
        email: 'user1@example.com',
        password_hash: 'hashed_password1',
        full_name: 'User One'
      })
      .returning()
      .execute();
    const user1Id = user1Result[0].id;

    const user2Result = await db.insert(usersTable)
      .values({
        email: 'user2@example.com',
        password_hash: 'hashed_password2',
        full_name: 'User Two'
      })
      .returning()
      .execute();
    const user2Id = user2Result[0].id;

    // Create creditors for both users
    const creditor1Result = await db.insert(creditorsTable)
      .values({
        user_id: user1Id,
        name: 'Creditor One',
        contact_info: '111-111-1111'
      })
      .returning()
      .execute();
    const creditor1Id = creditor1Result[0].id;

    const creditor2Result = await db.insert(creditorsTable)
      .values({
        user_id: user2Id,
        name: 'Creditor Two',
        contact_info: '222-222-2222'
      })
      .returning()
      .execute();
    const creditor2Id = creditor2Result[0].id;

    // Create credits for both users
    await db.insert(creditsTable)
      .values([
        {
          user_id: user1Id,
          creditor_id: creditor1Id,
          amount: '1000.00',
          due_date: new Date('2024-12-01'),
          notes: 'User 1 credit',
          is_paid: false
        },
        {
          user_id: user2Id,
          creditor_id: creditor2Id,
          amount: '2000.00',
          due_date: new Date('2024-12-01'),
          notes: 'User 2 credit',
          is_paid: false
        }
      ])
      .execute();

    // Test the handler for user 1
    const result = await getCredits({ user_id: user1Id });

    // Verify only user 1's credits are returned
    expect(result).toHaveLength(1);
    expect(result[0].user_id).toEqual(user1Id);
    expect(result[0].notes).toEqual('User 1 credit');
    expect(result[0].amount).toEqual(1000.00);
  });

  it('should handle credits with null notes and contact_info', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test creditor with null contact_info
    const creditorResult = await db.insert(creditorsTable)
      .values({
        user_id: userId,
        name: 'Test Creditor',
        contact_info: null
      })
      .returning()
      .execute();
    const creditorId = creditorResult[0].id;

    // Create test credit with null notes
    await db.insert(creditsTable)
      .values({
        user_id: userId,
        creditor_id: creditorId,
        amount: '500.25',
        due_date: new Date('2024-12-31'),
        notes: null,
        is_paid: false
      })
      .execute();

    // Test the handler
    const result = await getCredits({ user_id: userId });

    // Verify nullable fields are handled correctly
    expect(result).toHaveLength(1);
    expect(result[0].notes).toBeNull();
    expect(result[0].amount).toEqual(500.25);
  });

  it('should save credit data correctly in database', async () => {
    // Create test user
    const userResult = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = userResult[0].id;

    // Create test creditor
    const creditorResult = await db.insert(creditorsTable)
      .values({
        ...testCreditor,
        user_id: userId
      })
      .returning()
      .execute();
    const creditorId = creditorResult[0].id;

    // Create test credit
    const insertResult = await db.insert(creditsTable)
      .values({
        ...testCredit,
        user_id: userId,
        creditor_id: creditorId,
        amount: testCredit.amount.toString()
      })
      .returning()
      .execute();

    // Query directly from database to verify storage
    const storedCredits = await db.select()
      .from(creditsTable)
      .where(eq(creditsTable.id, insertResult[0].id))
      .execute();

    expect(storedCredits).toHaveLength(1);
    expect(storedCredits[0].user_id).toEqual(userId);
    expect(parseFloat(storedCredits[0].amount)).toEqual(1500.50); // Verify numeric storage
    expect(storedCredits[0].due_date).toBeInstanceOf(Date);
    expect(storedCredits[0].is_paid).toBe(false);
    expect(storedCredits[0].created_at).toBeInstanceOf(Date);
    expect(storedCredits[0].updated_at).toBeInstanceOf(Date);
  });
});