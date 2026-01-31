import { useState, useEffect } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

export function GameInterface() {
  const [betAmount, setBetAmount] = useState(100);
  const [autoCashout, setAutoCashout] = useState<number | null>(null);
  
  const currentGame = useQuery(api.game.getCurrentGame);
  const gameHistory = useQuery(api.game.getGameHistory, { limit: 10 });
  const userBets = useQuery(api.game.getUserBets, { 
    gameId: currentGame?.gameId 
  });
  const userBalance = useQuery(api.users.getUserBalance);
  
  const placeBet = useMutation(api.game.placeBet);
  const cashOut = useMutation(api.game.cashOut);
  
  const [gameState, setGameState] = useState<"waiting" | "flying" | "crashed">("waiting");
  const [currentMultiplier, setCurrentMultiplier] = useState(1.0);
  
  useEffect(() => {
    if (currentGame) {
      setGameState(currentGame.status);
      setCurrentMultiplier(currentGame.multiplier);
      
      // Auto cashout logic
      if (autoCashout && currentGame.status === "flying" && 
          currentGame.multiplier >= autoCashout && userBets?.[0]?.status === "active") {
        handleCashOut();
      }
    }
  }, [currentGame, autoCashout, userBets]);
  
  const handlePlaceBet = async () => {
    if (!currentGame || currentGame.status !== "waiting") {
      toast.error("Game not accepting bets");
      return;
    }
    
    if (betAmount > (userBalance || 0)) {
      toast.error("Insufficient balance");
      return;
    }
    
    try {
      await placeBet({
        amount: betAmount,
        gameId: currentGame.gameId,
      });
      toast.success(`Bet placed: ₦${betAmount}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to place bet");
    }
  };
  
  const handleCashOut = async () => {
    if (!currentGame || !userBets?.[0] || userBets[0].status !== "active") {
      toast.error("No active bet to cash out");
      return;
    }
    
    try {
      const payout = await cashOut({
        gameId: currentGame.gameId,
        multiplier: currentMultiplier,
      });
      toast.success(`Cashed out: ₦${payout?.toLocaleString()}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to cash out");
    }
  };
  
  const activeBet = userBets?.[0];
  const canBet = gameState === "waiting" && !activeBet;
  const canCashOut = gameState === "flying" && activeBet?.status === "active";
  
  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Game Display */}
      <div className="bg-gray-800 rounded-lg p-6 text-center">
        <div className="mb-4">
          <div className="text-6xl font-bold mb-2">
            {gameState === "crashed" ? (
              <span className="text-red-500">CRASHED!</span>
            ) : (
              <span className={gameState === "flying" ? "text-green-400" : "text-gray-400"}>
                {currentMultiplier.toFixed(2)}x
              </span>
            )}
          </div>
          <div className="text-lg text-gray-300">
            {gameState === "waiting" && "Waiting for next round..."}
            {gameState === "flying" && "🚀 Flying!"}
            {gameState === "crashed" && `Crashed at ${currentGame?.crashPoint?.toFixed(2)}x`}
          </div>
        </div>
        
        {/* Game Animation Area */}
        <div className="h-64 bg-gray-900 rounded-lg flex items-center justify-center mb-4">
          <div className="text-4xl">
            {gameState === "flying" ? "🚀" : gameState === "crashed" ? "💥" : "⏳"}
          </div>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Betting Panel */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-xl font-bold mb-4">Place Bet</h3>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Bet Amount (₦)</label>
              <input
                type="number"
                value={betAmount}
                onChange={(e) => setBetAmount(Number(e.target.value))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                min="10"
                max={userBalance || 0}
              />
            </div>
            
            <div>
              <label className="block text-sm font-medium mb-2">Auto Cashout (optional)</label>
              <input
                type="number"
                value={autoCashout || ""}
                onChange={(e) => setAutoCashout(e.target.value ? Number(e.target.value) : null)}
                placeholder="e.g., 2.00"
                step="0.01"
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            {activeBet && (
              <div className="p-3 bg-blue-900/50 rounded-lg">
                <div className="text-sm">Active Bet: ₦{activeBet.amount}</div>
                {activeBet.status === "active" && (
                  <div className="text-sm text-green-400">
                    Potential Win: ₦{(activeBet.amount * currentMultiplier).toFixed(2)}
                  </div>
                )}
              </div>
            )}
            
            <div className="flex gap-2">
              <button
                onClick={handlePlaceBet}
                disabled={!canBet}
                className="flex-1 px-4 py-2 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
              >
                {canBet ? "Place Bet" : activeBet ? "Bet Placed" : "Wait for Next Round"}
              </button>
              
              <button
                onClick={handleCashOut}
                disabled={!canCashOut}
                className="flex-1 px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
              >
                Cash Out
              </button>
            </div>
          </div>
        </div>
        
        {/* Game History */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-xl font-bold mb-4">Recent Games</h3>
          <div className="space-y-2">
            {gameHistory?.map((game) => (
              <div
                key={game._id}
                className="flex justify-between items-center p-2 bg-gray-700 rounded"
              >
                <span className="text-sm">Game #{game.gameId.slice(-6)}</span>
                <span className={`font-bold ${
                  (game.crashPoint || 0) >= 2 ? "text-green-400" : 
                  (game.crashPoint || 0) >= 1.5 ? "text-yellow-400" : "text-red-400"
                }`}>
                  {game.crashPoint?.toFixed(2)}x
                </span>
              </div>
            ))}
          </div>
        </div>
        
        {/* Statistics */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-xl font-bold mb-4">Statistics</h3>
          <div className="space-y-3">
            <div className="flex justify-between">
              <span>Balance:</span>
              <span className="font-bold">₦{userBalance?.toLocaleString() || "0"}</span>
            </div>
            <div className="flex justify-between">
              <span>Games Played:</span>
              <span className="font-bold">{userBets?.length || 0}</span>
            </div>
            <div className="flex justify-between">
              <span>Total Wagered:</span>
              <span className="font-bold">
                ₦{userBets?.reduce((sum, bet) => sum + bet.amount, 0).toLocaleString() || "0"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Total Won:</span>
              <span className="font-bold text-green-400">
                ₦{userBets?.filter(bet => bet.status === "cashed_out")
                  .reduce((sum, bet) => sum + (bet.payout || 0), 0).toLocaleString() || "0"}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
