import { httpRouter } from "convex/server";
import { httpAction } from "./_generated/server";
import { api } from "./_generated/api";

const http = httpRouter();

// Paystack webhook handler
http.route({
  path: "/paystack/webhook",
  method: "POST",
  handler: httpAction(async (ctx, request) => {
    const signature = request.headers.get("x-paystack-signature");
    const body = await request.text();

    // Verify webhook signature
    const paystackSecretKey = process.env.PAYSTACK_SECRET_KEY;
    if (paystackSecretKey) {
      const crypto = await import("crypto");
      const expectedSignature = crypto
        .createHmac("sha512", paystackSecretKey)
        .update(body)
        .digest("hex");

      if (signature !== expectedSignature) {
        return new Response("Invalid signature", { status: 400 });
      }
    }
    if (!paystackSecretKey) {
      return new Response("Webhook secret not configured", { status: 500 });
    }
    
    try {
      const event = JSON.parse(body);
      
      if (event.event === "charge.success") {
        // Process successful payment
        const { reference, amount, customer } = event.data;

        // Find user by email
        const user = await ctx.db
          .query("users")
          .withIndex("by_email", (q) => q.eq("email", customer.email))
          .first();

        if (user) {
          // Process the deposit
          await ctx.runMutation(api.payments.processDeposit, {
            amount: amount / 100, // Convert from kobo to naira
            reference,
          });
          console.log("Deposit processed:", { reference, amount: amount / 100, email: customer.email });
        } else {
          console.error("User not found for email:", customer.email);
        }
      }
      
      return new Response("OK", { status: 200 });
    } catch (error) {
      console.error("Webhook processing error:", error);
      return new Response("Error processing webhook", { status: 400 });
    }
  }),
});

// Payment callback handler
http.route({
  path: "/payment/callback",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const url = new URL(request.url);
    const reference = url.searchParams.get("reference");
    
    if (!reference) {
      return new Response("Missing payment reference", { status: 400 });
    }
    
    // Redirect to frontend with reference for verification
    return new Response(null, {
      status: 302,
      headers: {
        Location: `/?payment_reference=${reference}`,
      },
    });
  }),
});

export default http;
