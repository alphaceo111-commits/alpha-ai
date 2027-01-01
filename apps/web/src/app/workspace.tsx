"use client";

import { FormEvent, useEffect, useState } from "react";

type User = { id: string; email: string; displayName: string };
type Conversation = { id: string; title: string; updated_at: string };
type Message = { role: "user" | "assistant"; content: string };

const API = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export default function AlphaWorkspace() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"login" | "register">("register");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const saved = sessionStorage.getItem("alpha-session");
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    if (!token) return;
    sessionStorage.setItem("alpha-session", token);
    void loadWorkspace(token);
  }, [token]);

  async function api(path: string, init: RequestInit = {}, auth = token) {
    const response = await fetch(API + path, {
      ...init,
      headers: { "content-type": "application/json", ...(auth ? { authorization: "Bearer " + auth } : {}), ...init.headers },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error ?? "Request failed");
    return data;
  }

  async function loadWorkspace(session: string) {
    try {
      const [me, list] = await Promise.all([
        api("/v1/me", {}, session),
        api("/v1/conversations", {}, session),
      ]);
      setUser(me.user);
      setConversations(list.conversations);
    } catch {
      sessionStorage.removeItem("alpha-session");
      setToken("");
      setUser(null);
    }
  }

  async function submitAuth(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    try {
      const body = mode === "register" ? { email, password, displayName } : { email, password };
      const result = await api("/v1/auth/" + mode, { method: "POST", body: JSON.stringify(body) }, "");
      setUser(result.user); setToken(result.token); setPassword("");
    } catch (err) { setError(err instanceof Error ? err.message : "Could not sign in"); }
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
      setActiveId(result.conversationId);
      setMessages(old => [...old, result.message]);
      const list = await api("/v1/conversations");
      setConversations(list.conversations);
    } catch (err) {
      setMessages(old => old.filter((m, i) => !(i === old.length - 1 && m.role === "user" && m.content === content)));
      setDraft(content);
      setError(err instanceof Error ? err.message : "Message failed");
    } finally { setBusy(false); }
  }

  function signOut() {
    sessionStorage.removeItem("alpha-session"); setToken(""); setUser(null); setMessages([]); setConversations([]); setActiveId("");
  }

  if (!token || !user) return (
    <main className="auth-shell">
      <a className="brand" href="/"><span className="brand-mark">A</span> ALPHA<span className="brand-muted">AI</span></a>
      <section className="auth-card">
        <p className="eyebrow">YOUR INTELLIGENCE WORKSPACE</p>
        <h1>{mode === "register" ? "Create your account." : "Welcome back."}</h1>
        <p className="auth-copy">One workspace for research, creation, development, and more.</p>
        <form onSubmit={submitAuth} className="auth-form">
          {mode === "register" && <label>Display name<input value={displayName} onChange={e => setDisplayName(e.target.value)} minLength={2} maxLength={60} required autoComplete="name" /></label>}
          <label>Email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" /></label>
          <label>Password<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={mode === "register" ? 12 : 1} required autoComplete={mode === "register" ? "new-password" : "current-password"} /></label>
          {mode === "register" && <p className="field-hint">Use at least 12 characters.</p>}
          {error && <p className="error">{error}</p>}
          <button className="primary" disabled={busy}>{busy ? "Please wait…" : mode === "register" ? "Create account" : "Sign in"}</button>
        </form>
        <button className="switch" onClick={() => { setMode(mode === "register" ? "login" : "register"); setError(""); }}>{mode === "register" ? "Already have an account? Sign in" : "New to ALPHA? Create an account"}</button>
      </section>
      <p className="auth-foot">ALPHA AI · Early foundation build</p>
    </main>
  );

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <a className="brand" href="/"><span className="brand-mark">A</span> ALPHA<span className="brand-muted">AI</span></a>
        <button className="new-chat" onClick={() => { setActiveId(""); setMessages([]); setError(""); }}>＋ New conversation</button>
        <p className="side-label">RECENT WORK</p>
        <div className="conversation-list">{conversations.map(c => <button key={c.id} className={activeId === c.id ? "conversation active" : "conversation"} onClick={() => void openConversation(c.id)}>{c.title}</button>)}</div>
        <div className="account"><span className="avatar">{user.displayName.slice(0,1).toUpperCase()}</span><span>{user.displayName}<small>{user.email}</small></span><button onClick={signOut} aria-label="Sign out">↗</button></div>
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
