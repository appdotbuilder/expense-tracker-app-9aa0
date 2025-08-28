import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { creditorsTable, usersTable } from '../db/schema';
import { type CreateCreditorInput } from '../schema';
import { createCreditor } from '../handlers/create_creditor';
import { eq } from 'drizzle-orm';

// Test user data
const testUser = {
  email: 'test@example.com',
  password_hash: 'hashedpassword',
  full_name: 'Test User'
};

// Test creditor inputs
const testCreditorInput: CreateCreditorInput = {
  user_id: 1,
  name: 'John Doe',
  contact_info: 'john@example.com'
};

const testCreditorWithNullContact: CreateCreditorInput = {
  user_id: 1,
  name: 'Jane Smith',
  contact_info: null
};

describe('createCreditor', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should create a creditor with contact info', async () => {
    // Create prerequisite user
    await db.insert(usersTable).values(testUser).execute();

    const result = await createCreditor(testCreditorInput);

    // Basic field validation
    expect(result.name).toEqual('John Doe');
    expect(result.contact_info).toEqual('john@example.com');
    expect(result.user_id).toEqual(1);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should create a creditor with null contact info', async () => {
    // Create prerequisite user
    await db.insert(usersTable).values(testUser).execute();

    const result = await createCreditor(testCreditorWithNullContact);

    // Basic field validation
    expect(result.name).toEqual('Jane Smith');
    expect(result.contact_info).toBeNull();
    expect(result.user_id).toEqual(1);
    expect(result.id).toBeDefined();
    expect(result.created_at).toBeInstanceOf(Date);
  });

  it('should save creditor to database', async () => {
    // Create prerequisite user
    await db.insert(usersTable).values(testUser).execute();

    const result = await createCreditor(testCreditorInput);

    // Query using proper drizzle syntax
    const creditors = await db.select()
      .from(creditorsTable)
      .where(eq(creditorsTable.id, result.id))
      .execute();

    expect(creditors).toHaveLength(1);
    expect(creditors[0].name).toEqual('John Doe');
    expect(creditors[0].contact_info).toEqual('john@example.com');
    expect(creditors[0].user_id).toEqual(1);
    expect(creditors[0].created_at).toBeInstanceOf(Date);
  });

  it('should throw error when user does not exist', async () => {
    // Don't create user - test with non-existent user_id
    const invalidInput: CreateCreditorInput = {
      user_id: 999,
      name: 'Test Creditor',
      contact_info: 'test@example.com'
    };

    await expect(createCreditor(invalidInput))
      .rejects
      .toThrow(/User with id 999 not found/i);
  });

  it('should handle multiple creditors for same user', async () => {
    // Create prerequisite user
    await db.insert(usersTable).values(testUser).execute();

    // Create first creditor
    const result1 = await createCreditor(testCreditorInput);
    
    // Create second creditor
    const secondInput: CreateCreditorInput = {
      user_id: 1,
      name: 'Bob Wilson',
      contact_info: 'bob@example.com'
    };
    const result2 = await createCreditor(secondInput);

    // Both should be created successfully
    expect(result1.id).toBeDefined();
    expect(result2.id).toBeDefined();
    expect(result1.id).not.toEqual(result2.id);

    // Verify both exist in database
    const creditors = await db.select()
      .from(creditorsTable)
      .where(eq(creditorsTable.user_id, 1))
      .execute();

    expect(creditors).toHaveLength(2);
    
    const names = creditors.map(c => c.name).sort();
    expect(names).toEqual(['Bob Wilson', 'John Doe']);
  });

  it('should handle creditors with same name for different users', async () => {
    // Create two users
    const user1Result = await db.insert(usersTable).values(testUser).returning().execute();
    const user2 = {
      email: 'test2@example.com',
      password_hash: 'hashedpassword2',
      full_name: 'Test User 2'
    };
    const user2Result = await db.insert(usersTable).values(user2).returning().execute();

    // Create creditors with same name for different users
    const input1: CreateCreditorInput = {
      user_id: user1Result[0].id,
      name: 'Same Name',
      contact_info: 'user1@example.com'
    };

    const input2: CreateCreditorInput = {
      user_id: user2Result[0].id,
      name: 'Same Name',
      contact_info: 'user2@example.com'
    };

    const result1 = await createCreditor(input1);
    const result2 = await createCreditor(input2);

    // Both should be created successfully
    expect(result1.name).toEqual('Same Name');
    expect(result2.name).toEqual('Same Name');
    expect(result1.user_id).toEqual(user1Result[0].id);
    expect(result2.user_id).toEqual(user2Result[0].id);
    expect(result1.contact_info).toEqual('user1@example.com');
    expect(result2.contact_info).toEqual('user2@example.com');
  });
});