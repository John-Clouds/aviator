import { action, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { getAuthUserId } from "@convex-dev/auth/server";
import { api } from "./_generated/api";

export const initializePayment = action({
  args: {
    amount: v.number(),
    email: v.string(),
  },
  handler: async (ctx, args) => {
    const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackSecretKey) {
      throw new Error("Paystack secret key not configured");
    }

    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: args.email,
        amount: args.amount * 100, // Convert to kobo
        currency: "NGN",
        callback_url: `${process.env.SITE_URL}/payment/callback`,
      }),
    });

    const data = await response.json();
    
    if (!data.status) {
      throw new Error(data.message || "Payment initialization failed");
    }

    return {
      authorization_url: data.data.authorization_url,
      access_code: data.data.access_code,
      reference: data.data.reference,
    };
  },
});

export const verifyPayment = action({
  args: {
    reference: v.string(),
  },
  handler: async (ctx, args) => {
    const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackSecretKey) {
      throw new Error("Paystack secret key not configured");
    }

    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${args.reference}`,
      {
        headers: {
          Authorization: `Bearer ${paystackSecretKey}`,
        },
      }
    );

    const data = await response.json();
    
    if (!data.status) {
      throw new Error(data.message || "Payment verification failed");
    }

    return data.data;
  },
});

export const processDeposit = mutation({
  args: {
    amount: v.number(),
    reference: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const user = await ctx.db.get(userId);
    if (!user) throw new Error("User not found");

    // Check if transaction already processed
    const existingTransaction = await ctx.db
      .query("transactions")
      .filter((q) => q.eq(q.field("paystackReference"), args.reference))
      .first();

    if (existingTransaction) {
      throw new Error("Transaction already processed");
    }

    // Update user balance
    await ctx.db.patch(userId, {
      balance: user.balance + args.amount,
      totalDeposited: user.totalDeposited + args.amount,
    });

    // Record transaction
    await ctx.db.insert("transactions", {
      userId,
      type: "deposit",
      amount: args.amount,
      status: "completed",
      paystackReference: args.reference,
      description: `Deposit via Paystack`,
      createdAt: Date.now(),
    });

    return user.balance + args.amount;
  },
});

export const requestWithdrawal = mutation({
  args: {
    amount: v.number(),
    bankCode: v.string(),
    accountNumber: v.string(),
    accountName: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new Error("Not authenticated");

    const user = await ctx.db.get(userId);
    if (!user) throw new Error("User not found");

    if (user.balance < args.amount) {
      throw new Error("Insufficient balance");
    }

    // Deduct balance
    await ctx.db.patch(userId, {
      balance: user.balance - args.amount,
      totalWithdrawn: user.totalWithdrawn + args.amount,
    });

    // Record transaction
    const transactionId = await ctx.db.insert("transactions", {
      userId,
      type: "withdrawal",
      amount: args.amount,
      status: "pending",
      description: `Withdrawal to ${args.accountName} - ${args.accountNumber}`,
      createdAt: Date.now(),
    });

    return transactionId;
  },
});

export const getUserTransactions = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) return [];

    const limit = args.limit || 50;
    return await ctx.db
      .query("transactions")
      .withIndex("by_userId", (q) => q.eq("userId", userId))
      .order("desc")
      .take(limit);
  },
});

export const getTransaction = query({
  args: { transactionId: v.id("transactions") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.transactionId);
  },
});

export const getUser = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.userId);
  },
});

export const updateTransactionStatus = mutation({
  args: {
    transactionId: v.id("transactions"),
    status: v.union(v.literal("pending"), v.literal("completed"), v.literal("failed")),
    paystackReference: v.optional(v.string()),
    description: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.transactionId, {
      status: args.status,
      paystackReference: args.paystackReference,
      description: args.description,
    });
  },
});

export const processWithdrawal = action({
  args: { transactionId: v.id("transactions") },
  handler: async (ctx, args) => {
    const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackSecretKey) {
      throw new Error("Paystack secret key not configured");
    }

    const transaction = await ctx.runQuery(api.payments.getTransaction, args.transactionId);
    if (!transaction || transaction.type !== "withdrawal" || transaction.status !== "pending") {
      throw new Error("Invalid transaction");
    }

    const user = await ctx.runQuery(api.payments.getUser, transaction.userId);
    if (!user) throw new Error("User not found");

    // Parse bank details from description (format: "Withdrawal to AccountName - AccountNumber")
    const descParts = transaction.description.split(" - ");
    if (descParts.length < 2) throw new Error("Invalid withdrawal description");

    const accountName = descParts[0].replace("Withdrawal to ", "");
    const accountNumber = descParts[1];

    // Get bank code - this would need to be stored or looked up
    // For now, assume it's provided or use a default
    const bankCode = "058"; // GTBank as example, should be dynamic

    // Create recipient
    const recipientResponse = await fetch("https://api.paystack.co/transferrecipient", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        type: "nuban",
        name: accountName,
        account_number: accountNumber,
        bank_code: bankCode,
        currency: "NGN",
      }),
    });

    const recipientData = await recipientResponse.json();
    if (!recipientData.status) {
      throw new Error(recipientData.message || "Failed to create transfer recipient");
    }

    const recipientCode = recipientData.data.recipient_code;

    // Initiate transfer
    const transferResponse = await fetch("https://api.paystack.co/transfer", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${paystackSecretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        source: "balance",
        amount: transaction.amount * 100, // Convert to kobo
        recipient: recipientCode,
        reason: `Withdrawal for ${user.email}`,
      }),
    });

    const transferData = await transferResponse.json();
    if (!transferData.status) {
      throw new Error(transferData.message || "Failed to initiate transfer");
    }

    // Update transaction status
    await ctx.db.patch(args.transactionId, {
      status: "completed",
      paystackReference: transferData.data.transfer_code,
      description: `${transaction.description} - Transfer initiated`,
    });

    return { success: true, transferCode: transferData.data.transfer_code };
  },
});
