import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { api } from "./_generated/api";

async function requireAdmin(ctx: any) {
  const userId = await getAuthUserId(ctx);
  if (!userId) throw new Error("Not authenticated");
  
  const user = await ctx.db.get(userId);
  if (!user?.isAdmin) throw new Error("Admin access required");
  
  return user;
}

export const getAllUsers = query({
  args: { 
    limit: v.optional(v.number()),
    offset: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    
    const limit = args.limit || 50;
    const offset = args.offset || 0;
    
    return await ctx.db
      .query("users")
      .order("desc")
      .take(limit);
  },
});

export const getAllTransactions = query({
  args: { 
    limit: v.optional(v.number()),
    type: v.optional(v.union(v.literal("deposit"), v.literal("withdrawal"), v.literal("bet"), v.literal("win"))),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    
    const limit = args.limit || 100;
    
    if (args.type) {
      return await ctx.db
        .query("transactions")
        .withIndex("by_type", (q) => q.eq("type", args.type!))
        .order("desc")
        .take(limit);
    }
    
    return await ctx.db
      .query("transactions")
      .order("desc")
      .take(limit);
  },
});

export const getProfitAnalytics = query({
  args: { days: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    
    const days = args.days || 30;
    const profits = await ctx.db
      .query("profits")
      .order("desc")
      .take(days);
    
    const totalProfit = profits.reduce((sum, p) => sum + p.netProfit, 0);
    const totalBets = profits.reduce((sum, p) => sum + p.totalBets, 0);
    const totalPayouts = profits.reduce((sum, p) => sum + p.totalPayouts, 0);
    const totalGames = profits.reduce((sum, p) => sum + p.gameCount, 0);
    
    return {
      profits: profits.reverse(),
      summary: {
        totalProfit,
        totalBets,
        totalPayouts,
        totalGames,
        profitMargin: totalBets > 0 ? (totalProfit / totalBets) * 100 : 0,
      },
    };
  },
});

export const updateUserBalance = mutation({
  args: {
    userId: v.id("users"),
    newBalance: v.number(),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    
    const user = await ctx.db.get(args.userId);
    if (!user) throw new Error("User not found");
    
    const oldBalance = user.balance;
    await ctx.db.patch(args.userId, { balance: args.newBalance });
    
    // Record admin transaction
    await ctx.db.insert("transactions", {
      userId: args.userId,
      type: args.newBalance > oldBalance ? "deposit" : "withdrawal",
      amount: Math.abs(args.newBalance - oldBalance),
      status: "completed",
      description: `Admin adjustment: ${args.reason}`,
      createdAt: Date.now(),
    });
    
    return args.newBalance;
  },
});

export const updateGameSettings = mutation({
  args: {
    settings: v.array(v.object({
      key: v.string(),
      value: v.union(v.string(), v.number(), v.boolean()),
      description: v.string(),
    })),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    
    for (const setting of args.settings) {
      const existing = await ctx.db
        .query("gameSettings")
        .withIndex("by_key", (q) => q.eq("key", setting.key))
        .first();
      
      if (existing) {
        await ctx.db.patch(existing._id, {
          value: setting.value,
          description: setting.description,
        });
      } else {
        await ctx.db.insert("gameSettings", setting);
      }
    }
  },
});

export const getGameSettings = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db.query("gameSettings").collect();
  },
});

export const makeUserAdmin = mutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await ctx.db.patch(args.userId, { isAdmin: true });
  },
});

// Paystack-specific admin functions
export const getPendingWithdrawals = query({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.db
      .query("transactions")
      .withIndex("by_type", (q) => q.eq("type", "withdrawal"))
      .filter((q) => q.eq(q.field("status"), "pending"))
      .order("desc")
      .collect();
  },
});

export const approveWithdrawal = mutation({
  args: { transactionId: v.id("transactions") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const transaction = await ctx.db.get(args.transactionId);
    if (!transaction || transaction.type !== "withdrawal" || transaction.status !== "pending") {
      throw new Error("Invalid transaction");
    }

    // Process the withdrawal via Paystack
    await ctx.runAction(api.payments.processWithdrawal, {
      transactionId: args.transactionId,
    });

    return { success: true };
  },
});

export const rejectWithdrawal = mutation({
  args: {
    transactionId: v.id("transactions"),
    reason: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const transaction = await ctx.db.get(args.transactionId);
    if (!transaction || transaction.type !== "withdrawal" || transaction.status !== "pending") {
      throw new Error("Invalid transaction");
    }

    // Refund the amount to user balance
    const user = await ctx.db.get(transaction.userId);
    if (user) {
      await ctx.db.patch(user._id, {
        balance: user.balance + transaction.amount,
        totalWithdrawn: user.totalWithdrawn - transaction.amount,
      });
    }

    // Update transaction status
    await ctx.db.patch(args.transactionId, {
      status: "failed",
      description: `${transaction.description} - Rejected: ${args.reason}`,
    });

    return { success: true };
  },
});

export const getPaystackTransactions = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const limit = args.limit || 100;
    return await ctx.db
      .query("transactions")
      .filter((q) => q.neq(q.field("paystackReference"), undefined))
      .order("desc")
      .take(limit);
  },
});

export const processManualDeposit = mutation({
  args: {
    userId: v.id("users"),
    amount: v.number(),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);

    const user = await ctx.db.get(args.userId);
    if (!user) throw new Error("User not found");

    // Update user balance
    await ctx.db.patch(args.userId, {
      balance: user.balance + args.amount,
      totalDeposited: user.totalDeposited + args.amount,
    });

    // Record transaction
    await ctx.db.insert("transactions", {
      userId: args.userId,
      type: "deposit",
      amount: args.amount,
      status: "completed",
      description: `Manual deposit: ${args.description}`,
      createdAt: Date.now(),
    });

    return user.balance + args.amount;
  },
});
