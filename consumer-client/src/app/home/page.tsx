"use client";
import { useEffect,useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Ic } from "@spotly/ui";
import api from "@/lib/api";
import { useAuthStore } from "@/store/auth.store";
import { useQueueStore } from "@/store/queue.store";
import { useLiveLocation } from "@/lib/useLiveLocation";
import type { DiscoveryMapOutlet } from "@/components/MapDiscovery";
const MapDiscovery=dynamic(()=>import("@/components/MapDiscovery"),{ssr:false,loading:()=><div className="of-empty">Preparing the map…</div>});
type Outlet=DiscoveryMapOutlet & {isActive:boolean};
const toDetails=(o:Outlet)=>"/merchant?id="+encodeURIComponent(o.merchantId)+"&outletId="+encodeURIComponent(o.id);
export default function ConsumerHome(){
 const {profile,user}=useAuthStore();
 const [categories,setCategories]=useState<string[]>(["All"]);
 const active=useQueueStore(s=>s.myEntry);
 const {location,requestLocation,isDenied,loading:locating,error:locationError}=useLiveLocation({prompt:false});
 const [query,setQuery]=useState(""),[mode,setMode]=useState<"nearby"|"global">("nearby"),[category,setCategory]=useState("All"),[outlets,setOutlets]=useState<Outlet[]>([]),[selectedId,setSelectedId]=useState(""),[view,setView]=useState<"map"|"list">("map"),[busy,setBusy]=useState(false),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 const center=location?[location.latitude,location.longitude] as [number,number]:null;
 const centerKey=center?.join(",")??"none";
 useEffect(()=>{
  const url=new URLSearchParams(window.location.search);
  setQuery(url.get("q")??"");setCategory(url.get("category")??"All");
  if(url.get("scope")==="global")setMode("global");
 },[]);
 useEffect(()=>{
  if(mode==="nearby"&&!center){setOutlets([]);setBusy(false);return;}
  if(mode==="global"&&!query.trim()){setOutlets([]);setBusy(false);return;}
  const cancel=new AbortController();
  setBusy(true);setError("");
  const params:Record<string,number|string>={mode,limit:50};
  if(query.trim())params.q=query.trim();
  if(category!=="All")params.category=category;
  if(mode==="nearby"&&center){params.lat=center[0];params.lng=center[1]}
  void api.get("/outlet/discover",{params,signal:cancel.signal}).then(r=>{if(cancel.signal.aborted)return;const items=(r.data?.data?.items??[]) as Outlet[];setOutlets(items);setCategories(current=>["All",...new Set([...current.filter(c=>c!=="All"),...items.map(o=>o.merchant.category).filter((value):value is string=>!!value)])])}).catch(e=>{if(!cancel.signal.aborted){setError(e instanceof Error?e.message:"Could not load places.");setOutlets([])}}).finally(()=>{if(!cancel.signal.aborted)setBusy(false)});
  return()=>cancel.abort();
 },[mode,query,category,centerKey,retry]);
 const list=outlets.filter(o=>category==="All"||(o.merchant.category||"").toLowerCase().includes(category.toLowerCase()));
 const chosen=list.find(o=>o.id===selectedId)??list[0];
 const mapped=list.filter(o=>Number.isFinite(o.lat)&&Number.isFinite(o.lng));
 const mapOutlet=mapped.find(o=>o.id===chosen?.id)??mapped[0];
 const mapCenter=mode==="nearby"&&center?center:mapOutlet?[mapOutlet.lat!,mapOutlet.lng!] as [number,number]:undefined;
 const name=profile?.name?.split(" ")[0]||user?.email?.split("@")[0]||"there";
 const status=active?active.status.replace(/_/g," ").toLowerCase():"No active visit";
 return <div className="of-dashboard">
  <header className="of-dashboard-hero"><div><div className="of-eyebrow">YOUR DAY / YOUR NEIGHBORHOOD</div><h1>Where to next, <em>{name}?</em></h1><p>Everyday places. A clearer visit. A little more room for your day.</p></div><Link href={active?"/home/queue":"/home/favorites"} className="of-day-note"><Ic.Clock size={20}/><span><b>{active?"A visit in progress":"Your day is yours."}</b><small>{active?"Follow your latest pass →":"Keep your favorite places close →"}</small></span></Link></header>
  <div className="of-dashboard-top">
   <section className="of-panel"><div className="of-panel-head"><strong>Where shall we go?</strong><span>THE NEXT GOOD PLACE</span></div><div style={{padding:22,display:"grid",gap:14}}><div className="of-map-toolbar"><label className="of-search" style={{flex:1}}><Ic.Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search cafés, clinics, local services…" aria-label="Search outlets"/></label><button onClick={()=>{setMode("global");setView("list")}}>Search everywhere</button><button onClick={()=>{setMode("nearby");void requestLocation()}} disabled={locating}><Ic.MapPin size={15}/> {locating?"Locating…":"Near me"}</button></div><div className="of-category-chips">{categories.map(c=><button key={c} className={category===c?"active":""} onClick={()=>setCategory(c)}>{c}</button>)}</div>{isDenied||locationError?<p className="of-smalltext">{isDenied?"Location permission is off. Search everywhere by name.":locationError}</p>:null}<div style={{display:"flex",gap:12,justifyContent:"space-between",flexWrap:"wrap"}}><span className="of-smalltext">{mode==="nearby"?"Your area":"Search everywhere"} · {busy?"Loading…":String(list.length)+" outlets"}</span><div className="of-map-toolbar"><button onClick={()=>setView("list")} aria-pressed={view==="list"}>List</button><button onClick={()=>setView("map")} aria-pressed={view==="map"}>Map</button></div></div></div></section>
   <section className="of-panel"><div className="of-panel-head"><strong>Your digital pass</strong><span>ONE CLEAR STATUS</span></div><div className="of-quickpass"><span>{active?"CURRENT VISIT":"READY WHEN YOU ARE"}</span><div className="of-pass-body"><strong>{active?String(active.tokenNumber).padStart(3,"0"):"—"}</strong><div><small>YOUR VISIT</small><h3>{status.charAt(0).toUpperCase()+status.slice(1)}</h3></div></div><div className="of-pass-track" aria-hidden="true">{["PENDING_ACCEPTANCE","WAITING","CALLED","SERVED"].map((stage,index,stages)=><i key={stage} className={active && index <= stages.indexOf(active.status) ? "reached" : ""}/>)}</div><p>{active?"Keep this pass close. The business confirms and calls your turn.":"Request a spot at a place you like. Your status will appear here."}</p><Link href="/home/queue">Open your pass ↗</Link></div></section>
  </div>
  <div className="of-section-head"><div><div className="of-eyebrow" style={{color:"var(--of-plum)"}}>DISCOVER / YOUR AREA</div><h2>Somewhere good is close.</h2></div><p>Real outlets, published services, and their current ability to accept requests.</p></div>
  <div className="of-discover-grid">
   <div className="of-panel"><div className="of-panel-head"><strong>{busy?"Finding places…":String(list.length)+" places to explore"}</strong><span>{mode==="nearby"?"NEARBY":"SEARCH RESULTS"}</span></div><div className="of-discover-list">{error?<div className="of-empty" role="alert">{error}<button style={{display:"block",marginTop:12}} className="of-action-button" onClick={()=>setRetry(x=>x+1)}>Try again</button></div>:busy?<div className="of-empty">Finding places…</div>:mode==="nearby"&&!center?<div className="of-empty"><h3>Choose where to look.</h3><p>Allow location, or search everywhere by business name.</p><button className="of-action-button" onClick={()=>void requestLocation()}>Use my location</button></div>:mode==="global"&&!query.trim()?<div className="of-empty">Enter a business or service name to search everywhere.</div>:list.length===0?<div className="of-empty">No outlets found. Try another search or category.</div>:list.map(o=><article key={o.id} className={"of-place "+(chosen?.id===o.id?"selected":"")} onMouseEnter={()=>setSelectedId(o.id)}><span className="of-place-icon"><Ic.Store size={19}/></span><span className="of-place-copy"><strong>{o.name}</strong><span>{o.merchant.name} · {o.merchant.category||"Local services"}</span><span>{o.address||"Address not provided"}</span></span><span style={{display:"grid",gap:8,justifyItems:"end"}}><span className={"of-place-status "+(!o.isActive?"paused":"")}>{o.isActive?"REQUESTS ON":"PAUSED"}</span><Link href={toDetails(o)}>Details ↗</Link></span></article>)}</div></div>
   <section className="of-panel"><div className="of-panel-head"><strong>Explore the area</strong><span>REAL OUTLET LOCATIONS</span></div><div className="of-map-pane">{view==="map"&&mapped.length>0?<MapDiscovery outlets={error?[]:list} center={mapCenter} selectedId={chosen?.id} onSelect={o=>setSelectedId(o.id)} userLocation={center??undefined} userAccuracy={location?.accuracy}/>:<div style={{padding:24,display:"grid",gap:17}}><div className="of-eyebrow" style={{color:"var(--of-plum)"}}>SELECTED PLACE</div><h2 style={{fontSize:33}}>{chosen?.name||"Your next stop"}</h2><p className="of-smalltext">{chosen ? chosen.merchant.name + (Number.isFinite(chosen.lat)&&Number.isFinite(chosen.lng)?"":" · This outlet has not added a map location.") : "Choose an outlet from the results to see its location."}</p>{chosen&&<Link className="of-action-button" style={{justifySelf:"start"}} href={toDetails(chosen)}>View details ↗</Link>}</div>}</div></section>
  </div>
  {chosen&&<section className="of-panel" style={{padding:24,display:"flex",alignItems:"center",justifyContent:"space-between",gap:20,flexWrap:"wrap"}}><div><div className="of-eyebrow" style={{color:"var(--of-plum)"}}>SELECTED / OUTLET DETAILS</div><h2 style={{fontSize:28,marginTop:8}}>{chosen.name}</h2><p className="of-smalltext">{chosen.merchant.name} · {chosen.address||"Address not provided"}</p></div><Link className="of-action-button" href={toDetails(chosen)}>View services and queue ↗</Link></section>}
 </div>;
}
