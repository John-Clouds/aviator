import { query, mutation, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";

export const getCurrentGame = query({
  args: {},
  handler: async (ctx) => {
    const games = await ctx.db
      .query("games")
      .filter((q) => q.neq(q.field("status"), "crashed"))
      .order("desc")
      .take(1);

    return games[0] || null;
  },
});

export const getGameHistory = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const limit = args.limit || 20;
    return await ctx.db
      .query("games")
      .filter((q) => q.eq(q.field("status"), "crashed"))
      .order("desc")
      .take(limit);
  },
});

export const placeBet = mutation({
  args: {
    amount: v.number(),
    gameId: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const user = await ctx.db.get(userId);
    if (!user) throw new Error("User not found");

    if (user.balance < args.amount) {
      throw new Error("Insufficient balance");
    }

    // Check if game is still accepting bets
    const game = await ctx.db
      .query("games")
      .filter((q) => q.eq(q.field("gameId"), args.gameId))
      .first();

    if (!game || game.status !== "waiting") {
      throw new Error("Game not accepting bets");
    }

    // Check if user already has a bet in this game
    const existingBet = await ctx.db
      .query("bets")
      .withIndex("by_userId_gameId", (q) => 
        q.eq("userId", userId).eq("gameId", args.gameId)
      )
      .first();

    if (existingBet) {
      throw new Error("You already have a bet in this game");
    }

    // Deduct balance
    await ctx.db.patch(userId, { 
      balance: user.balance - args.amount 
    });

    // Create bet
    const betId = await ctx.db.insert("bets", {
      userId,
      gameId: args.gameId,
      amount: args.amount,
      status: "active",
      createdAt: Date.now(),
    });

    // Record transaction
    await ctx.db.insert("transactions", {
      userId,
      type: "bet",
      amount: args.amount,
      status: "completed",
      description: `Bet placed in game ${args.gameId}`,
      createdAt: Date.now(),
    });

    return betId;
  },
});

export const cashOut = mutation({
  args: {
    gameId: v.string(),
    multiplier: v.number(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const bet = await ctx.db
      .query("bets")
      .withIndex("by_userId_gameId", (q) => 
        q.eq("userId", userId).eq("gameId", args.gameId)
      )
      .first();

    if (!bet || bet.status !== "active") {
      throw new Error("No active bet found");
    }

    const payout = bet.amount * args.multiplier;
    
    // Update bet
    await ctx.db.patch(bet._id, {
      status: "cashed_out",
      cashoutMultiplier: args.multiplier,
      payout,
    });

    // Update user balance
    const user = await ctx.db.get(userId);
    if (user) {
      await ctx.db.patch(userId, {
        balance: user.balance + payout,
      });
    }

    // Record transaction
    await ctx.db.insert("transactions", {
      userId,
      type: "win",
      amount: payout,
      status: "completed",
      description: `Cashout at ${args.multiplier}x in game ${args.gameId}`,
      createdAt: Date.now(),
    });

    return payout;
  },
});

export const getUserBets = query({
  args: { gameId: v.optional(v.string()) },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    if (args.gameId) {
      return await ctx.db
        .query("bets")
        .withIndex("by_userId_gameId", (q) => 
          q.eq("userId", userId).eq("gameId", args.gameId!)
        )
        .order("desc")
        .take(50);
    }

    return await ctx.db
      .query("bets")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .order("desc")
      .take(50);
  },
});

export const startNewGame = internalMutation({
  args: {},
  handler: async (ctx) => {
    const gameId = `game_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    await ctx.db.insert("games", {
      gameId,
      multiplier: 1.0,
      startTime: Date.now(),
      status: "waiting",
    });

    console.log("Game inserted with gameId:", gameId);
    return gameId;
  },
});

export const updateGameStatus = internalMutation({
  args: {
    gameId: v.string(),
    status: v.union(v.literal("waiting"), v.literal("flying"), v.literal("crashed")),
    multiplier: v.optional(v.number()),
    crashPoint: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    console.log("Looking for gameId:", args.gameId);
    const game = await ctx.db
      .query("games")
      .filter((q) => q.eq(q.field("gameId"), args.gameId))
      .first();

    if (!game) {
      console.log("Game not found, skipping update");
      return;
    }

    const updates: any = { status: args.status };
    
    if (args.multiplier !== undefined) {
      updates.multiplier = args.multiplier;
    }
    
    if (args.crashPoint !== undefined) {
      updates.crashPoint = args.crashPoint;
      updates.endTime = Date.now();
    }

    await ctx.db.patch(game._id, updates);

    // If game crashed, update all active bets
    if (args.status === "crashed" && args.crashPoint) {
      const activeBets = await ctx.db
        .query("bets")
        .withIndex("by_gameId", (q) => q.eq("gameId", args.gameId))
        .filter((q) => q.eq(q.field("status"), "active"))
        .collect();

      for (const bet of activeBets) {
        await ctx.db.patch(bet._id, { status: "lost" });
      }

      // Calculate profits
      await ctx.runMutation(internal.game.calculateGameProfit, {
        gameId: args.gameId,
      });
    }
  },
});

export const calculateGameProfit = internalMutation({
  args: { gameId: v.string() },
  handler: async (ctx, args) => {
    const bets = await ctx.db
      .query("bets")
      .withIndex("by_gameId", (q) => q.eq("gameId", args.gameId))
      .collect();

    const totalBets = bets.reduce((sum, bet) => sum + bet.amount, 0);
    const totalPayouts = bets
      .filter(bet => bet.status === "cashed_out")
      .reduce((sum, bet) => sum + (bet.payout || 0), 0);

    const netProfit = totalBets - totalPayouts;
    const today = new Date().toISOString().split('T')[0];

    // Update daily profits
    const existingProfit = await ctx.db
      .query("profits")
      .withIndex("by_date", (q) => q.eq("date", today))
      .first();

    if (existingProfit) {
      await ctx.db.patch(existingProfit._id, {
        totalBets: existingProfit.totalBets + totalBets,
        totalPayouts: existingProfit.totalPayouts + totalPayouts,
        netProfit: existingProfit.netProfit + netProfit,
        gameCount: existingProfit.gameCount + 1,
      });
    } else {
      await ctx.db.insert("profits", {
        date: today,
        totalBets,
        totalPayouts,
        netProfit,
        gameCount: 1,
      });
    }
  },
});
