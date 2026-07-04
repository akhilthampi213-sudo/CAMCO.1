import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { formatApiErrorDetail } from "@/lib/api";
import { motion } from "framer-motion";
import Orb from "@/components/Orb";

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      nav("/");
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grain min-h-screen flex items-center justify-center px-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#00A3FF]/5 via-transparent to-[#D500F9]/5 pointer-events-none" />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="glass-strong w-full max-w-md p-10 relative z-10"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="scale-75 -mt-8 -mb-4">
            <Orb state="idle" size={140} />
          </div>
          <h1 className="font-heading text-4xl font-light tracking-tighter mt-2">CAMCO</h1>
          <p className="text-xs uppercase tracking-[0.3em] font-mono text-[#8A8D98] mt-2">
            Welcome back
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98]">Email</label>
            <input
              data-testid="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-3 outline-none focus:border-[#00A3FF]/60 transition"
            />
          </div>
          <div>
            <label className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98]">Password</label>
            <input
              data-testid="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-3 outline-none focus:border-[#00A3FF]/60 transition"
            />
          </div>
          {error && (
            <div data-testid="login-error" className="text-sm text-[#FF1744]">{error}</div>
          )}
          <button
            data-testid="login-submit"
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-white text-black font-medium hover:bg-white/90 transition active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? "Signing in…" : "Sign In"}
          </button>
        </form>
        <p className="mt-6 text-sm text-[#8A8D98] text-center">
          New here?{" "}
          <Link to="/register" data-testid="link-register" className="text-[#00A3FF] hover:underline">
            Create an account
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
