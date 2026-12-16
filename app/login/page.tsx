"use client";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Scissors, LoaderCircle } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [email,setEmail] = useState("");
  const [password,setPassword] = useState("");
  const [error,setError] = useState("");
  const [busy,setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password})});
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Sign in failed.");
      router.replace(data.redirectTo ?? "/"); router.refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Unable to sign in."); }
    finally { setBusy(false); }
  }
  return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#fff7fa"}}>
    <form onSubmit={submit} style={{width:"100%",maxWidth:420,background:"white",border:"1px solid #f1dce5",borderRadius:22,padding:32,boxShadow:"0 20px 60px #61223a12"}}>
      <div style={{display:"flex",alignItems:"center",gap:10,color:"#d52d6b",fontWeight:850,fontSize:22}}><Scissors/> saloonOS</div>
      <h1 style={{fontSize:27,fontWeight:800,margin:"28px 0 6px",color:"#251b21"}}>Welcome back</h1>
      <p style={{color:"#83747c",marginBottom:24}}>Sign in to your salon workspace.</p>
      <label style={{display:"block",fontWeight:650,fontSize:13,marginBottom:7}}>Email address</label>
      <input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} style={field} placeholder="you@salon.com"/>
      <label style={{display:"block",fontWeight:650,fontSize:13,margin:"17px 0 7px"}}>Password</label>
      <input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} style={field} placeholder="Your password"/>
      {error && <p role="alert" style={{color:"#bd244f",fontSize:13,marginTop:12}}>{error}</p>}
      <button disabled={busy} style={{width:"100%",border:0,borderRadius:11,padding:14,marginTop:22,background:"#d52d6b",color:"white",fontWeight:750,cursor:"pointer",display:"flex",justifyContent:"center",gap:8}}>{busy&&<LoaderCircle size={17} className="animate-spin"/>}Sign in</button>
      <p style={{fontSize:11,color:"#93858c",marginTop:18,lineHeight:1.6}}>Access is invitation-only. Ask your platform administrator to provision your account.</p>
    </form>
  </main>;
}
const field: React.CSSProperties = { width:"100%",boxSizing:"border-box",border:"1px solid #e8dce2",borderRadius:10,padding:"13px 14px",font:"inherit",outlineColor:"#d52d6b" };
