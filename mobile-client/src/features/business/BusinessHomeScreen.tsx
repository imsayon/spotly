import { useCallback, useRef, useState } from "react";
import { Alert, ActivityIndicator, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import api from "../../lib/api";
import BusinessOnboarding from "./BusinessOnboarding";
import { useAuth } from "../../providers/AuthProvider";

type Merchant = { id:string; name:string; category?:string };
type Outlet = { id:string; name:string; isActive:boolean; address?:string };
type Entry = { id:string; outletId:string; tokenNumber:number; status:"PENDING_ACCEPTANCE"|"WAITING"|"CALLED"|"SERVED"|"MISSED"|"CANCELLED";createdAt:string };
type Snapshot={outlets:Outlet[];queue:Entry[];merchant:Merchant|null;updated:number};
const C={bg:"#F1F2EC",paper:"#FDFBF5",ink:"#193E34",pine:"#23574A",light:"#E4EDE5",line:"#D1DAD0",muted:"#667B72",brick:"#B16D58",blue:"#8CA4B2",white:"#FFFFFF",night:"#18292C"};
const number=(n:number)=>String(n).padStart(3,"0");
function Action({label,onPress,disabled=false,kind="solid"}:{label:string;onPress:()=>void;disabled?:boolean;kind?:"solid"|"quiet"|"danger"}){
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.action,kind==="solid"?s.solid:kind==="danger"?s.danger:s.quiet,disabled&&s.disabled,pressed&&s.pressed]}><Text style={[s.actionText,kind==="solid"?s.solidText:kind==="danger"?s.dangerText:s.quietText]}>{label}</Text></Pressable>;
}
export default function BusinessHomeScreen(){
 const router=useRouter(),{user,loading:authLoading,identityError,signOut}=useAuth();
 const params=useLocalSearchParams<{verifiedEntryId?:string|string[]}>();
 const verifiedEntryId=Array.isArray(params.verifiedEntryId)?params.verifiedEntryId[0]:params.verifiedEntryId;
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null),[outletId,setOutletId]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[stale,setStale]=useState(false),[error,setError]=useState("");
 const fetchId=useRef(0), mutation=useRef(false);
 const selected=snapshot?.outlets.find(o=>o.id===outletId)??snapshot?.outlets[0];
 const entries=(snapshot?.queue??[]).filter(q=>!selected||q.outletId===selected.id);
 const pending=entries.filter(x=>x.status==="PENDING_ACCEPTANCE");
 const waiting=entries.filter(x=>x.status==="WAITING");
 const called=entries.find(x=>x.status==="CALLED");
 const load=useCallback(async(silent=false)=>{
  if(!user||authLoading){setLoading(false);return}
  const seq=++fetchId.current;
  if(!silent)setLoading(true);setError("");
  try{
   const m=await api.get("/merchant/me"); const merchant=m.data?.data as Merchant|null;
   if(!merchant){if(seq===fetchId.current){setSnapshot({merchant:null,outlets:[],queue:[],updated:Date.now()});setStale(false)}return}
   const o=await api.get("/outlet/merchant/"+encodeURIComponent(merchant.id));
   const outlets=(o.data?.data??[]) as Outlet[];
   const actual=outlets.some(x=>x.id===outletId)?outletId:outlets[0]?.id??"";
   const q=actual?await api.get("/queue/outlet/"+encodeURIComponent(actual)):null;
   if(seq!==fetchId.current)return;
   setOutletId(actual);
   setSnapshot({merchant,outlets,queue:(q?.data?.data??[]) as Entry[],updated:Date.now()});
   setStale(false);
  }catch(e){
   if(seq!==fetchId.current)return;
   const status=(e as {response?:{status?:number}})?.response?.status;
   if(status===404){setSnapshot({merchant:null,outlets:[],queue:[],updated:Date.now()});setStale(false);setError("");return}
   setStale(true);
   setError(e instanceof Error?e.message:"Could not load this outlet. Refresh before changing the queue.");
  }finally{if(seq===fetchId.current)setLoading(false)}
 },[user,authLoading,outletId]);
 useFocusEffect(useCallback(()=>{
   let active=true;
   void load();
   const timer=setInterval(()=>{if(active&&AppState.currentState==="active"&&!mutation.current)void load(true)},20_000);
   return()=>{active=false;fetchId.current++;clearInterval(timer)}
 },[load]));
 const changeOutlet=async(id:string)=>{
  if(mutation.current||id===outletId)return;
  setOutletId(id);setSnapshot(old=>old?{...old,queue:[]}:null);
  setLoading(true);setStale(true);
  try{const r=await api.get("/queue/outlet/"+encodeURIComponent(id));setSnapshot(old=>old?{...old,queue:(r.data?.data??[]) as Entry[],updated:Date.now()}:old);setStale(false);setError("")}
  catch(e){setError(e instanceof Error?e.message:"Could not load this queue.")}
  finally{setLoading(false)}
 };
 const mutate=async(label:string,method:"post"|"patch",url:string,body?:object)=>{
  if(mutation.current||busy||loading||stale||!selected)return;
  mutation.current=true;setBusy(true);
  try{if(method==="post")await api.post(url,body);else await api.patch(url,body);
    Alert.alert("Updated",label);
  }catch(e){Alert.alert("Action not completed",e instanceof Error?e.message:"Please refresh the queue and try again.")}
  finally{mutation.current=false;setBusy(false);await load(true)}
 };
 const action=(label:string,method:"post"|"patch",url:string,body?:object)=>{
  Alert.alert(label,"This changes the live queue for "+(selected?.name??"the selected outlet")+".",[
    {text:"Keep current state",style:"cancel"},
    {text:"Confirm",onPress:()=>void mutate(label,method,url,body)}
  ]);
 };
 const logout=()=>Alert.alert("Sign out?","Leave your business workspace?",[{text:"Stay",style:"cancel"},{text:"Sign out",style:"destructive",onPress:()=>void signOut()}]);
 return <SafeAreaView style={s.safe}>
   <View style={s.header}>
     <View style={s.brandIcon}><Text style={s.brandLetter}>S</Text></View>
     <View style={{flex:1}}><Text style={s.brand}>spotly<Text style={s.dot}>.</Text> <Text style={s.businessTag}>business</Text></Text><Text style={s.brandSub}>YOUR FRONT DESK, ORGANIZED</Text></View>
     {user?<Pressable onPress={logout} accessibilityRole="button" style={s.account}><Text style={s.accountText}>Sign out</Text></Pressable>:null}
   </View>
   <ScrollView style={s.scroll} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading&&!!snapshot} onRefresh={()=>void load()} tintColor={C.pine}/>}>
     <View style={s.hero}><Text style={s.eyebrowInverse}>SPOTLY / BUSINESS</Text><Text style={s.heroTitle}>A calmer{"\n"}front desk.</Text><Text style={s.heroSubtitle}>Your requests, calls and visits. One clear queue.</Text><View style={s.heroRule}/><Text style={s.heroFoot}>Keep the counter and the customer on the same page.</Text></View>
     {authLoading||loading&&!snapshot?<View style={s.panel}><ActivityIndicator color={C.pine}/><Text style={s.muted}>Loading your workspace…</Text></View>:null}
     {!authLoading&&!user?<View style={s.panel}><Text style={s.panelTitle}>Your business account.</Text><Text style={s.muted}>Sign in to manage outlets, accept requests and call the next person.</Text><Action label="Sign in to Spotly Business" onPress={()=>router.push({pathname:"/sign-in",params:{returnTo:"/business"}})}/></View>:null}
     {identityError?<View style={s.error}><Text style={s.errorText}>{identityError}</Text></View>:null}
     {user&&snapshot?.merchant===null?<BusinessOnboarding merchant={null} onComplete={()=>void load()}/>:null}
     {user&&snapshot?.merchant&&snapshot.outlets.length===0?<BusinessOnboarding merchant={snapshot.merchant} onComplete={()=>void load()}/>:null}
     {snapshot?.merchant&&snapshot.outlets.length>0&&<>
       <View style={s.sectionLine}><Text style={s.eyebrow}>CURRENT OUTLET</Text><Text style={s.time}>{snapshot.updated?"Checked "+new Date(snapshot.updated).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}):"Never updated"}</Text></View>
       <View style={s.outletChooser}>{snapshot.outlets.map(o=><Pressable key={o.id} accessibilityRole="button" accessibilityState={{selected:o.id===selected?.id}} style={[s.outletChip,o.id===selected?.id&&s.outletChipActive]} onPress={()=>void changeOutlet(o.id)}><Text style={[s.outletText,o.id===selected?.id&&s.outletTextActive]}>{o.name}</Text></Pressable>)}</View>
       {selected?<View style={s.availability}><View><Text style={s.eyebrow}>OUTLET STATUS</Text><Text style={s.availabilityTitle}>{selected.isActive?"Accepting requests":"Requests paused"}</Text></View><Text style={[s.availabilityDot,selected.isActive&&s.availabilityOpen]}>{selected.isActive?"● OPEN":"● PAUSED"}</Text></View>:null}
       {(error||stale)&&<View style={s.error}><Text style={s.errorText}>{error||"Connection is stale. Refresh before changing the queue."}</Text><Action label="Refresh status" kind="quiet" onPress={()=>void load()}/></View>}
       <View style={s.stats}>
         <View style={s.stat}><Text style={s.statTitle}>TO REVIEW</Text><Text style={s.statValue}>{String(pending.length).padStart(2,"0")}</Text></View>
         <View style={s.stat}><Text style={s.statTitle}>WAITING</Text><Text style={s.statValue}>{String(waiting.length).padStart(2,"0")}</Text></View>
         <View style={s.stat}><Text style={s.statTitle}>AT COUNTER</Text><Text style={s.statValue}>{called?number(called.tokenNumber):"—"}</Text></View>
       </View>
       <View style={s.current}><View style={s.currentHead}><Text style={s.eyebrowInverse}>THE CURRENT CALL</Text><Text style={s.currentBadge}>{called?"CALLED":"NO ACTIVE CALL"}</Text></View><Text style={s.currentNumber}>{called?number(called.tokenNumber):"—"}</Text><Text style={s.currentDesc}>{called?"Check the customer's one-time QR before completing.":"Call the next customer from the confirmed queue."}</Text><Action label="Call next confirmed customer" disabled={!selected||!!called||waiting.length===0||busy||loading||stale} onPress={()=>action("Call next customer","post","/queue/outlet/"+(selected?.id??"")+"/advance")}/></View>
       <View style={s.sectionLine}><Text style={s.eyebrow}>REQUESTS TO REVIEW</Text><Text style={s.time}>{pending.length} pending</Text></View>
       {pending.length===0?<View style={s.empty}><Text style={s.muted}>No new requests at this outlet.</Text></View>:pending.map(x=><View key={x.id} style={s.row}><View style={s.rowTop}><Text style={s.token}>{number(x.tokenNumber)}</Text><View style={{flex:1}}><Text style={s.rowTitle}>New request</Text><Text style={s.muted}>Awaiting acceptance</Text></View></View><View style={s.rowActions}><Action label="Accept" disabled={busy||stale||loading} onPress={()=>action("Accept request","patch","/queue/entry/"+x.id+"/accept",{outletId:selected?.id})}/><Action label="Decline" kind="danger" disabled={busy||stale||loading} onPress={()=>action("Decline request","patch","/queue/entry/"+x.id+"/reject",{outletId:selected?.id})}/></View></View>)}
       <View style={s.sectionLine}><Text style={s.eyebrow}>CONFIRMED WAITING</Text><Text style={s.time}>{waiting.length} in line</Text></View>
       {waiting.length===0?<View style={s.empty}><Text style={s.muted}>The waiting line is clear.</Text></View>:waiting.map(x=><View key={x.id} style={s.waitingRow}><Text style={s.tokenSmall}>{number(x.tokenNumber)}</Text><Text style={s.rowTitle}>Confirmed spot</Text><Text style={s.waitingState}>WAITING</Text></View>)}
       {called?<View style={s.panel}><Text style={s.eyebrow}>VERIFY BEFORE SERVING</Text><Text style={s.panelTitle}>Token {number(called.tokenNumber)}</Text><Text style={s.muted}>Scan the customer's one-time QR. Do not mark a visit served based only on the displayed number.</Text><Action label="Verify customer QR" onPress={()=>router.push({pathname:"/business-verify",params:{outletId:selected?.id??""}})}/><Action label="Mark served" disabled={verifiedEntryId!==called.id||busy||stale||loading} onPress={()=>action("Mark served","patch","/queue/entry/"+called.id+"/served",{outletId:selected?.id})}/><Action label="Mark missed" kind="danger" disabled={busy||stale||loading} onPress={()=>action("Mark missed","patch","/queue/entry/"+called.id+"/missed",{outletId:selected?.id})}/></View>:null}
       <View style={s.endNote}><Text style={s.endNoteTitle}>One queue. One shared status.</Text><Text style={s.muted}>Every action is confirmed by Spotly's server. Pull down to refresh; if the snapshot is stale, controls pause rather than guessing.</Text></View>
     </>}
   </ScrollView>
   <View style={s.bottom}><Pressable style={s.navSelected} onPress={()=>void load()} accessibilityRole="button"><Text style={s.navSelectedText}>⌕  Queue</Text></Pressable><Pressable style={s.nav} onPress={()=>selected?router.push({pathname:"/business-verify",params:{outletId:selected.id}}):Alert.alert("Choose an outlet","Select an outlet first.")} accessibilityRole="button"><Text style={s.navText}>▦  Verify QR</Text></Pressable></View>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:C.bg},header:{backgroundColor:C.paper,paddingHorizontal:20,paddingVertical:13,flexDirection:"row",alignItems:"center",gap:10,borderBottomColor:C.line,borderBottomWidth:1},
 brandIcon:{width:34,height:34,borderRadius:10,backgroundColor:"#F2F3ED",borderWidth:1,borderColor:C.line,justifyContent:"center",alignItems:"center"},brandLetter:{color:C.ink,fontSize:23,fontWeight:"700",fontStyle:"italic",lineHeight:27},
 brand:{fontSize:21,fontWeight:"800",letterSpacing:-.7,color:C.ink},dot:{color:C.brick},businessTag:{fontSize:12,fontWeight:"600",color:C.muted},brandSub:{fontSize:8,fontWeight:"700",letterSpacing:1.1,color:C.muted},
 account:{padding:10},accountText:{fontSize:12,color:C.muted,fontWeight:"700"},scroll:{flex:1},content:{padding:20,gap:17,paddingBottom:32},hero:{padding:25,backgroundColor:C.night,borderRadius:20,gap:12,minHeight:235},
 eyebrowInverse:{fontSize:10,letterSpacing:1.4,color:"#AFC7BA",fontWeight:"800"},heroTitle:{fontSize:39,lineHeight:43,fontWeight:"700",letterSpacing:-1,color:"#EEF3ED"},
 heroSubtitle:{color:"#BBCDC3",fontSize:13,lineHeight:20},heroRule:{height:1,backgroundColor:"#425A54",marginTop:12},heroFoot:{fontSize:11,color:"#AAC0B4"},
 sectionLine:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:10},eyebrow:{fontSize:10,fontWeight:"800",letterSpacing:1.25,color:C.pine},time:{fontSize:10,color:C.muted},
 outletChooser:{flexDirection:"row",flexWrap:"wrap",gap:8},outletChip:{borderRadius:9,borderColor:C.line,borderWidth:1,paddingHorizontal:14,paddingVertical:11,backgroundColor:C.paper},outletChipActive:{backgroundColor:C.pine,borderColor:C.pine},outletText:{fontSize:12,color:C.ink,fontWeight:"700"},outletTextActive:{color:C.white},
 availability:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",padding:17,borderRadius:14,backgroundColor:C.paper,borderColor:C.line,borderWidth:1},availabilityTitle:{fontSize:15,fontWeight:"700",color:C.ink,marginTop:6},availabilityDot:{fontSize:10,color:C.muted,fontWeight:"700"},availabilityOpen:{color:C.pine},
 stats:{flexDirection:"row",gap:8},stat:{flex:1,backgroundColor:C.paper,borderColor:C.line,borderWidth:1,borderRadius:13,padding:13,minHeight:105,gap:12},statTitle:{fontSize:9,letterSpacing:.65,color:C.muted,fontWeight:"700"},statValue:{fontSize:29,fontWeight:"700",color:C.pine,letterSpacing:-1},
 current:{borderRadius:17,padding:23,backgroundColor:C.pine,gap:14},currentHead:{flexDirection:"row",justifyContent:"space-between",gap:10},currentBadge:{fontSize:9,color:"#D4E5DA",fontWeight:"700",letterSpacing:.8},
 currentNumber:{fontSize:75,fontWeight:"700",color:"#F5F6EE",lineHeight:78,letterSpacing:-3},currentDesc:{fontSize:12,color:"#D8E5DC",lineHeight:19},
 panel:{backgroundColor:C.paper,borderWidth:1,borderColor:C.line,padding:19,borderRadius:16,gap:12},panelTitle:{fontSize:22,fontWeight:"700",color:C.ink,letterSpacing:-.45},
 muted:{color:C.muted,fontSize:12,lineHeight:19},error:{backgroundColor:"#F9E9E7",borderWidth:1,borderColor:"#DFABA1",padding:14,borderRadius:12,gap:10},errorText:{color:"#963C36",fontSize:12,lineHeight:18},
 action:{minHeight:42,borderRadius:10,paddingHorizontal:14,paddingVertical:11,justifyContent:"center",alignItems:"center",alignSelf:"flex-start",borderWidth:1},solid:{backgroundColor:C.brick,borderColor:C.brick},quiet:{backgroundColor:C.paper,borderColor:C.line},danger:{backgroundColor:"#FCEBE7",borderColor:"#DDC6BE"},
 actionText:{fontSize:12,fontWeight:"700"},solidText:{color:"#FFFFFF"},quietText:{color:C.pine},dangerText:{color:"#9B4E41"},disabled:{opacity:.42},pressed:{opacity:.78},
 row:{padding:17,backgroundColor:C.paper,borderWidth:1,borderColor:C.line,borderRadius:14,gap:12},rowTop:{flexDirection:"row",gap:15,alignItems:"center"},token:{fontSize:35,color:C.pine,fontWeight:"700",letterSpacing:-1},
 rowTitle:{fontSize:14,color:C.ink,fontWeight:"700"},rowActions:{flexDirection:"row",gap:9},empty:{padding:22,borderWidth:1,borderColor:C.line,borderRadius:14,backgroundColor:C.paper},
 waitingRow:{flexDirection:"row",alignItems:"center",gap:14,padding:14,borderRadius:12,borderWidth:1,borderColor:C.line,backgroundColor:C.paper},
 tokenSmall:{fontSize:21,fontWeight:"700",color:C.pine},waitingState:{fontSize:10,marginLeft:"auto",color:C.pine,fontWeight:"700"},
 endNote:{padding:19,borderTopWidth:1,borderTopColor:C.line,gap:6},endNoteTitle:{fontSize:16,fontWeight:"700",color:C.ink},
 bottom:{flexDirection:"row",gap:9,padding:13,backgroundColor:C.paper,borderTopColor:C.line,borderTopWidth:1},navSelected:{flex:1,backgroundColor:C.light,padding:13,borderRadius:10,alignItems:"center"},navSelectedText:{fontSize:12,fontWeight:"700",color:C.pine},nav:{flex:1,padding:13,borderRadius:10,alignItems:"center"},navText:{fontSize:12,fontWeight:"600",color:C.muted}
});
