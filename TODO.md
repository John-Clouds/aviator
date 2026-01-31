# Task: Integrate Paystack API, Admin Management, Game Loop, and Transactions

## 1. Complete Paystack Integration
- [x] Fix webhook in router.ts to process deposits on charge.success
- [x] Add withdrawal processing via Paystack transfer API
- [x] Ensure webhook signature verification

## 2. Add Admin Functionality for Paystack
- [x] Add functions to view pending withdrawals
- [x] Add approve/reject withdrawal mutations
- [x] Add Paystack transaction history queries
- [x] Add manual deposit processing if needed

## 3. Ensure Game Loop Runs Continuously
- [x] Check if game loop is scheduled properly
- [x] Add initialization to start loop if not running
- [x] Verify scheduler runs after each game

## 4. Test Game Loop
- [x] Run the game engine to start a game
- [x] Verify games start automatically

## 5. Enhance Transaction Handling
- [x] Ensure all bet/payout transactions are recorded
- [ ] Add transaction types if missing
