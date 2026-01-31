import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { toast } from "sonner";

export function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<"overview" | "users" | "transactions" | "settings">("overview");
  
  const users = useQuery(api.admin.getAllUsers, { limit: 100 });
  const transactions = useQuery(api.admin.getAllTransactions, { limit: 100 });
  const profitAnalytics = useQuery(api.admin.getProfitAnalytics, { days: 30 });
  const gameSettings = useQuery(api.admin.getGameSettings);
  
  const updateUserBalance = useMutation(api.admin.updateUserBalance);
  const updateGameSettings = useMutation(api.admin.updateGameSettings);
  const makeUserAdmin = useMutation(api.admin.makeUserAdmin);
  
  const [balanceUpdate, setBalanceUpdate] = useState({ userId: "", amount: 0, reason: "" });
  
  const handleUpdateBalance = async () => {
    if (!balanceUpdate.userId || !balanceUpdate.reason) {
      toast.error("Please fill in all fields");
      return;
    }
    
    try {
      await updateUserBalance({
        userId: balanceUpdate.userId as any,
        newBalance: balanceUpdate.amount,
        reason: balanceUpdate.reason,
      });
      toast.success("Balance updated successfully");
      setBalanceUpdate({ userId: "", amount: 0, reason: "" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to update balance");
    }
  };
  
  const handleMakeAdmin = async (userId: string) => {
    try {
      await makeUserAdmin({ userId: userId as any });
      toast.success("User promoted to admin");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to promote user");
    }
  };
  
  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="bg-gray-800 rounded-lg p-6">
        <h2 className="text-2xl font-bold mb-4">Admin Dashboard</h2>
        
        {/* Tab Navigation */}
        <div className="flex space-x-4 mb-6">
          {[
            { key: "overview", label: "Overview" },
            { key: "users", label: "Users" },
            { key: "transactions", label: "Transactions" },
            { key: "settings", label: "Settings" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                activeTab === tab.key
                  ? "bg-blue-600 text-white"
                  : "bg-gray-700 text-gray-300 hover:bg-gray-600"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        
        {/* Overview Tab */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-gray-700 p-4 rounded-lg text-center">
                <div className="text-2xl font-bold text-green-400">
                  ₦{profitAnalytics?.summary.totalProfit.toLocaleString() || "0"}
                </div>
                <div className="text-sm text-gray-300">Total Profit (30d)</div>
              </div>
              <div className="bg-gray-700 p-4 rounded-lg text-center">
                <div className="text-2xl font-bold text-blue-400">
                  ₦{profitAnalytics?.summary.totalBets.toLocaleString() || "0"}
                </div>
                <div className="text-sm text-gray-300">Total Bets (30d)</div>
              </div>
              <div className="bg-gray-700 p-4 rounded-lg text-center">
                <div className="text-2xl font-bold text-orange-400">
                  {users?.length || 0}
                </div>
                <div className="text-sm text-gray-300">Total Users</div>
              </div>
              <div className="bg-gray-700 p-4 rounded-lg text-center">
                <div className="text-2xl font-bold text-purple-400">
                  {profitAnalytics?.summary.profitMargin.toFixed(1) || "0"}%
                </div>
                <div className="text-sm text-gray-300">Profit Margin</div>
              </div>
            </div>
            
            {/* Daily Profits Chart */}
            <div className="bg-gray-700 p-4 rounded-lg">
              <h3 className="text-lg font-bold mb-4">Daily Profits (Last 30 Days)</h3>
              <div className="space-y-2">
                {profitAnalytics?.profits.slice(-10).map((profit) => (
                  <div key={profit.date} className="flex justify-between items-center">
                    <span className="text-sm">{profit.date}</span>
                    <span className={`font-medium ${
                      profit.netProfit >= 0 ? "text-green-400" : "text-red-400"
                    }`}>
                      ₦{profit.netProfit.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        
        {/* Users Tab */}
        {activeTab === "users" && (
          <div className="space-y-4">
            <div className="bg-gray-700 p-4 rounded-lg">
              <h3 className="text-lg font-bold mb-4">Update User Balance</h3>
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <select
                  value={balanceUpdate.userId}
                  onChange={(e) => setBalanceUpdate(prev => ({ ...prev, userId: e.target.value }))}
                  className="px-3 py-2 bg-gray-600 border border-gray-500 rounded-lg"
                >
                  <option value="">Select User</option>
                  {users?.map((user) => (
                    <option key={user._id} value={user._id}>
                      {user.email} (₦{user.balance.toLocaleString()})
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  placeholder="New Balance"
                  value={balanceUpdate.amount}
                  onChange={(e) => setBalanceUpdate(prev => ({ ...prev, amount: Number(e.target.value) }))}
                  className="px-3 py-2 bg-gray-600 border border-gray-500 rounded-lg"
                />
                <input
                  type="text"
                  placeholder="Reason"
                  value={balanceUpdate.reason}
                  onChange={(e) => setBalanceUpdate(prev => ({ ...prev, reason: e.target.value }))}
                  className="px-3 py-2 bg-gray-600 border border-gray-500 rounded-lg"
                />
                <button
                  onClick={handleUpdateBalance}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium"
                >
                  Update
                </button>
              </div>
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-600">
                    <th className="text-left py-2">Email</th>
                    <th className="text-left py-2">Balance</th>
                    <th className="text-left py-2">Total Deposited</th>
                    <th className="text-left py-2">Total Withdrawn</th>
                    <th className="text-left py-2">Admin</th>
                    <th className="text-left py-2">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users?.map((user) => (
                    <tr key={user._id} className="border-b border-gray-700">
                      <td className="py-2">{user.email}</td>
                      <td className="py-2 font-medium">₦{user.balance.toLocaleString()}</td>
                      <td className="py-2">₦{user.totalDeposited.toLocaleString()}</td>
                      <td className="py-2">₦{user.totalWithdrawn.toLocaleString()}</td>
                      <td className="py-2">
                        {user.isAdmin ? (
                          <span className="px-2 py-1 bg-green-900 text-green-300 rounded text-xs">Admin</span>
                        ) : (
                          <span className="px-2 py-1 bg-gray-600 text-gray-300 rounded text-xs">User</span>
                        )}
                      </td>
                      <td className="py-2">
                        {!user.isAdmin && (
                          <button
                            onClick={() => handleMakeAdmin(user._id)}
                            className="px-2 py-1 bg-blue-600 hover:bg-blue-700 rounded text-xs"
                          >
                            Make Admin
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
        
        {/* Transactions Tab */}
        {activeTab === "transactions" && (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-600">
                  <th className="text-left py-2">Date</th>
                  <th className="text-left py-2">User</th>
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
                    <td className="py-2">{tx.userId}</td>
                    <td className="py-2 capitalize">{tx.type}</td>
                    <td className={`py-2 font-medium ${
                      tx.type === "deposit" || tx.type === "win" ? "text-green-400" : "text-red-400"
                    }`}>
                      ₦{tx.amount.toLocaleString()}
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
        )}
        
        {/* Settings Tab */}
        {activeTab === "settings" && (
          <div className="space-y-4">
            <h3 className="text-lg font-bold">Game Settings</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {gameSettings?.map((setting) => (
                <div key={setting._id} className="bg-gray-700 p-4 rounded-lg">
                  <label className="block text-sm font-medium mb-2">{setting.description}</label>
                  <input
                    type={typeof setting.value === "number" ? "number" : "text"}
                    defaultValue={setting.value.toString()}
                    className="w-full px-3 py-2 bg-gray-600 border border-gray-500 rounded-lg"
                  />
                </div>
              ))}
            </div>
            <button
              onClick={() => toast.info("Settings update functionality coming soon")}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 rounded-lg font-medium"
            >
              Update Settings
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
