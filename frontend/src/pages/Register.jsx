import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { formatApiErrorDetail } from "@/lib/api";
import { motion } from "framer-motion";
import Orb from "@/components/Orb";

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await register(name, email, password);
      nav("/");
    } catch (err) {
      setError(formatApiErrorDetail(err.response?.data?.detail) || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grain min-h-screen flex items-center justify-center px-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-gradient-to-br from-[#00E676]/5 via-transparent to-[#00A3FF]/5 pointer-events-none" />
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="glass-strong w-full max-w-md p-10 relative z-10"
      >
        <div className="flex flex-col items-center mb-8">
          <div className="scale-75 -mt-8 -mb-4">
            <Orb state="listening" size={140} />
          </div>
          <h1 className="font-heading text-4xl font-light tracking-tighter mt-2">Meet CAMCO</h1>
          <p className="text-xs uppercase tracking-[0.3em] font-mono text-[#8A8D98] mt-2">
            Your new companion
          </p>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98]">Name</label>
            <input
              data-testid="register-name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-2 w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-3 outline-none focus:border-[#00E676]/60 transition"
            />
          </div>
          <div>
            <label className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98]">Email</label>
            <input
              data-testid="register-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-3 outline-none focus:border-[#00E676]/60 transition"
            />
          </div>
          <div>
            <label className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98]">Password</label>
            <input
              data-testid="register-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-3 outline-none focus:border-[#00E676]/60 transition"
            />
          </div>
          {error && <div data-testid="register-error" className="text-sm text-[#FF1744]">{error}</div>}
          <button
            data-testid="register-submit"
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-white text-black font-medium hover:bg-white/90 transition active:scale-[0.98] disabled:opacity-60"
          >
            {loading ? "Creating…" : "Create Account"}
          </button>
        </form>
        <p className="mt-6 text-sm text-[#8A8D98] text-center">
          Already have an account?{" "}
          <Link to="/login" data-testid="link-login" className="text-[#00E676] hover:underline">
            Sign in
          </Link>
        </p>
      </motion.div>
    </div>
  );
}
