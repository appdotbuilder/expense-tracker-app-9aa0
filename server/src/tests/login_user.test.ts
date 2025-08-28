import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable } from '../db/schema';
import { type LoginUserInput } from '../schema';
import { loginUser } from '../handlers/login_user';
import { createHash } from 'crypto';

// Test user data
const testUserData = {
  email: 'test@example.com',
  full_name: 'Test User',
  password: 'testpassword123'
};

const validLoginInput: LoginUserInput = {
  email: testUserData.email,
  password: testUserData.password
};

describe('loginUser', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  // Helper function to create a test user
  const createTestUser = async () => {
    const passwordHash = createHash('sha256').update(testUserData.password).digest('hex');
    const result = await db.insert(usersTable)
      .values({
        email: testUserData.email,
        password_hash: passwordHash,
        full_name: testUserData.full_name
      })
      .returning()
      .execute();
    
    return result[0];
  };

  it('should authenticate user with valid credentials', async () => {
    const createdUser = await createTestUser();
    
    const result = await loginUser(validLoginInput);

    // Verify returned user data
    expect(result.id).toBe(createdUser.id);
    expect(result.email).toBe(testUserData.email);
    expect(result.full_name).toBe(testUserData.full_name);
    expect(result.password_hash).toBe(createdUser.password_hash);
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);
  });

  it('should throw error for non-existent email', async () => {
    const invalidInput: LoginUserInput = {
      email: 'nonexistent@example.com',
      password: 'password123'
    };

    await expect(loginUser(invalidInput)).rejects.toThrow(/invalid email or password/i);
  });

  it('should throw error for incorrect password', async () => {
    await createTestUser();

    const invalidInput: LoginUserInput = {
      email: testUserData.email,
      password: 'wrongpassword'
    };

    await expect(loginUser(invalidInput)).rejects.toThrow(/invalid email or password/i);
  });

  it('should handle empty password', async () => {
    await createTestUser();

    const invalidInput: LoginUserInput = {
      email: testUserData.email,
      password: ''
    };

    await expect(loginUser(invalidInput)).rejects.toThrow(/invalid email or password/i);
  });

  it('should verify password hash correctly', async () => {
    const createdUser = await createTestUser();
    
    const result = await loginUser(validLoginInput);
    
    // Verify that the returned password hash matches what we expect
    const expectedHash = createHash('sha256').update(testUserData.password).digest('hex');
    expect(result.password_hash).toBe(expectedHash);
  });

  it('should handle case-sensitive email matching', async () => {
    await createTestUser();

    const uppercaseEmailInput: LoginUserInput = {
      email: testUserData.email.toUpperCase(),
      password: testUserData.password
    };

    // Email should be case-sensitive in this implementation
    await expect(loginUser(uppercaseEmailInput)).rejects.toThrow(/invalid email or password/i);
  });

  it('should return user with all required fields', async () => {
    const createdUser = await createTestUser();
    
    const result = await loginUser(validLoginInput);

    // Check all schema fields are present
    expect(typeof result.id).toBe('number');
    expect(typeof result.email).toBe('string');
    expect(typeof result.password_hash).toBe('string');
    expect(typeof result.full_name).toBe('string');
    expect(result.created_at).toBeInstanceOf(Date);
    expect(result.updated_at).toBeInstanceOf(Date);

    // Verify actual values match expected
    expect(result.id).toBeGreaterThan(0);
    expect(result.email).toBe(testUserData.email);
    expect(result.full_name).toBe(testUserData.full_name);
    expect(result.password_hash).toBeTruthy();
  });

  it('should handle multiple users with different emails', async () => {
    // Create first user
    await createTestUser();

    // Create second user with different email
    const secondUserData = {
      email: 'second@example.com',
      password: 'secondpassword',
      full_name: 'Second User'
    };

    const secondPasswordHash = createHash('sha256').update(secondUserData.password).digest('hex');
    await db.insert(usersTable)
      .values({
        email: secondUserData.email,
        password_hash: secondPasswordHash,
        full_name: secondUserData.full_name
      })
      .execute();

    // Login with first user should work
    const result1 = await loginUser(validLoginInput);
    expect(result1.email).toBe(testUserData.email);

    // Login with second user should work
    const secondLoginInput: LoginUserInput = {
      email: secondUserData.email,
      password: secondUserData.password
    };
    const result2 = await loginUser(secondLoginInput);
    expect(result2.email).toBe(secondUserData.email);

    // Verify they are different users
    expect(result1.id).not.toBe(result2.id);
  });
});