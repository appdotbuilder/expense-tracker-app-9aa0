import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, creditorsTable } from '../db/schema';
import { type GetUserDataInput } from '../schema';
import { getCreditors } from '../handlers/get_creditors';
import { eq } from 'drizzle-orm';

// Test data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashed_password',
  full_name: 'Test User'
};

const testCreditor1 = {
  name: 'Bank of America',
  contact_info: '+1-555-0123'
};

const testCreditor2 = {
  name: 'Credit Union',
  contact_info: null
};

const testCreditor3 = {
  name: 'Local Lender',
  contact_info: 'contact@locallender.com'
};

describe('getCreditors', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return all creditors for a specific user', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = users[0].id;

    // Create test creditors for this user
    await db.insert(creditorsTable)
      .values([
        { ...testCreditor1, user_id: userId },
        { ...testCreditor2, user_id: userId },
        { ...testCreditor3, user_id: userId }
      ])
      .execute();

    const input: GetUserDataInput = { user_id: userId };
    const result = await getCreditors(input);

    // Should return all 3 creditors
    expect(result).toHaveLength(3);
    
    // Verify the data structure and content
    const creditorNames = result.map(c => c.name).sort();
    expect(creditorNames).toEqual(['Bank of America', 'Credit Union', 'Local Lender']);
    
    // Check all fields are present
    result.forEach(creditor => {
      expect(creditor.id).toBeDefined();
      expect(creditor.user_id).toEqual(userId);
      expect(creditor.name).toBeDefined();
      expect(creditor.created_at).toBeInstanceOf(Date);
      // contact_info can be null or string
      expect(typeof creditor.contact_info === 'string' || creditor.contact_info === null).toBe(true);
    });
  });

  it('should return empty array for user with no creditors', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = users[0].id;

    const input: GetUserDataInput = { user_id: userId };
    const result = await getCreditors(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should only return creditors for the specified user', async () => {
    // Create two test users
    const users = await db.insert(usersTable)
      .values([
        testUser,
        { ...testUser, email: 'user2@example.com', full_name: 'User Two' }
      ])
      .returning()
      .execute();
    const user1Id = users[0].id;
    const user2Id = users[1].id;

    // Create creditors for both users
    await db.insert(creditorsTable)
      .values([
        { ...testCreditor1, user_id: user1Id },
        { ...testCreditor2, user_id: user1Id },
        { ...testCreditor3, user_id: user2Id }
      ])
      .execute();

    // Get creditors for user 1
    const input1: GetUserDataInput = { user_id: user1Id };
    const result1 = await getCreditors(input1);

    // Should only return user 1's creditors
    expect(result1).toHaveLength(2);
    result1.forEach(creditor => {
      expect(creditor.user_id).toEqual(user1Id);
    });

    // Get creditors for user 2
    const input2: GetUserDataInput = { user_id: user2Id };
    const result2 = await getCreditors(input2);

    // Should only return user 2's creditors
    expect(result2).toHaveLength(1);
    expect(result2[0].user_id).toEqual(user2Id);
    expect(result2[0].name).toEqual('Local Lender');
  });

  it('should handle creditors with null contact_info correctly', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = users[0].id;

    // Create creditor with null contact_info
    await db.insert(creditorsTable)
      .values({ ...testCreditor2, user_id: userId })
      .execute();

    const input: GetUserDataInput = { user_id: userId };
    const result = await getCreditors(input);

    expect(result).toHaveLength(1);
    expect(result[0].contact_info).toBeNull();
    expect(result[0].name).toEqual('Credit Union');
  });

  it('should verify data is saved correctly in database', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values(testUser)
      .returning()
      .execute();
    const userId = users[0].id;

    // Create test creditor
    const creditors = await db.insert(creditorsTable)
      .values({ ...testCreditor1, user_id: userId })
      .returning()
      .execute();

    // Verify via handler
    const input: GetUserDataInput = { user_id: userId };
    const result = await getCreditors(input);

    expect(result).toHaveLength(1);
    expect(result[0].id).toEqual(creditors[0].id);

    // Verify via direct database query
    const dbCreditors = await db.select()
      .from(creditorsTable)
      .where(eq(creditorsTable.id, creditors[0].id))
      .execute();

    expect(dbCreditors).toHaveLength(1);
    expect(dbCreditors[0].name).toEqual('Bank of America');
    expect(dbCreditors[0].contact_info).toEqual('+1-555-0123');
    expect(dbCreditors[0].user_id).toEqual(userId);
    expect(dbCreditors[0].created_at).toBeInstanceOf(Date);
  });
});