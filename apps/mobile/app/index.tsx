import { useEffect, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { supabase } from "../lib/supabase";

const API = process.env.EXPO_PUBLIC_API_BASE_URL ?? "http://localhost:4000";
type Message = { role: "user" | "assistant"; content: string };
type User = { id: string; email: string; displayName: string };

export default function HomeScreen() {
  const [token, setToken] = useState("");
  const [user, setUser] = useState<User | null>(null);
  const [mode, setMode] = useState<"register" | "login">("register");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [conversationId, setConversationId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setToken(data.session?.access_token ?? ""));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => setToken(session?.access_token ?? ""));
    return () => listener.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!token) { setUser(null); return; }
    void fetch(API + "/v1/me", { headers: { authorization: "Bearer " + token } })
      .then(async response => { const data = await response.json(); if (!response.ok) throw new Error(data.error ?? "Session expired"); return data; })
      .then(data => setUser(data.user))
      .catch(async err => { setError(err instanceof Error ? err.message : "Could not load profile"); await supabase.auth.signOut(); });
  }, [token]);

  async function request(path: string, body?: unknown) {
    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (!accessToken) throw new Error("Your session expired. Sign in again.");
    const response = await fetch(API + path, {
      method: body ? "POST" : "GET",
      headers: { "content-type": "application/json", authorization: "Bearer " + accessToken },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error ?? "Request failed");
    return result;
  }

  async function authenticate() {
    setBusy(true); setError("");
    try {
      if (!codeSent) {
        const { error: authError } = await supabase.auth.signInWithOtp({
          email: email.trim(),
          options: { shouldCreateUser: mode === "register", ...(mode === "register" ? { data: { display_name: name.trim() } } : {}) },
        });
        if (authError) throw authError;
        setCodeSent(true);
      } else {
        const { error: verifyError } = await supabase.auth.verifyOtp({ email: email.trim(), token: otp.trim(), type: "email" });
        if (verifyError) throw verifyError;
        setOtp("");
      }
    } catch (e) { setError(e instanceof Error ? e.message : "Could not verify email"); }
    finally { setBusy(false); }
  }

  async function send() {
    if (!draft.trim() || busy) return;
    const content = draft.trim();
    setDraft(""); setMessages(old => [...old, { role: "user", content }]); setBusy(true); setError("");
    try {
      const result = await request("/v1/chat", { conversationId: conversationId || undefined, message: content });
      setConversationId(result.conversationId); setMessages(old => [...old, result.message]);
    } catch (e) { setDraft(content); setError(e instanceof Error ? e.message : "Message failed"); }
    finally { setBusy(false); }
  }
  async function signOut() {
    await supabase.auth.signOut();
    setUser(null); setMessages([]); setConversationId(""); setCodeSent(false); setOtp("");
  }

  if (!user) return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.auth}>
        <Text style={styles.brand}>A <Text style={styles.brandWhite}>ALPHA AI</Text></Text>
        <Text style={styles.eyebrow}>YOUR INTELLIGENCE WORKSPACE</Text>
        <Text style={styles.title}>{codeSent ? "Check your inbox." : mode === "register" ? "Create your account." : "Welcome back."}</Text>
        <Text style={styles.muted}>{codeSent ? "Enter the 6-digit code sent to " + email : "Sign in securely with a one-time email code. No password required."}</Text>
        {!codeSent && mode === "register" && <TextInput accessibilityLabel="Display name" placeholder="Display name" placeholderTextColor="#758197" value={name} onChangeText={setName} style={styles.input} />}
        <TextInput accessibilityLabel="Email" placeholder="Email" placeholderTextColor="#758197" autoCapitalize="none" keyboardType="email-address" value={email} onChangeText={setEmail} editable={!codeSent} style={styles.input} />
        {codeSent && <TextInput accessibilityLabel="6-digit verification code" placeholder="6-digit code" placeholderTextColor="#758197" keyboardType="number-pad" autoComplete="one-time-code" value={otp} onChangeText={value => setOtp(value.replace(/\D/g, "").slice(0, 6))} maxLength={6} style={styles.input} />}
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Pressable style={styles.primary} disabled={busy || (codeSent && otp.length !== 6)} onPress={() => void authenticate()}><Text style={styles.primaryText}>{busy ? "Please wait…" : codeSent ? "Verify code" : "Send verification code"}</Text></Pressable>
        {codeSent && <Pressable onPress={() => { setCodeSent(false); setOtp(""); }}><Text style={styles.switch}>Change email address</Text></Pressable>}
        <Pressable onPress={() => { setMode(mode === "register" ? "login" : "register"); setCodeSent(false); setOtp(""); setError(""); }}><Text style={styles.switch}>{mode === "register" ? "Already registered? Sign in" : "Create a new account"}</Text></Pressable>
      </View>
    </SafeAreaView>
  );

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <View style={styles.header}><Text style={styles.brand}>A <Text style={styles.brandWhite}>ALPHA AI</Text></Text><Pressable onPress={() => void signOut()}><Text style={styles.switch}>Sign out</Text></Pressable></View>
        <ScrollView contentContainerStyle={styles.chat}>
          {messages.length === 0 ? <View style={styles.welcome}><Text style={styles.eyebrow}>INTELLIGENCE, READY TO WORK</Text><Text style={styles.title}>What are we{"\n"}<Text style={styles.accent}>building today?</Text></Text><Text style={styles.muted}>Welcome, {user.displayName}. Ask a question or start exploring an idea.</Text></View> : messages.map((m,i) => <View key={i} style={[styles.bubble,m.role === "user" ? styles.userBubble : styles.aiBubble]}><Text style={styles.role}>{m.role === "user" ? "YOU" : "ALPHA"}</Text><Text style={styles.message}>{m.content}</Text></View>)}
          {busy && <ActivityIndicator color="#7be5df" />}
          {!!error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>
        <View style={styles.composer}><TextInput accessibilityLabel="Message ALPHA" placeholder="Message ALPHA…" placeholderTextColor="#758197" multiline value={draft} onChangeText={setDraft} style={styles.draft}/><Pressable style={styles.send} disabled={busy || !draft.trim()} onPress={() => void send()}><Text style={styles.sendText}>↑</Text></Pressable></View>
        <Text style={styles.disclaimer}>ALPHA can make mistakes. Verify important information.</Text>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe:{flex:1,backgroundColor:"#080b12"},flex:{flex:1},auth:{flex:1,justifyContent:"center",padding:26},brand:{color:"#7be5df",fontSize:19,fontWeight:"800",letterSpacing:2,marginBottom:44},brandWhite:{color:"#f2f5fb"},eyebrow:{color:"#7be5df",fontSize:10,letterSpacing:2,marginBottom:15},title:{color:"#f2f5fb",fontSize:39,lineHeight:45,fontWeight:"800",letterSpacing:-1.5,marginBottom:24},accent:{color:"#8ba8ff"},muted:{color:"#929bad",fontSize:14,lineHeight:22,marginBottom:16},input:{backgroundColor:"#101725",borderWidth:1,borderColor:"#30394b",borderRadius:10,color:"#f2f5fb",padding:15,marginBottom:12},primary:{backgroundColor:"#8ba8ff",borderRadius:10,padding:15,alignItems:"center",marginTop:8},primaryText:{color:"#07101c",fontWeight:"800"},switch:{color:"#8ba8ff",fontSize:12,textAlign:"center",marginTop:20},error:{color:"#ff9a9a",fontSize:12,marginVertical:10},header:{height:58,paddingHorizontal:18,borderBottomWidth:1,borderBottomColor:"#242c3b",flexDirection:"row",alignItems:"center",justifyContent:"space-between"},chat:{padding:18,gap:15,flexGrow:1,justifyContent:"center"},welcome:{paddingVertical:35},bubble:{padding:14,borderRadius:12,borderWidth:1,maxWidth:"92%"},userBubble:{alignSelf:"flex-end",backgroundColor:"#18233a",borderColor:"#2b3b5a"},aiBubble:{alignSelf:"flex-start",backgroundColor:"#101725",borderColor:"#242c3b"},role:{color:"#7be5df",fontSize:10,letterSpacing:1.5,marginBottom:7},message:{color:"#e7edf8",fontSize:14,lineHeight:22},composer:{margin:14,padding:10,borderWidth:1,borderColor:"#30394b",borderRadius:12,backgroundColor:"#101725",flexDirection:"row",alignItems:"flex-end"},draft:{flex:1,minHeight:42,maxHeight:120,color:"#f2f5fb",padding:8},send:{width:38,height:38,borderRadius:9,backgroundColor:"#8ba8ff",alignItems:"center",justifyContent:"center"},sendText:{fontSize:23,color:"#07101c"},disclaimer:{color:"#68758a",fontSize:9,textAlign:"center",marginBottom:8}
});
