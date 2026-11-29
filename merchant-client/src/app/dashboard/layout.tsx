"use client";
import { useEffect,useState,type ReactNode } from "react";
import Link from "next/link";
import { usePathname,useRouter } from "next/navigation";
import { BrandMark,Ic,ToastContainer,useToasts } from "@spotly/ui";
import { useAuthStore } from "@/store/auth.store";
import { useQueueStore } from "@/store/queue.store";
import { env } from "@/lib/env";
import "./official-business.css";
const NAV=[
 {href:"/dashboard",label:"The queue",icon:Ic.Users},
 {href:"/dashboard/outlets",label:"Outlets",icon:Ic.Store},
 {href:"/dashboard/inventory",label:"Services",icon:Ic.Tag},
 {href:"/dashboard/analytics",label:"Activity",icon:Ic.Activity},
 {href:"/dashboard/settings",label:"Settings",icon:Ic.Settings},
] as const;
export default function MerchantLayout({children}:{children:ReactNode}){
 const pathname=usePathname(),router=useRouter();const [menuOpen,setMenuOpen]=useState(false);
 const {user,merchantProfile,loading:authLoading,identityError,setUser,signOut}=useAuthStore();
 const store=useQueueStore();const {toasts,add}=useToasts();
 useEffect(()=>{
  store.setToastFn(add);if(authLoading||!merchantProfile?.id)return;
  void store.fetchOutlets(merchantProfile.id);return()=>store.disconnectRealtime();
 },[authLoading,merchantProfile?.id,add]);
 useEffect(()=>{
  if(authLoading||identityError)return;
  if(!user)router.replace("/auth/sign-in?returnTo="+encodeURIComponent(pathname+window.location.search));
  else if(!merchantProfile)router.replace("/onboarding");
 },[authLoading,identityError,merchantProfile,pathname,router,user]);
 const current=store.outlets.find(o=>o.id===store.selectedOutletId);
 const isActive=(href:string)=>href==="/dashboard"?pathname==="/dashboard":pathname.startsWith(href);
 if(authLoading)return <main className="ob-loading">Preparing Spotly Business…</main>;
 if(!user)return <main className="ob-loading">Returning to sign in…</main>;
 if(identityError)return <main className="ob-loading"><div className="ob-auth-error"><h1>Workspace unavailable</h1><p>{identityError}</p><button onClick={()=>void setUser(user)}>Try again</button><button onClick={()=>void signOut()}>Sign out</button></div></main>;
 if(!merchantProfile)return <main className="ob-loading">Preparing your business workspace…</main>;
 return <div className="ob-shell">
 <header className="ob-header"><Link className="ob-brand" href="/" aria-label="Spotly Business landing"><span><BrandMark/></span><b>spotly<i>.</i><small>/ business</small></b></Link><div className="ob-header-center"><span>YOUR FRONT DESK</span><i/><b>ONE SHARED QUEUE</b></div><div className="ob-header-end"><a href={env.NEXT_PUBLIC_CONSUMER_URL}>For customers ↗</a><button className="ob-avatar" title="Business account" onClick={()=>router.push("/dashboard/settings")}>{(merchantProfile.name||"S").charAt(0).toUpperCase()}</button><button className="ob-menu-toggle" aria-expanded={menuOpen} onClick={()=>setMenuOpen(!menuOpen)}>Menu <Ic.Menu size={16}/></button></div></header>
 <div className="ob-layout"><aside className={"ob-sidebar "+(menuOpen?"open":"")}><div className="ob-sidebar-kicker">YOUR WORKSPACE <span>01 / 05</span></div><div className="ob-outlet"><span>YOUR ACTIVE OUTLET</span><strong>{current?.name||"Choose an outlet"}</strong><div className="ob-outlet-select">{store.outlets.map(o=><button type="button" key={o.id} className={o.id===store.selectedOutletId?"selected":""} onClick={()=>store.setSelectedOutletId(o.id)}>{o.name}</button>)}</div></div><nav aria-label="Merchant workspace navigation">{NAV.map(({href,label,icon:Icon},i)=><Link key={href} href={href} onClick={()=>setMenuOpen(false)} className={isActive(href)?"selected":""} aria-current={isActive(href)?"page":undefined}><Icon size={17}/><span>{label}</span><b>0{i+1}</b></Link>)}</nav><div className="ob-sidebar-education"><span>AT THE HEART OF THE DAY</span><h3>A calmer counter.</h3><p>Keep requests, calls and customer verification in one clear flow.</p><Link href="/dashboard">Open your queue ↗</Link></div><div className="ob-sidebar-bottom"><Link href="/">Business landing ↗</Link><a href={env.NEXT_PUBLIC_CONSUMER_URL}>For customers ↗</a><button onClick={()=>void signOut()}>Sign out</button></div></aside><main className="ob-content">{children}<footer className="ob-footer"><span>SPOTLY BUSINESS / THE NEXT USEFUL ACTION</span><p>Keep the customer and the counter in step.</p><Link href="/">Back to business home ↗</Link></footer></main></div>
 <nav className="ob-mobile-nav" aria-label="Business mobile navigation">{NAV.slice(0,4).map(({href,label,icon:Icon})=><Link key={href} href={href} aria-current={isActive(href)?"page":undefined} className={isActive(href)?"selected":""}><Icon size={18}/><span>{label}</span></Link>)}</nav>
 <ToastContainer toasts={toasts}/>
 </div>;
}
