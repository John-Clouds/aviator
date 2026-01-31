import { useState } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

export function UserProfile() {
  const [depositAmount, setDepositAmount] = useState(1000);
  const [withdrawAmount, setWithdrawAmount] = useState(0);
  const [bankDetails, setBankDetails] = useState({
    accountNumber: "",
    accountName: "",
    bankCode: "044", // Access Bank
  });
  
  const user = useQuery(api.users.getCurrentUser);
  const transactions = useQuery(api.payments.getUserTransactions, { limit: 20 });
  const userBets = useQuery(api.game.getUserBets, {});
  
  const initializePayment = useAction(api.payments.initializePayment);
  const requestWithdrawal = useMutation(api.payments.requestWithdrawal);
  
  const handleDeposit = async () => {
    if (!user?.email) {
      toast.error("User email not found");
      return;
    }
    
    try {
      const paymentData = await initializePayment({
        amount: depositAmount,
        email: user.email,
      });
      
      // Redirect to Paystack payment page
      window.open(paymentData.authorization_url, "_blank");
      toast.success("Redirecting to payment page...");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Payment initialization failed");
    }
  };
  
  const handleWithdrawal = async () => {
    if (!bankDetails.accountNumber || !bankDetails.accountName) {
      toast.error("Please fill in all bank details");
      return;
    }
    
    if (withdrawAmount > (user?.balance || 0)) {
      toast.error("Insufficient balance");
      return;
    }
    
    try {
      await requestWithdrawal({
        amount: withdrawAmount,
        bankCode: bankDetails.bankCode,
        accountNumber: bankDetails.accountNumber,
        accountName: bankDetails.accountName,
      });
      toast.success("Withdrawal request submitted");
      setWithdrawAmount(0);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Withdrawal request failed");
    }
  };
  
  const banks = [
    { code: "044", name: "Access Bank" },
    { code: "014", name: "Afribank" },
    { code: "023", name: "Citibank" },
    { code: "050", name: "Ecobank" },
    { code: "011", name: "First Bank" },
    { code: "214", name: "First City Monument Bank" },
    { code: "070", name: "Fidelity Bank" },
    { code: "058", name: "Guaranty Trust Bank" },
    { code: "030", name: "Heritage Bank" },
    { code: "082", name: "Keystone Bank" },
    { code: "076", name: "Polaris Bank" },
    { code: "221", name: "Stanbic IBTC Bank" },
    { code: "068", name: "Standard Chartered Bank" },
    { code: "232", name: "Sterling Bank" },
    { code: "032", name: "Union Bank" },
    { code: "033", name: "United Bank for Africa" },
    { code: "215", name: "Unity Bank" },
    { code: "035", name: "Wema Bank" },
    { code: "057", name: "Zenith Bank" },
  ];
  
  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-2xl font-bold mb-4">Profile</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="text-center p-4 bg-gray-700 rounded-lg">
            <div className="text-2xl font-bold text-green-400">₦{user?.balance?.toLocaleString() || "0"}</div>
            <div className="text-sm text-gray-300">Current Balance</div>
          </div>
          <div className="text-center p-4 bg-gray-700 rounded-lg">
            <div className="text-2xl font-bold text-blue-400">₦{user?.totalDeposited?.toLocaleString() || "0"}</div>
            <div className="text-sm text-gray-300">Total Deposited</div>
          </div>
          <div className="text-center p-4 bg-gray-700 rounded-lg">
            <div className="text-2xl font-bold text-orange-400">₦{user?.totalWithdrawn?.toLocaleString() || "0"}</div>
            <div className="text-sm text-gray-300">Total Withdrawn</div>
          </div>
        </div>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Deposit */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-xl font-bold mb-4">Deposit Funds</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Amount (₦)</label>
              <input
                type="number"
                value={depositAmount}
                onChange={(e) => setDepositAmount(Number(e.target.value))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                min="100"
              />
            </div>
            <button
              onClick={handleDeposit}
              className="w-full px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-medium transition-colors"
            >
              Deposit via Paystack
            </button>
            <div className="text-xs text-gray-400">
              Minimum deposit: ₦100. Instant processing via Paystack.
            </div>
          </div>
        </div>
        
        {/* Withdrawal */}
        <div className="bg-gray-800 rounded-lg p-6">
          <h3 className="text-xl font-bold mb-4">Withdraw Funds</h3>
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Amount (₦)</label>
              <input
                type="number"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                min="100"
                max={user?.balance || 0}
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Bank</label>
              <select
                value={bankDetails.bankCode}
                onChange={(e) => setBankDetails(prev => ({ ...prev, bankCode: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {banks.map(bank => (
                  <option key={bank.code} value={bank.code}>{bank.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Account Number</label>
              <input
                type="text"
                value={bankDetails.accountNumber}
                onChange={(e) => setBankDetails(prev => ({ ...prev, accountNumber: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="1234567890"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Account Name</label>
              <input
                type="text"
                value={bankDetails.accountName}
                onChange={(e) => setBankDetails(prev => ({ ...prev, accountName: e.target.value }))}
                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="John Doe"
              />
            </div>
            <button
              onClick={handleWithdrawal}
              disabled={!bankDetails.accountNumber || !bankDetails.accountName || withdrawAmount <= 0}
              className="w-full px-4 py-2 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 disabled:cursor-not-allowed rounded-lg font-medium transition-colors"
            >
              Request Withdrawal
            </button>
            <div className="text-xs text-gray-400">
              Withdrawals are processed within 24 hours.
            </div>
          </div>
        </div>
      </div>
      
      {/* Transaction History */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-xl font-bold mb-4">Transaction History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-2">Date</th>
                <th className="text-left py-2">Type</th>
                <th className="text-left py-2">Amount</th>
                <th className="text-left py-2">Status</th>
                <th className="text-left py-2">Description</th>
              </tr>
            </thead>
            <tbody>
              {transactions?.map((tx) => (
                <tr key={tx._id} className="border-b border-gray-700">
                  <td className="py-2">{new Date(tx.createdAt).toLocaleDateString()}</td>
                  <td className="py-2 capitalize">{tx.type}</td>
                  <td className={`py-2 font-medium ${
                    tx.type === "deposit" || tx.type === "win" ? "text-green-400" : "text-red-400"
                  }`}>
                    {tx.type === "deposit" || tx.type === "win" ? "+" : "-"}₦{tx.amount.toLocaleString()}
                  </td>
                  <td className="py-2">
                    <span className={`px-2 py-1 rounded text-xs ${
                      tx.status === "completed" ? "bg-green-900 text-green-300" :
                      tx.status === "pending" ? "bg-yellow-900 text-yellow-300" :
                      "bg-red-900 text-red-300"
                    }`}>
                      {tx.status}
                    </span>
                  </td>
                  <td className="py-2 text-gray-300">{tx.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      
      {/* Betting History */}
      <div className="bg-gray-800 rounded-lg p-6">
        <h3 className="text-xl font-bold mb-4">Recent Bets</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-2">Game</th>
                <th className="text-left py-2">Bet Amount</th>
                <th className="text-left py-2">Cashout</th>
                <th className="text-left py-2">Payout</th>
                <th className="text-left py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {userBets?.slice(0, 10).map((bet) => (
                <tr key={bet._id} className="border-b border-gray-700">
                  <td className="py-2">#{bet.gameId.slice(-6)}</td>
                  <td className="py-2">₦{bet.amount.toLocaleString()}</td>
                  <td className="py-2">
                    {bet.cashoutMultiplier ? `${bet.cashoutMultiplier.toFixed(2)}x` : "-"}
                  </td>
                  <td className="py-2 text-green-400">
                    {bet.payout ? `₦${bet.payout.toLocaleString()}` : "-"}
                  </td>
                  <td className="py-2">
                    <span className={`px-2 py-1 rounded text-xs ${
                      bet.status === "cashed_out" ? "bg-green-900 text-green-300" :
                      bet.status === "lost" ? "bg-red-900 text-red-300" :
                      "bg-blue-900 text-blue-300"
                    }`}>
                      {bet.status.replace("_", " ")}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
