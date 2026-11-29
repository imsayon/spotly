"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Ic } from "@spotly/ui";
import { useQueueStore } from "@/store/queue.store";
import api from "@/lib/api";
import VerificationScanner from "@/components/VerificationScanner";
import "./official-ops.css";
type Tab="requests"|"waiting";
export default function MerchantDashboard(){
 const store=useQueueStore();const router=useRouter();const [tab,setTab]=useState<Tab>("requests"),[verified,setVerified]=useState("");
 const pending=useMemo(()=>store.entries.filter(e=>e.status==="PENDING_ACCEPTANCE"),[store.entries]);
 const waiting=useMemo(()=>store.entries.filter(e=>e.status==="WAITING"),[store.entries]);
 const called=store.entries.find(e=>e.status==="CALLED");
 const outlet=store.outlets.find(o=>o.id===store.selectedOutletId);
 const blocked=store.mutationPending||store.loading||store.stale||!store.selectedOutletId;
 useEffect(()=>{if(!outlet)return;void store.fetchQueue();store.connectRealtime();return()=>store.disconnectRealtime()},[store.selectedOutletId]);
 useEffect(()=>{let current=true;setVerified("");if(!store.selectedOutletId||!called)return;void api.get(`/queue/outlet/${encodeURIComponent(store.selectedOutletId)}/verification`).then(response=>{if(current)setVerified(response.data.data?.entryId??"")}).catch(()=>{});return()=>{current=false}},[store.selectedOutletId,called?.id,store.entries]);
 const token=(n:number)=>String(n).padStart(3,"0");
 async function apply(action:()=>Promise<void>){try{await action()}catch{ /* store handles errors and refreshes authoritative state */ }}
 function confirmAction(message:string,action:()=>Promise<void>){if(window.confirm(message))void apply(action)}
 return <div className="op-workspace">
  <div className="op-header"><div><div className="op-kicker">SPOTLY / THE FRONT DESK</div><h1>A clearer day,<br/><em>one visit at a time.</em></h1><p>Review requests, call the next customer, and keep the whole queue in sync.</p></div><div className="op-header-side"><span>{store.wsConnected?"● CONNECTED":"● VERIFYING CONNECTION"}</span><div>LIVE OUTLET · {outlet?.name||"SELECT AN OUTLET"}</div><button className="op-btn subtle" disabled={store.loading} onClick={()=>void store.fetchQueue()}><Ic.Arrow size={15}/> Refresh</button></div></div>
  {store.error||store.stale?<div className="op-alert" role="alert"><b>Queue needs attention.</b> {store.error||"Queue state may be stale. Refresh before making changes."}<button onClick={()=>void store.fetchQueue()}>Retry</button></div>:null}
  <div className="op-outlet-bar"><div className="op-outlet-label"><span>WORKING AT</span><strong>{outlet?.name||"Select an outlet"}</strong></div><div className="op-outlet-tabs">{store.outlets.map(o=><button key={o.id} className={o.id===store.selectedOutletId?"active":""} onClick={()=>{setVerified("");store.setSelectedOutletId(o.id)}}>{o.name}</button>)}</div><button className="op-btn subtle" onClick={()=>router.push("/dashboard/outlets")}>Manage outlets ↗</button></div>
  <div className="op-stats"><div><span>TO REVIEW</span><strong>{String(pending.length).padStart(2,"0")}</strong><small>Requests awaiting your decision</small></div><div><span>CONFIRMED WAITING</span><strong>{String(waiting.length).padStart(2,"0")}</strong><small>Approved visitors in the queue</small></div><div><span>CURRENT CALL</span><strong>{called?token(called.tokenNumber):"—"}</strong><small>{called?"A customer has been called":"Waiting for the next call"}</small></div></div>
  <div className="op-board">
   <section className="op-call-panel"><div className="op-call-head"><div><span>THE CURRENT CALL</span><strong>{outlet?.name||"YOUR OUTLET"}</strong></div><span>{called?"● CALLED":"● QUEUE READY"}</span></div><div className="op-call-number">{called?token(called.tokenNumber):"—"}</div><h2>{called?"Your next guest has been called.":"The next turn is yours."}</h2><p>{called?"Verify the one-time customer pass before completing the visit.":"Call the next confirmed customer when your counter is ready."}</p><div className="op-call-actions">{called?<><button disabled={blocked||verified!==called.id} className="op-btn light" onClick={()=>confirmAction("Mark token "+token(called.tokenNumber)+" served?",()=>store.markServed(called.id))}><Ic.Check size={15}/> Mark served</button><button disabled={blocked} className="op-btn outline-light" onClick={()=>confirmAction("Mark this call missed?",()=>store.markMissed(called.id))}>Mark missed</button></>:<button className="op-btn light" disabled={blocked||waiting.length===0} onClick={()=>confirmAction("Call the next confirmed customer?",()=>store.callNext())}>Call next <Ic.Arrow size={15}/></button>}</div><div className="op-call-foot"><span>CONFIRMED QUEUE / SERVER-AUTHORITATIVE</span><small>Never mark a customer served without verification.</small></div></section>
   <section className="op-scanner"><div className="op-panel-head"><span>01 / VERIFY THE VISIT</span><strong>One-time QR</strong></div><VerificationScanner outletId={store.selectedOutletId} onVerified={(ticket)=>setVerified(ticket.entryId)} disabled={!called||blocked}/><div className="op-panel-foot">The token proves this individual visit—not a reusable ticket.</div></section>
  </div>
  <div className="op-lists-head"><div><div className="op-kicker">YOUR OUTLET, ORGANIZED</div><h2>Make the next move.</h2></div><div className="op-segment"><button className={tab==="requests"?"active":""} onClick={()=>setTab("requests")}>New requests <b>{pending.length}</b></button><button className={tab==="waiting"?"active":""} onClick={()=>setTab("waiting")}>Confirmed <b>{waiting.length}</b></button></div></div>
  <div className="op-queues">
   <section className={"op-list "+(tab==="requests"?"selected":"")}><header><strong>Requests to review</strong><small>APPROVE BEFORE THE QUEUE</small></header>{pending.length?pending.map(e=><div className="op-row" key={e.id}><span className="op-token">{token(e.tokenNumber)}</span><div><strong>New request</strong><small>Awaiting your decision</small></div><div className="op-row-actions"><button disabled={blocked} onClick={()=>void apply(()=>store.acceptEntry(e.id))}>Accept</button><button disabled={blocked} className="danger" onClick={()=>confirmAction("Decline this request?",()=>store.rejectEntry(e.id))}>Decline</button></div></div>):<div className="op-no-entries">No requests need your attention right now.</div>}</section>
   <section className={"op-list "+(tab==="waiting"?"selected":"")}><header><strong>Confirmed waiting</strong><small>IN SERVER QUEUE ORDER</small></header>{waiting.length?waiting.map(e=><div className="op-row" key={e.id}><span className="op-token">{token(e.tokenNumber)}</span><div><strong>Confirmed customer</strong><small>Waiting to be called</small></div><div className="op-row-actions"><span className="op-state">CONFIRMED</span></div></div>):<div className="op-no-entries">The waiting line is clear.</div>}</section>
  </div>
  <div className="op-endnote"><span>ONE QUEUE · ONE SHARED STATUS</span><p>Every action you take is confirmed by the server. If your connection is interrupted, the controls pause rather than guessing.</p><button onClick={()=>void store.fetchQueue()}>Refresh the queue ↗</button></div>
 </div>;
}
