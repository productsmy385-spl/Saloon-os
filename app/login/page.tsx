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
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch("/api/auth/login",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({email,password}),cache:"no-store",credentials:"same-origin",signal:controller.signal});
      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.includes("application/json")) throw new Error(response.status>=500 ? "The sign-in service is temporarily unavailable. Check the deployment logs and database connection." : "Unexpected response from the sign-in service.");
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "Sign in failed.");
      router.replace(data.redirectTo ?? "/"); router.refresh();
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError") setError("Sign-in timed out. The server may be waking up or unable to reach its database. Please try again.");
      else if (e instanceof TypeError) setError("Cannot reach SaloonOS sign-in API. Confirm the latest deployment is live and /api/health is responding.");
      else setError(e instanceof Error ? e.message : "Unable to sign in.");
    } finally { clearTimeout(timeout); setBusy(false); }
  }
  return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#fff7fa"}}>
    <form onSubmit={submit} style={{width:"100%",maxWidth:470,background:"white",border:"1px solid #f1dce5",borderRadius:22,padding:36,boxShadow:"0 20px 60px #61223a12"}}>
      <div style={{display:"flex",alignItems:"center",gap:10,color:"#d52d6b",fontWeight:850,fontSize:22}}><Scissors/> saloonOS</div>
      <h1 style={{fontSize:30,fontWeight:800,margin:"30px 0 6px",color:"#251b21"}}>Welcome back</h1>
      <p style={{color:"#83747c",marginBottom:28}}>Sign in to your salon workspace.</p>
      <label style={{display:"block",fontWeight:650,fontSize:13,marginBottom:7}}>Email address</label>
      <input required type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} style={field} placeholder="you@salon.com"/>
      <label style={{display:"block",fontWeight:650,fontSize:13,margin:"19px 0 7px"}}>Password</label>
      <input required type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} style={field} placeholder="Your password"/>
      {error && <p role="alert" style={{color:"#bd244f",fontSize:13,marginTop:13,lineHeight:1.55}}>{error}</p>}
      <button disabled={busy} style={{width:"100%",border:0,borderRadius:11,padding:15,marginTop:24,background:busy?"#cf7b9c":"#d52d6b",color:"white",fontWeight:750,cursor:busy?"wait":"pointer",display:"flex",justifyContent:"center",gap:8,alignItems:"center"}}>{busy&&<LoaderCircle size={17} className="animate-spin"/>}{busy?"Signing in…":"Sign in"}</button>
      <p style={{fontSize:11,color:"#93858c",marginTop:19,lineHeight:1.6}}>Access is invitation-only. Ask your platform administrator to provision your account.</p>
    </form>
  </main>;
}
const field: React.CSSProperties = { width:"100%",boxSizing:"border-box",border:"1px solid #e8dce2",borderRadius:10,padding:"14px 15px",font:"inherit",outlineColor:"#d52d6b" };
