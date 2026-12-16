import net from "node:net";
import os from "node:os";
import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

const base=(process.env.SALOONOS_URL??"").replace(/\/$/,"");
const token=process.env.PRINT_AGENT_TOKEN??"";
const branchId=process.env.PRINT_AGENT_BRANCH_ID??"";
const poll=Math.max(500,Number(process.env.POLL_INTERVAL_MS??1500));
const type=(process.env.PRINTER_TYPE??"windows").toLowerCase();
if(!base||!token||!branchId)throw new Error("Set SALOONOS_URL, PRINT_AGENT_TOKEN and PRINT_AGENT_BRANCH_ID in .env.");
const headers={"Authorization":"Bearer "+token,"Content-Type":"application/json"};
const money=v=>"₹"+Number(v??0).toFixed(2);
function receiptText(p){
 const inv=p.invoice??{},branch=p.branch??{},customer=p.customer??{},items=p.items??[];
 const width=42,center=s=>String(s).slice(0,width).padStart(Math.floor((width+String(s).length)/2)).slice(0,width);
 const line="-".repeat(width),out=[center(p.tenant?.name??"SALOON"),center(branch.name??""),center("SERVICE RECEIPT"),line,
 "Bill: "+(inv.number??""),"Date: "+(inv.issuedAt??""),"Customer: "+(customer.name??"Walk-in"),...(customer.phone?["Phone: "+customer.phone]:[]),line];
 for(const i of items){out.push(String(i.name).slice(0,width),String(i.quantity)+" x "+money(i.unitPrice)+"   "+money(i.lineTotal));}
 out.push(line,"Subtotal: "+money(inv.subtotal),"Discount: "+money(inv.discount),"Tax: "+money(inv.tax),"TOTAL: "+money(inv.total),line,center("Thank you for visiting!"),"\n\n\n");
 return out.join("\r\n");
}
async function printNetwork(text){
 const host=process.env.NETWORK_PRINTER_HOST,port=Number(process.env.NETWORK_PRINTER_PORT??9100);
 if(!host)throw new Error("NETWORK_PRINTER_HOST is not configured.");
 await new Promise((resolve,reject)=>{const socket=net.createConnection({host,port},()=>{socket.write(Buffer.from("\x1b@","binary"));socket.write(Buffer.from(text,"utf8"));socket.write(Buffer.from("\x1dV\x00","binary"));socket.end();});socket.setTimeout(8000);socket.on("timeout",()=>socket.destroy(new Error("Printer connection timed out.")));socket.on("error",reject);socket.on("close",resolve);});
}
async function printWindows(text){
 const name=process.env.WINDOWS_PRINTER_NAME;if(!name)throw new Error("WINDOWS_PRINTER_NAME is not configured.");
 const temp=path.join(os.tmpdir(),"saloonos-"+Date.now()+".txt");await fs.writeFile(temp,"\ufeff"+text,"utf8");
 try{await new Promise((resolve,reject)=>{const ps=spawn("powershell.exe",["-NoProfile","-NonInteractive","-Command", "Get-Content -LiteralPath $env:SALOONOS_PRINT_FILE -Raw | Out-Printer -Name $env:SALOONOS_PRINTER"],{windowsHide:true,env:{...process.env,SALOONOS_PRINT_FILE:temp,SALOONOS_PRINTER:name}});let err="";ps.stderr.on("data",d=>err+=d);ps.on("error",reject);ps.on("close",code=>code===0?resolve():reject(new Error(err||"Windows print queue returned "+code)));});}finally{await fs.rm(temp,{force:true});}
}
async function sendStatus(id,status,error){
 const r=await fetch(base+"/api/print/agent/jobs/"+encodeURIComponent(id)+"/complete",{method:"POST",headers,body:JSON.stringify({status,error})});
 if(!r.ok)throw new Error("Could not acknowledge print job: HTTP "+r.status+" "+(await r.text()));
}
async function run(){
 console.log("SaloonOS Print Agent online · branch "+branchId+" · "+type);
 while(true){
  try{
   const r=await fetch(base+"/api/print/agent/jobs/claim",{method:"POST",headers});
   if(!r.ok)throw new Error("Claim failed: HTTP "+r.status+" "+(await r.text()));
   const {job}=await r.json();
   if(!job){await sleep(poll);continue;}
   try{
    if(job.template_key!=="receipt.standard")throw new Error("Unsupported template: "+job.template_key);
    const content=receiptText(job.payload);
    if(type==="network")await printNetwork(content);else if(type==="windows")await printWindows(content);else throw new Error("PRINTER_TYPE must be windows or network.");
    await sendStatus(job.id,"printed");
    console.log("Printed job "+job.id);
   }catch(e){console.error("Print failed",job.id,e);try{await sendStatus(job.id,"failed",String(e?.message??e));}catch(ack){console.error(ack);}}
  }catch(e){console.error(e);await sleep(Math.max(poll,3000));}
 }
}
run().catch(e=>{console.error(e);process.exit(1)});
