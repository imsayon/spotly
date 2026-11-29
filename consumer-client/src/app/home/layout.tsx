"use client";
import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { BrandMark, Ic, ToastContainer, useToasts } from "@spotly/ui";
import { useAuthStore } from "@/store/auth.store";
import { useQueueStore } from "@/store/queue.store";
import { env } from "@/lib/env";
import "./official-app.css";
const NAV=[
 {href:"/home",label:"Discover",icon:Ic.Search},
 {href:"/home/queue",label:"Your pass",icon:Ic.Clock},
 {href:"/home/favorites",label:"Saved places",icon:Ic.Heart},
 {href:"/home/history",label:"Past visits",icon:Ic.Activity},
 {href:"/home/profile",label:"Account",icon:Ic.User},
] as const;
export default function ConsumerLayout({children}:{children:ReactNode}){
 const path=usePathname();const router=useRouter();const {user,profile,signOut,identityError}=useAuthStore();
 const active=useQueueStore(s=>s.myEntry),fetchActive=useQueueStore(s=>s.fetchActiveEntry),clearActive=useQueueStore(s=>s.clearActive);
 const [mobileOpen,setMobileOpen]=useState(false);const {toasts,add}=useToasts();
 useEffect(()=>{if(user)void fetchActive();else clearActive()},[user,fetchActive,clearActive]);
 const name=profile?.name?.split(" ")[0]||user?.email?.split("@")[0]||"Guest";
 const current=(href:string)=>href==="/home"?path==="/home":path.startsWith(href);
 async function logout(){try{await signOut();router.push("/")}catch{add("We could not sign you out. Please try again.","error")}}
 return <div className="of-consumer">
   <header className="of-header"><Link className="of-brand" href="/" aria-label="Spotly consumer landing"><span className="of-mark"><BrandMark/></span><strong>spotly<span>.</span></strong></Link><div className="of-header-middle"><span>YOUR NEIGHBORHOOD</span><i/><b>PERSONAL SPACE</b></div><div className="of-header-right"><a className="of-header-business" href={env.NEXT_PUBLIC_MERCHANT_URL}>For businesses ↗</a><button className="of-avatar" onClick={()=>router.push("/home/profile")} aria-label="My profile">{name.charAt(0).toUpperCase()}</button><button className="of-menu-toggle" onClick={()=>setMobileOpen(!mobileOpen)} aria-expanded={mobileOpen}>Menu <Ic.Menu size={16}/></button></div></header>
   <div className="of-layout"><aside className={"of-sidebar "+(mobileOpen?"open":"")}><div className="of-sidebar-head">YOUR SPOTLY SPACE <span>01 / 05</span></div><nav aria-label="Consumer workspace navigation">{NAV.map(({href,label,icon:Icon},i)=><Link onClick={()=>setMobileOpen(false)} href={href} key={href} aria-current={current(href)?"page":undefined} className={current(href)?"selected":""}><Icon size={17}/><span>{label}</span>{href==="/home/queue"&&active?<small className="of-activity-signal" aria-label="Active ticket"/>:null}<b>0{i+1}</b></Link>)}</nav><div className="of-sidebar-insight"><span>YOUR NEXT STOP</span><h3>{active?"Keep your pass close.":"Find a place worth the visit."}</h3><p>{active?"The business controls your confirmed turn. Follow it in your digital pass.":"Explore local services without guesswork about their queue."}</p><Link href={active?"/home/queue":"/home"}>Open {active?"your pass":"discovery"} ↗</Link></div><div className="of-sidebar-bottom"><a href={env.NEXT_PUBLIC_MERCHANT_URL}>Spotly for business ↗</a>{user?<button onClick={()=>void logout()}>Sign out</button>:<Link href="/auth/sign-in">Sign in</Link>}</div></aside><main className="of-content">{identityError?<div role="alert" className="of-error">{identityError}</div>:null}{children}<footer className="of-footer"><span>SPOTLY / YOUR DAY, YOUR TURN.</span><p>One clear visit at a time.</p><Link href="/">Back to the Spotly landing ↗</Link></footer></main></div>
   <nav className="of-mobile-nav" aria-label="Consumer mobile navigation">{NAV.slice(0,4).map(({href,label,icon:Icon})=><Link key={href} href={href} className={current(href)?"selected":""} aria-current={current(href)?"page":undefined}><Icon size={18}/><span>{label}</span></Link>)}</nav>
   <ToastContainer toasts={toasts}/></div>
}
