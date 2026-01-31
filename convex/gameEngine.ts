import { internalAction, internalMutation } from "./_generated/server";
import { internal, api } from "./_generated/api";

export const runGameLoop = internalAction({
  args: {},
  handler: async (ctx) => {
    // Check if there's already a current game running
    const currentGame = await ctx.runQuery(api.game.getCurrentGame, {});
    if (currentGame) {
      console.log("Game already running, skipping new game start");
      return;
    }

    // Start new game
    const gameId = await ctx.runMutation(internal.game.startNewGame, {});
    
    // Wait 10 seconds for bets
    await new Promise(resolve => setTimeout(resolve, 10000));
    
    // Start flying phase
    await ctx.runMutation(internal.game.updateGameStatus, {
      gameId: gameId,
      status: "flying",
      multiplier: 1.0,
    });
    
    // Generate crash point (1.0 to 50.0 with weighted probability)
    const crashPoint = generateCrashPoint();
    
    // Simulate flight with increasing multiplier
    let currentMultiplier = 1.0;
    const increment = 0.01;
    const intervalMs = 100;
    
    while (currentMultiplier < crashPoint) {
      currentMultiplier += increment;
      
      await ctx.runMutation(internal.game.updateGameStatus, {
        gameId: gameId,
        status: "flying",
        multiplier: Math.round(currentMultiplier * 100) / 100,
      });
      
      await new Promise(resolve => setTimeout(resolve, intervalMs));
    }
    
    // Crash the game
    await ctx.runMutation(internal.game.updateGameStatus, {
      gameId: gameId,
      status: "crashed",
      crashPoint: Math.round(crashPoint * 100) / 100,
    });
    
    // Wait 2 seconds before next game
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Schedule next game
    await ctx.scheduler.runAfter(0, internal.gameEngine.runGameLoop, {});
  },
});

function generateCrashPoint(): number {
  // Weighted random for crash point
  // Higher probability for lower multipliers
  const rand = Math.random();
  
  if (rand < 0.5) return 1.0 + Math.random() * 2.0; // 1.0 - 3.0 (50% chance)
  if (rand < 0.8) return 3.0 + Math.random() * 7.0; // 3.0 - 10.0 (30% chance)
  if (rand < 0.95) return 10.0 + Math.random() * 40.0; // 10.0 - 50.0 (15% chance)
  return 50.0 + Math.random() * 450.0; // 50.0 - 500.0 (5% chance)
}

export const initializeGameEngine = internalMutation({
  args: {},
  handler: async (ctx) => {
    // Initialize default game settings
    const defaultSettings = [
      { key: "minBet", value: 10, description: "Minimum bet amount" },
      { key: "maxBet", value: 100000, description: "Maximum bet amount" },
      { key: "maxMultiplier", value: 1000, description: "Maximum multiplier" },
      { key: "gameInterval", value: 15, description: "Seconds between games" },
    ];
    
    for (const setting of defaultSettings) {
      const existing = await ctx.db
        .query("gameSettings")
        .withIndex("by_key", (q) => q.eq("key", setting.key))
        .first();
      
      if (!existing) {
        await ctx.db.insert("gameSettings", setting);
      }
    }
  },
});
