"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, Building2, CalendarClock, CircleDollarSign, Loader2, Plus, RefreshCw, Save, ShieldAlert } from "lucide-react";

type Plan = { id:string; code:string; name:string; description:string|null; priceMonthly:string; priceYearly:string; limits:Record<string,number>; features:Record<string,boolean>; active:boolean };
type Tenant = { id:string; name:string; slug:string; status:string; planId:string|null; planName:string|null; priceMonthly:string|null; priceYearly:string|null; trialEndsAt:string|null; currentPeriodEnd:string|null; createdAt:string };
type Data = { plans:Plan[]; tenants:Tenant[] };
const money=(n:string|number|null)=>new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(Number(n??0));
const input:React.CSSProperties={height:40,border:"1px solid #f0e7eb",borderRadius:9,padding:"0 11px",width:"100%",background:"#fff",color:"#28212a",font:"inherit"};
const label:React.CSSProperties={display:"block",fontSize:10,fontWeight:800,color:"#8b8089",marginBottom:6};
const emptyPlan={name:"",code:"",description:"",priceMonthly:"",priceYearly:"",active:true,limits:{branches:1,staff:5,customers:500},features:{appointments:true,pointOfSale:true,inventory:false,reports:true,publicBooking:true}};
export function PlatformWorkspace(){
 const [data,setData]=useState<Data>({plans:[],tenants:[]}); const [loading,setLoading]=useState(true); const [error,setError]=useState(""); const [notice,setNotice]=useState("");
 const [plan,setPlan]=useState<any>(emptyPlan); const [editing,setEditing]=useState<string|null>(null);
 const [assign,setAssign]=useState({tenantId:"",planId:"",billing:"monthly",status:"active"});
 const load=useCallback(async()=>{setLoading(true);setError("");try{const r=await fetch("/api/platform/subscriptions",{cache:"no-store"});const j=await r.json();if(!r.ok)throw new Error(j.error||"Unable to load subscriptions.");setData(j); }catch(e){setError(e instanceof Error?e.message:"Unable to load subscriptions.");}finally{setLoading(false);}},[]);
 useEffect(()=>{void load();},[load]);
 async function submit(body:Record<string,unknown>){setError("");setNotice("");const r=await fetch("/api/platform/subscriptions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});const j=await r.json();if(!r.ok){setError(j.error||"Action failed.");return false;}setNotice("Changes saved successfully.");await load();return true;}
 function edit(p:Plan){setEditing(p.id);setPlan({...p,priceMonthly:p.priceMonthly,priceYearly:p.priceYearly,limits:p.limits??{},features:p.features??{}});}
 const active=data.tenants.filter(t=>t.status==="active").length, trials=data.tenants.filter(t=>t.status==="trial").length;
 return <main className="content">
  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:14,flexWrap:"wrap",marginBottom:22}}><div><div className="eyebrow">PLATFORM CONTROL PLANE</div><h1 style={{fontSize:25,fontWeight:800,margin:"6px 0"}}>Subscriptions & plans</h1><span className="muted">Create pricing plans, assign salon subscriptions and control tenant access.</span></div><button className="btn" onClick={()=>void load()}><RefreshCw size={15}/> Refresh</button></div>
  {error&&<div className="card" style={{padding:12,color:"#b42352",marginBottom:12}}>{error}</div>}{notice&&<div className="card" style={{padding:12,color:"#18794e",marginBottom:12}}>{notice}</div>}
  <section style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(170px,1fr))",gap:13}}>
   {[["Total salons",data.tenants.length,Building2],["Active subscriptions",active,BadgeCheck],["Trials",trials,CalendarClock],["Monthly plan value",data.tenants.filter(t=>t.status==="active").reduce((n,t)=>n+Number(t.priceMonthly??0),0),CircleDollarSign]].map(([title,value,Icon]:any)=><div className="card stat" key={title}><Icon size={17} color="#d52d6b"/><small className="muted" style={{display:"block",marginTop:12}}>{title}</small><div className="value">{title==="Monthly plan value"?money(value):value}</div></div>)}
  </section>
  <section className="card" style={{marginTop:17,padding:18}}>
   <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}><div><b className="title">Plan catalogue</b><p className="muted" style={{margin:"5px 0 0"}}>Monthly and annual pricing, usage limits and feature entitlements.</p></div><button className="btn primary" onClick={()=>{setEditing(null);setPlan(emptyPlan);}}><Plus size={15}/> New plan</button></div>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(210px,1fr))",gap:12,marginTop:16}}>
    {data.plans.map(p=><div key={p.id} style={{border:"1px solid #f0e7eb",borderRadius:13,padding:14,opacity:p.active?1:.62}}><div style={{display:"flex",justifyContent:"space-between",gap:8}}><b>{p.name}</b><span className="pill">{p.active?"ACTIVE":"INACTIVE"}</span></div><div style={{fontSize:22,fontWeight:800,marginTop:12}}>{money(p.priceMonthly)}<small className="muted" style={{fontSize:10}}>/mo</small></div><small className="muted">{money(p.priceYearly)} / year · {p.code}</small><p className="muted" style={{minHeight:30}}>{p.description||"No description added."}</p><div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{Object.entries(p.limits??{}).map(([k,v])=><span className="pill" key={k}>{k}: {v}</span>)}</div><button className="btn" style={{marginTop:12,width:"100%",justifyContent:"center"}} onClick={()=>edit(p)}>Edit plan</button></div>)}
    {!data.plans.length&&!loading&&<p className="muted">No plans created yet. Add your first plan to begin assigning subscriptions.</p>}
   </div>
   {(editing!==null||Object.keys(plan).length>0)&&<div style={{borderTop:"1px solid #f0e7eb",marginTop:18,paddingTop:17}}><b>{editing?"Edit plan":"Create plan"}</b><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10,marginTop:12}}>
    {(["name","code","priceMonthly","priceYearly","description"] as const).map(k=><label key={k}><span style={label}>{({name:"PLAN NAME",code:"PLAN CODE",priceMonthly:"MONTHLY PRICE (INR)",priceYearly:"YEARLY PRICE (INR)",description:"DESCRIPTION"} as any)[k]}</span><input style={input} value={plan[k]??""} onChange={e=>setPlan((v:any)=>({...v,[k]:e.target.value}))} placeholder={k==="code"?"starter":""}/></label>)}
   </div><label style={{display:"flex",gap:8,alignItems:"center",marginTop:12}}><input type="checkbox" checked={plan.active!==false} onChange={e=>setPlan((v:any)=>({...v,active:e.target.checked}))}/> Plan available for new subscriptions</label><div style={{display:"flex",gap:8,marginTop:13}}><button className="btn primary" onClick={async()=>{if(await submit({action:"save_plan",...plan,id:editing??undefined})) {setEditing(null);setPlan(emptyPlan);}}}><Save size={15}/> Save plan</button><button className="btn" onClick={()=>{setEditing(null);setPlan(emptyPlan);}}>Cancel</button></div></div>}
  </section>
  <section className="card" style={{marginTop:17,padding:18}}>
   <b className="title">Assign / update subscription</b><p className="muted" style={{margin:"5px 0 15px"}}>Apply a plan and billing cycle, start a trial, or change a tenant’s access status.</p>
   <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(180px,1fr))",gap:10}}>
    <label><span style={label}>SALON TENANT</span><select style={input} value={assign.tenantId} onChange={e=>setAssign(v=>({...v,tenantId:e.target.value}))}><option value="">Select salon</option>{data.tenants.map(t=><option key={t.id} value={t.id}>{t.name} · {t.slug}</option>)}</select></label>
    <label><span style={label}>PLAN</span><select style={input} value={assign.planId} onChange={e=>setAssign(v=>({...v,planId:e.target.value}))}><option value="">Select plan</option>{data.plans.filter(p=>p.active).map(p=><option key={p.id} value={p.id}>{p.name} · {money(p.priceMonthly)}/mo</option>)}</select></label>
    <label><span style={label}>BILLING CYCLE</span><select style={input} value={assign.billing} onChange={e=>setAssign(v=>({...v,billing:e.target.value}))}><option value="monthly">Monthly</option><option value="yearly">Yearly</option></select></label>
    <label><span style={label}>SUBSCRIPTION STATUS</span><select style={input} value={assign.status} onChange={e=>setAssign(v=>({...v,status:e.target.value}))}>{["trial","active","past_due","suspended","cancelled"].map(s=><option key={s} value={s}>{s.replace("_"," ").toUpperCase()}</option>)}</select></label>
   </div><button className="btn primary" style={{marginTop:13}} disabled={!assign.tenantId||!assign.planId} onClick={()=>void submit({action:"assign_subscription",...assign})}><Save size={15}/> Apply subscription</button>
  </section>
  <section className="card" style={{marginTop:17}}><div style={{padding:18}}><b className="title">Salon subscriptions</b><p className="muted" style={{margin:"5px 0 0"}}>Live tenant and subscription records from PostgreSQL.</p></div><div className="tablewrap"><table><thead><tr>{["SALON","TENANT URL","PLAN","STATUS","TRIAL ENDS","CURRENT PERIOD END"].map(x=><th key={x}>{x}</th>)}</tr></thead><tbody>{data.tenants.map(t=><tr key={t.id}><td><b>{t.name}</b></td><td>{t.slug}.saloon.com</td><td>{t.planName||"Unassigned"}</td><td><span className="pill">{t.status.replace("_"," ").toUpperCase()}</span></td><td>{t.trialEndsAt?new Date(t.trialEndsAt).toLocaleDateString():"—"}</td><td>{t.currentPeriodEnd?new Date(t.currentPeriodEnd).toLocaleDateString():"—"}</td></tr>)}{!data.tenants.length&&!loading&&<tr><td colSpan={6}>No salons found.</td></tr>}</tbody></table></div></section>
  {loading&&<p className="muted" style={{marginTop:12}}><Loader2 size={14} style={{display:"inline",verticalAlign:"middle"}}/> Loading platform records…</p>}
  <p className="muted" style={{fontSize:10,marginTop:12}}><ShieldAlert size={12} style={{display:"inline",verticalAlign:"middle"}}/> Subscription changes are audit logged. Payment gateway collection and automated renewal are not enabled in this phase.</p>
 </main>;
}
