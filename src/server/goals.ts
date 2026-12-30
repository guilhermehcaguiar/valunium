import "server-only";
import { and, eq } from "drizzle-orm";
import { goalMovementError } from "@/domain/goals/goals";
import { asUser, withUser } from "@/server/db";
import { goals, goalMovements } from "@/server/db/schema";

export async function listGoals(userId: string) {
  const [items, movements] = await Promise.all([
    asUser(userId, (db) => db.select().from(goals).where(eq(goals.userId, userId))),
    asUser(userId, (db) => db.select().from(goalMovements).where(eq(goalMovements.userId, userId))),
  ]);
  return items.map((goal) => ({
    ...goal,
    saved: movements
      .filter((item) => item.goalId === goal.id)
      .reduce((sum, item) => sum + item.amount, 0),
  }));
}
export async function createGoal(
  userId: string,
  input: { name: string; target: number; deadline: string },
) {
  await asUser(userId, (db) => db.insert(goals).values({ userId, ...input }));
}
export async function addGoalMovement(
  userId: string,
  goalId: string,
  amount: number,
): Promise<string | null> {
  return withUser(userId, async (tx) => {
    const [goal] = await tx
      .select({ id: goals.id })
      .from(goals)
      .where(and(eq(goals.userId, userId), eq(goals.id, goalId)))
      .for("update");
    if (!goal) return "Meta não encontrada.";
    const movements = await tx
      .select({ amount: goalMovements.amount })
      .from(goalMovements)
      .where(and(eq(goalMovements.userId, userId), eq(goalMovements.goalId, goalId)));
    const saved = movements.reduce((sum, item) => sum + item.amount, 0);
    const error = goalMovementError(saved, amount);
    if (error) return error;
    await tx.insert(goalMovements).values({ userId, goalId, amount });
    return null;
  });
}

export async function deleteGoal(userId: string, goalId: string) {
  await withUser(userId, async (tx) => {
    await tx
      .delete(goalMovements)
      .where(and(eq(goalMovements.userId, userId), eq(goalMovements.goalId, goalId)));
    await tx.delete(goals).where(and(eq(goals.userId, userId), eq(goals.id, goalId)));
  });
}
