"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useStore } from "@/components/store-provider";

export default function Login() {
  const { session } = useStore();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const sb = supabase();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!sb) return;
    const { error } = await sb.auth.signInWithOtp({ email, options: { emailRedirectTo: window.location.origin } });
    if (error) setErr(error.message); else setSent(true);
  }

  return (
    <main className="band"><div className="wrap" style={{ maxWidth: 520 }}>
      <h1>Sign in</h1>
      {!sb && <p className="sub">Accounts aren&apos;t switched on yet. Your careers are saved in this browser for now.</p>}
      {session && <p className="sub">You&apos;re signed in as {session.user.email}.</p>}
      {sb && !session && (sent ? (
        <p className="sub">Check your email for a sign-in link.</p>
      ) : (
        <form className="grid" onSubmit={submit} style={{ marginTop: 20 }}>
          <label className="full">Email <input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          <div className="actions"><button className="btn">Email me a sign-in link</button></div>
          {err && <p className="error full">{err}</p>}
        </form>
      ))}
    </div></main>
  );
}
