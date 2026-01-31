import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { authTables } from "@convex-dev/auth/server";

const applicationTables = {
  users: defineTable({
    email: v.string(),
    name: v.optional(v.string()),
    balance: v.number(),
    totalDeposited: v.number(),
    totalWithdrawn: v.number(),
    isAdmin: v.optional(v.boolean()),
    createdAt: v.number(),
  }).index("by_email", ["email"]),

  games: defineTable({
    gameId: v.string(),
    multiplier: v.number(),
    startTime: v.number(),
    endTime: v.optional(v.number()),
    status: v.union(v.literal("waiting"), v.literal("flying"), v.literal("crashed")),
    crashPoint: v.optional(v.number()),
  }).index("by_gameId", ["gameId"]),

  bets: defineTable({
    userId: v.id("users"),
    gameId: v.string(),
    amount: v.number(),
    multiplier: v.optional(v.number()),
    cashoutMultiplier: v.optional(v.number()),
    status: v.union(v.literal("active"), v.literal("won"), v.literal("lost"), v.literal("cashed_out")),
    payout: v.optional(v.number()),
    createdAt: v.number(),
  }).index("by_userId", ["userId"])
    .index("by_gameId", ["gameId"])
    .index("by_userId_gameId", ["userId", "gameId"]),

  transactions: defineTable({
    userId: v.id("users"),
    type: v.union(v.literal("deposit"), v.literal("withdrawal"), v.literal("bet"), v.literal("win")),
    amount: v.number(),
    status: v.union(v.literal("pending"), v.literal("completed"), v.literal("failed")),
    paystackReference: v.optional(v.string()),
    description: v.string(),
    createdAt: v.number(),
  }).index("by_userId", ["userId"])
    .index("by_type", ["type"])
    .index("by_status", ["status"]),

  gameSettings: defineTable({
    key: v.string(),
    value: v.union(v.string(), v.number(), v.boolean()),
    description: v.string(),
  }).index("by_key", ["key"]),

  profits: defineTable({
    date: v.string(), // YYYY-MM-DD format
    totalBets: v.number(),
    totalPayouts: v.number(),
    netProfit: v.number(),
    gameCount: v.number(),
  }).index("by_date", ["date"]),
};

export default defineSchema({
  ...authTables,
  ...applicationTables,
});
