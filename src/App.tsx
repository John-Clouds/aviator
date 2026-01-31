import { Authenticated, Unauthenticated, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";
import { SignInForm } from "./SignInForm";
import { SignOutButton } from "./SignOutButton";
import { Toaster } from "sonner";
import { GameInterface } from "./components/GameInterface";
import { AdminDashboard } from "./components/AdminDashboard";
import { UserProfile } from "./components/UserProfile";
import { useState } from "react";

export default function App() {
  const [currentView, setCurrentView] = useState<"game" | "profile" | "admin">("game");
  const user = useQuery(api.users.getCurrentUser);

  return (
    <div className="min-h-screen flex flex-col bg-gray-900 text-white">
      <header className="sticky top-0 z-10 bg-gray-800/90 backdrop-blur-sm h-16 flex justify-between items-center border-b border-gray-700 shadow-sm px-4">
        <div className="flex items-center gap-4">
          <h2 className="text-xl font-bold text-blue-400">AviatorX Casino</h2>
          <Authenticated>
            <nav className="flex gap-4">
              <button
                onClick={() => setCurrentView("game")}
                className={`px-3 py-1 rounded ${currentView === "game" ? "bg-blue-600" : "hover:bg-gray-700"}`}
              >
                Game
              </button>
              <button
                onClick={() => setCurrentView("profile")}
                className={`px-3 py-1 rounded ${currentView === "profile" ? "bg-blue-600" : "hover:bg-gray-700"}`}
              >
                Profile
              </button>
              {user?.isAdmin && (
                <button
                  onClick={() => setCurrentView("admin")}
                  className={`px-3 py-1 rounded ${currentView === "admin" ? "bg-blue-600" : "hover:bg-gray-700"}`}
                >
                  Admin
                </button>
              )}
            </nav>
          </Authenticated>
        </div>
        <div className="flex items-center gap-4">
          <Authenticated>
            <div className="text-sm">
              Balance: ₦{user?.balance?.toLocaleString() || "0"}
            </div>
          </Authenticated>
          <SignOutButton />
        </div>
      </header>

      <main className="flex-1 p-4">
        <Unauthenticated>
          <div className="flex items-center justify-center min-h-[60vh]">
            <div className="w-full max-w-md">
              <div className="text-center mb-8">
                <h1 className="text-4xl font-bold text-blue-400 mb-4">Welcome to AviatorX</h1>
                <p className="text-gray-300">The ultimate multiplier game experience</p>
              </div>
              <SignInForm />
            </div>
          </div>
        </Unauthenticated>

        <Authenticated>
          {currentView === "game" && <GameInterface />}
          {currentView === "profile" && <UserProfile />}
          {currentView === "admin" && user?.isAdmin && <AdminDashboard />}
        </Authenticated>
      </main>
      
      <Toaster />
    </div>
  );
}
