"use client";
export default function PrintButton({invoiceId}:{invoiceId:string}){return <button onClick={()=>window.print()} style={{border:"1px solid #ddd",padding:"8px 14px",borderRadius:8,background:"#fff",cursor:"pointer"}}>Print receipt</button>}
