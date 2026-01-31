import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";

export const getCurrentUser = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return null;
    
    return await ctx.db.get(userId);
  },
});

export const createUserProfile = mutation({
  args: {
    email: v.string(),
    name: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const existingUser = await ctx.db.get(userId);
    if (existingUser) return existingUser._id;

    return await ctx.db.insert("users", {
      email: args.email,
      name: args.name,
      balance: 0,
      totalDeposited: 0,
      totalWithdrawn: 0,
      createdAt: Date.now(),
    });
  },
});

export const getUserBalance = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return 0;
    
    const user = await ctx.db.get(userId);
    return user?.balance || 0;
  },
});

export const updateBalance = mutation({
  args: {
    amount: v.number(),
    type: v.union(v.literal("add"), v.literal("subtract")),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const user = await ctx.db.get(userId);
    if (!user) throw new Error("User not found");

    const newBalance = args.type === "add" 
      ? user.balance + args.amount 
      : user.balance - args.amount;

    if (newBalance < 0) throw new Error("Insufficient balance");

    await ctx.db.patch(userId, { balance: newBalance });
    return newBalance;
  },
});
