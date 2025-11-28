import { db } from "./db";
import { users } from "@shared/schema";
import { eq } from "drizzle-orm";
import { compare, hash } from "bcryptjs";

export async function hashPassword(password: string): Promise<string> {
  return hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hashedPassword: string
): Promise<boolean> {
  return compare(password, hashedPassword);
}

export async function getUserByUsername(username: string) {
  const result = await db
    .select()
    .from(users)
    .where(eq(users.username, username))
    .limit(1);
  return result[0];
}

export async function getUserById(id: string) {
  const result = await db
    .select()
    .from(users)
    .where(eq(users.id, id))
    .limit(1);
  return result[0];
}

export async function createUser(username: string, password: string) {
  const hashedPassword = await hashPassword(password);
  const result = await db
    .insert(users)
    .values({
      username,
      password: hashedPassword,
    })
    .returning();
  return result[0];
}

