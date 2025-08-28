import { afterEach, beforeEach, describe, expect, it } from 'bun:test';
import { resetDB, createDB } from '../helpers';
import { db } from '../db';
import { usersTable, chitGroupsTable } from '../db/schema';
import { type GetUserDataInput } from '../schema';
import { getChitGroups } from '../handlers/get_chit_groups';

describe('getChitGroups', () => {
  beforeEach(createDB);
  afterEach(resetDB);

  it('should return chit groups for a specific user', async () => {
    // Create test users
    const users = await db.insert(usersTable)
      .values([
        {
          email: 'user1@example.com',
          password_hash: 'hash1',
          full_name: 'User One'
        },
        {
          email: 'user2@example.com',
          password_hash: 'hash2',
          full_name: 'User Two'
        }
      ])
      .returning()
      .execute();

    const user1 = users[0];
    const user2 = users[1];

    // Create chit groups for both users
    await db.insert(chitGroupsTable)
      .values([
        {
          user_id: user1.id,
          name: 'Office Chit Group'
        },
        {
          user_id: user1.id,
          name: 'Family Chit Group'
        },
        {
          user_id: user2.id,
          name: 'Friends Chit Group'
        }
      ])
      .execute();

    const input: GetUserDataInput = {
      user_id: user1.id
    };

    const result = await getChitGroups(input);

    // Should return only user1's chit groups
    expect(result).toHaveLength(2);
    expect(result.every(group => group.user_id === user1.id)).toBe(true);

    // Verify specific chit groups
    const groupNames = result.map(group => group.name).sort();
    expect(groupNames).toEqual(['Family Chit Group', 'Office Chit Group']);

    // Verify all required fields are present
    result.forEach(group => {
      expect(group.id).toBeDefined();
      expect(typeof group.id).toBe('number');
      expect(group.user_id).toBe(user1.id);
      expect(typeof group.name).toBe('string');
      expect(group.created_at).toBeInstanceOf(Date);
    });
  });

  it('should return empty array when user has no chit groups', async () => {
    // Create a user
    const users = await db.insert(usersTable)
      .values({
        email: 'lonely@example.com',
        password_hash: 'hash',
        full_name: 'Lonely User'
      })
      .returning()
      .execute();

    const input: GetUserDataInput = {
      user_id: users[0].id
    };

    const result = await getChitGroups(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should return empty array for non-existent user', async () => {
    const input: GetUserDataInput = {
      user_id: 99999 // Non-existent user ID
    };

    const result = await getChitGroups(input);

    expect(result).toHaveLength(0);
    expect(Array.isArray(result)).toBe(true);
  });

  it('should handle multiple chit groups with same name for same user', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values({
        email: 'duplicate@example.com',
        password_hash: 'hash',
        full_name: 'Duplicate User'
      })
      .returning()
      .execute();

    const user = users[0];

    // Create chit groups with duplicate names
    await db.insert(chitGroupsTable)
      .values([
        {
          user_id: user.id,
          name: 'Monthly Chit'
        },
        {
          user_id: user.id,
          name: 'Monthly Chit'
        }
      ])
      .execute();

    const input: GetUserDataInput = {
      user_id: user.id
    };

    const result = await getChitGroups(input);

    expect(result).toHaveLength(2);
    expect(result.every(group => group.name === 'Monthly Chit')).toBe(true);
    expect(result.every(group => group.user_id === user.id)).toBe(true);

    // Verify they have different IDs
    const ids = result.map(group => group.id);
    expect(ids[0]).not.toBe(ids[1]);
  });

  it('should return chit groups ordered by creation', async () => {
    // Create test user
    const users = await db.insert(usersTable)
      .values({
        email: 'ordered@example.com',
        password_hash: 'hash',
        full_name: 'Ordered User'
      })
      .returning()
      .execute();

    const user = users[0];

    // Create chit groups in specific order
    const createdGroups = await db.insert(chitGroupsTable)
      .values([
        {
          user_id: user.id,
          name: 'First Group'
        },
        {
          user_id: user.id,
          name: 'Second Group'
        },
        {
          user_id: user.id,
          name: 'Third Group'
        }
      ])
      .returning()
      .execute();

    const input: GetUserDataInput = {
      user_id: user.id
    };

    const result = await getChitGroups(input);

    expect(result).toHaveLength(3);

    // Verify creation dates are in chronological order (or at least valid dates)
    result.forEach((group, index) => {
      expect(group.created_at).toBeInstanceOf(Date);
      if (index > 0) {
        expect(group.created_at >= result[index - 1].created_at).toBe(true);
      }
    });
  });
});