"use client";

import { FormEvent, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type User = { id: string; email: string; displayName: string };
type Conversation = { id: string; title: string; updated_at: string };
type Message = { role: "user" | "assistant"; content: string };
const API = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export default function AlphaWorkspace() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [otp, setOtp] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let mounted = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (mounted) setToken(data.session?.access_token ?? "");
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setToken(session?.access_token ?? "");
    });
    return () => { mounted = false; listener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    if (!token) { setUser(null); return; }
    void loadWorkspace(token);
  }, [token]);

  async function api(path: string, init: RequestInit = {}) {
    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (!accessToken) throw new Error("Your session expired. Sign in again.");
    const response = await fetch(API + path, {
      ...init,
      headers: { "content-type": "application/json", authorization: "Bearer " + accessToken, ...init.headers },
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error ?? "Request failed");
    return result;
  }

  async function loadWorkspace(session: string) {
    try {
      const response = await fetch(API + "/v1/me", { headers: { authorization: "Bearer " + session } });
      const me = await response.json();
      if (!response.ok) throw new Error(me.error ?? "Could not load profile");
      const list = await fetch(API + "/v1/conversations", { headers: { authorization: "Bearer " + session } });
      const conversationsResult = await list.json();
      if (!list.ok) throw new Error(conversationsResult.error ?? "Could not load conversations");
      setUser(me.user);
      setConversations(conversationsResult.conversations ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load workspace");
      await supabase.auth.signOut();
    }
  }

  async function submitAuth(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      if (!codeSent) {
        const { error: authError } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: {
            shouldCreateUser: mode === "register",
            ...(mode === "register" ? { data: { display_name: displayName.trim() } } : {}),
          },
        });
        if (authError) throw authError;
        setCodeSent(true);
      } else {
        const { error: verifyError } = await supabase.auth.verifyOtp({ email: email.trim(), token: otp.trim(), type: "email" });
        if (verifyError) throw verifyError;
        setOtp("");
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Could not verify email"); }
    finally { setBusy(false); }
  }

  async function openConversation(id: string) {
    setActiveId(id); setError("");
    try {
      const result = await api("/v1/conversations/" + id + "/messages");
      setMessages(result.messages);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not load conversation"); }
  }

  async function sendMessage(event: FormEvent) {
    event.preventDefault();
    if (!draft.trim() || busy) return;
    const content = draft.trim();
    setDraft(""); setMessages(old => [...old, { role: "user", content }]); setBusy(true); setError("");
    try {
      const result = await api("/v1/chat", { method: "POST", body: JSON.stringify({ conversationId: activeId || undefined, message: content }) });
      setActiveId(result.conversationId); setMessages(old => [...old, result.message]);
      const list = await api("/v1/conversations");
      setConversations(list.conversations);
    } catch (err) {
      setMessages(old => old.filter((m, i) => !(i === old.length - 1 && m.role === "user" && m.content === content)));
      setDraft(content); setError(err instanceof Error ? err.message : "Message failed");
    } finally { setBusy(false); }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setUser(null); setMessages([]); setConversations([]); setActiveId(""); setCodeSent(false); setOtp("");
  }

  if (!token || !user) return (
    <main className="auth-shell">
      <a className="brand" href="/"><span className="brand-mark">A</span> ALPHA<span className="brand-muted">AI</span></a>
      <section className="auth-card">
        <p className="eyebrow">YOUR INTELLIGENCE WORKSPACE</p>
        <h1>{codeSent ? "Check your inbox." : mode === "register" ? "Create your account." : "Welcome back."}</h1>
        <p className="auth-copy">{codeSent ? "Enter the 6-digit verification code sent to " + email : "Sign in securely with a one-time email code. No password required."}</p>
        <form onSubmit={submitAuth} className="auth-form">
          {!codeSent && mode === "register" && <label>Display name<input value={displayName} onChange={e => setDisplayName(e.target.value)} minLength={2} maxLength={60} required autoComplete="name" /></label>}
          <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" disabled={codeSent} /></label>
          {codeSent && <label>6-digit code<input value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required autoFocus /></label>}
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? "Please wait…" : codeSent ? "Verify code" : "Send verification code"}</button>
        </form>
        {codeSent && <button className="switch" onClick={() => { setCodeSent(false); setOtp(""); setError(""); }}>Change email address</button>}
        <button className="switch" onClick={() => { setMode(mode === "register" ? "login" : "register"); setCodeSent(false); setOtp(""); setError(""); }}>{mode === "register" ? "Already have an account? Sign in" : "New to ALPHA? Create an account"}</button>
      </section>
      <p className="auth-foot">ALPHA AI · Secure email OTP</p>
    </main>
  );

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/"><span className="brand-mark">A</span> ALPHA<span className="brand-muted">AI</span></a>
        <button className="new-chat" onClick={() => { setActiveId(""); setMessages([]); setError(""); }}>＋ New conversation</button>
        <p className="side-label">RECENT WORK</p>
        <div className="conversation-list">{conversations.map(c => <button key={c.id} className={activeId === c.id ? "conversation active" : "conversation"} onClick={() => void openConversation(c.id)}>{c.title}</button>)}</div>
        <div className="account"><span className="avatar">{user.displayName.slice(0,1).toUpperCase()}</span><span>{user.displayName}<small>{user.email}</small></span><button onClick={() => void signOut()} aria-label="Sign out">↗</button></div>
      </aside>
      <section className="chat-area">
        <header className="chat-top"><span>ALPHA CORE</span><span className="online-dot">● <small>WORKSPACE</small></span></header>
        <div className="chat-content">
          {messages.length === 0 ? <div className="welcome"><p className="eyebrow">INTELLIGENCE, READY TO WORK</p><h1>What are we<br /><em>building today?</em></h1><p>Ask a question, explore an idea, or start planning a project.</p><div className="starter-grid"><button onClick={() => setDraft("Help me research and compare an important topic.")}>⌕ <b>Research</b><small>Explore a topic</small></button><button onClick={() => setDraft("Help me write a clear, professional document.")}>✧ <b>Create</b><small>Make something useful</small></button><button onClick={() => setDraft("Help me plan and build a software project.")}>⌘ <b>Build</b><small>Develop an idea</small></button></div></div> :
            <div className="messages">{messages.map((m,i) => <article className={"message " + m.role} key={i}><span>{m.role === "user" ? user.displayName : "ALPHA"}</span><p>{m.content}</p></article>)}{busy && <div className="thinking"><i/> ALPHA is thinking…</div>}</div>}
          {error && <p className="error chat-error">{error}</p>}
        </div>
        <form className="composer" onSubmit={sendMessage}><textarea value={draft} onChange={e => setDraft(e.target.value)} placeholder="Message ALPHA…" rows={2} /><button className="send" disabled={busy || !draft.trim()} aria-label="Send message">↑</button><small>ALPHA can make mistakes. Verify important information.</small></form>
      </section>
    </main>
  );
}
