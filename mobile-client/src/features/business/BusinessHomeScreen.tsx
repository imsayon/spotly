import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Image, ActivityIndicator, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import api from "../../lib/api";
import BusinessOnboarding from "./BusinessOnboarding";
import { readWorkspace, type BusinessSnapshot } from "./workspace";
import { useAuth } from "../../providers/AuthProvider";

const C={bg:"#F1F2EC",paper:"#FDFBF5",ink:"#193E34",pine:"#23574A",light:"#E4EDE5",line:"#D1DAD0",muted:"#667B72",brick:"#B16D58",blue:"#8CA4B2",white:"#FFFFFF",night:"#18292C"};
const number=(n:number)=>String(n).padStart(3,"0");
function Action({label,onPress,disabled=false,kind="solid"}:{label:string;onPress:()=>void;disabled?:boolean;kind?:"solid"|"quiet"|"danger"}){
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.action,kind==="solid"?s.solid:kind==="danger"?s.danger:s.quiet,disabled&&s.disabled,pressed&&s.pressed]}><Text style={[s.actionText,kind==="solid"?s.solidText:kind==="danger"?s.dangerText:s.quietText]}>{label}</Text></Pressable>;
}
export default function BusinessHomeScreen(){
 const router=useRouter(),{user,loading:authLoading,identityError,signOut}=useAuth();
 const [snapshot,setSnapshot]=useState<BusinessSnapshot|null>(null),[outletId,setOutletId]=useState(""),[busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[stale,setStale]=useState(false),[error,setError]=useState("");
 const fetchId=useRef(0), mutation=useRef(false), selectedId=useRef(""), inFlight=useRef(false);
 const selected=snapshot?.outlets.find(o=>o.id===outletId);
 const entries=(snapshot?.queue??[]).filter(q=>q.outletId===selected?.id);
 const pending=entries.filter(x=>x.status==="PENDING_ACCEPTANCE");
 const waiting=entries.filter(x=>x.status==="WAITING");
 const called=entries.find(x=>x.status==="CALLED");
 const blocked=busy||loading||stale||authLoading||!!identityError;
 useEffect(()=>{setSnapshot(null);setOutletId("");selectedId.current="";fetchId.current++},[user?.id]);
 const load=useCallback(async(silent=false,desired=selectedId.current)=>{
  if(!user||authLoading||identityError){setLoading(false);return}
  if(silent&&inFlight.current)return;
  const seq=++fetchId.current;
  inFlight.current=true;
  if(!silent)setLoading(true);
  setStale(true);setError("");
  try{
   const result=await readWorkspace(path=>api.get(path),desired,()=>seq===fetchId.current);
   if(!result)return;
   selectedId.current=result.outletId;setOutletId(result.outletId);setSnapshot(result);setStale(false);
  }catch(e){
   if(seq===fetchId.current)setError(e instanceof Error?e.message:"Could not refresh this outlet. Try again before changing the queue.");
  }finally{if(seq===fetchId.current){inFlight.current=false;setLoading(false)}}
 },[user,authLoading,identityError]);
 useFocusEffect(useCallback(()=>{
   void load();
   const timer=setInterval(()=>{if(AppState.currentState==="active"&&!mutation.current)void load(true)},20_000);
   const subscription=AppState.addEventListener("change",state=>{
    if(state==="active")void load();
    else{fetchId.current++;inFlight.current=false;setStale(true)}
   });
   return()=>{fetchId.current++;inFlight.current=false;clearInterval(timer);subscription.remove()}
 },[load]));
 const changeOutlet=(id:string)=>{
  if(mutation.current||id===selectedId.current)return;
  selectedId.current=id;setOutletId(id);void load(false,id);
 };
 const mutate=async(label:string,method:"post"|"patch",url:string,body?:object)=>{
  if(mutation.current||busy||loading||stale||authLoading||identityError||!user||!selected)return;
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
 const logout=()=>Alert.alert("Sign out?","Leave your business workspace?",[{text:"Stay",style:"cancel"},{text:"Sign out",style:"destructive",onPress:()=>void signOut().catch(()=>Alert.alert("Could not sign out","Check your connection and try again."))}]);
 return <SafeAreaView style={s.safe}>
   <View style={s.header}>
     <Image source={require("../../../assets/spotly-business-icon.png")} style={{width:36,height:36}}/>
     <View style={{flex:1}}><Text style={s.brand}>spotly<Text style={s.dot}>.</Text> <Text style={s.businessTag}>business</Text></Text><Text style={s.brandSub}>YOUR FRONT DESK, ORGANIZED</Text></View>
     {user?<Pressable onPress={logout} accessibilityRole="button" style={s.account}><Text style={s.accountText}>Sign out</Text></Pressable>:null}
   </View>
   <ScrollView style={s.scroll} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={loading&&!!snapshot} onRefresh={()=>void load()} tintColor={C.pine}/>}>
     {!snapshot?.merchant?<View style={s.hero}><Text style={s.eyebrow}>BUILT AROUND YOUR FRONT DESK</Text><Text style={s.heroTitle}>Good service.{'\n'}A little more{'\n'}order.</Text><Text style={s.heroSubtitle}>A considered space for the day's requests, calls and visits. Keep your counter and your customers in sync.</Text><View style={s.deskPreview} accessible accessibilityLabel="Business workflow: review a request, call a customer, verify their pass"><View style={s.deskPreviewHead}><Text style={s.eyebrowInverse}>ONE VISIT, FROM START TO FINISH</Text><Text style={s.deskPreviewMark}>↗</Text></View>{["Review the request", "Call the next customer", "Verify. Then complete."].map((title,i)=><View key={title} style={s.deskStep}><Text style={s.deskStepNumber}>{String(i+1).padStart(2,"0")}</Text><Text style={s.deskStepTitle}>{title}</Text><Text style={s.deskStepArrow}>→</Text></View>)}</View></View>:<View style={s.workspaceHeading}><View style={s.workspaceTopline}><Text style={s.eyebrow}>THE FRONT DESK</Text><Text style={s.time}>{new Date().toLocaleDateString(undefined,{day:"numeric",month:"short"}).toUpperCase()}</Text></View><Text style={s.workspaceTitle}>{snapshot.merchant.name}</Text><Text style={s.muted}>A clear view of every request and every turn.</Text></View>}
     {authLoading||loading&&!snapshot?<View style={s.panel}><ActivityIndicator color={C.pine}/><Text style={s.muted}>Loading your workspace…</Text></View>:null}
     {!authLoading&&!user?<View style={s.panel}><Text style={s.panelTitle}>Your business account.</Text><Text style={s.muted}>Sign in to manage outlets, accept requests and call the next person.</Text><Action label="Sign in to Spotly Business" onPress={()=>router.push({pathname:"/sign-in",params:{returnTo:"/business"}})}/></View>:null}
     {identityError?<View style={s.error}><Text style={s.errorText}>{identityError}</Text></View>:null}
     {(error||stale)&&<View style={s.error}><Text style={s.errorText}>{error||"Refreshing the latest queue status…"}</Text><Action label="Refresh status" kind="quiet" onPress={()=>void load()}/></View>}
     {user&&snapshot?.merchant===null?<BusinessOnboarding merchant={null} onComplete={()=>void load()}/>:null}
     {user&&snapshot?.merchant&&snapshot.outlets.length===0?<BusinessOnboarding merchant={snapshot.merchant} onComplete={()=>void load()}/>:null}
     {user&&snapshot?.merchant&&snapshot.outlets.length>0&&<>
       <View style={s.sectionLine}><Text style={s.eyebrow}>CURRENT OUTLET</Text><Text style={s.time}>{snapshot.updated?"Checked "+new Date(snapshot.updated).toLocaleTimeString([], {hour:"numeric",minute:"2-digit"}):"Never updated"}</Text></View>
       <View style={s.outletChooser}>{snapshot.outlets.map(o=><Pressable key={o.id} accessibilityRole="button" accessibilityState={{selected:o.id===selected?.id}} style={[s.outletChip,o.id===selected?.id&&s.outletChipActive]} onPress={()=>void changeOutlet(o.id)}><Text style={[s.outletText,o.id===selected?.id&&s.outletTextActive]}>{o.name}</Text></Pressable>)}</View>
       {selected?<View style={s.availability}><View><Text style={s.eyebrow}>OUTLET STATUS</Text><Text style={s.availabilityTitle}>{selected.isActive?"Accepting requests":"Requests paused"}</Text></View><Text style={[s.availabilityDot,selected.isActive&&s.availabilityOpen]}>{selected.isActive?"● REQUESTS ON":"● PAUSED"}</Text></View>:null}
       <View style={s.stats} accessibilityLabel="Current outlet queue summary">
         <View style={s.stat}><Text style={s.statTitle}>TO REVIEW</Text><Text style={s.statValue}>{String(pending.length).padStart(2,"0")}</Text></View>
         <View style={s.stat}><Text style={s.statTitle}>WAITING</Text><Text style={s.statValue}>{String(waiting.length).padStart(2,"0")}</Text></View>
         <View style={s.stat}><Text style={s.statTitle}>CALLED</Text><Text style={s.statValue}>{called?number(called.tokenNumber):"—"}</Text></View>
       </View>
       <View style={s.current}><View style={s.currentHead}><Text style={s.eyebrowInverse}>THE CURRENT CALL</Text><Text style={s.currentBadge}>{called?"CALLED":"NO ACTIVE CALL"}</Text></View><View style={s.currentBody}><Text style={s.currentNumber}>{called?number(called.tokenNumber):"—"}</Text><View style={s.currentSummary}><Text style={s.currentTitle}>{called?"The next visit.":"Room for the next."}</Text><Text style={s.currentDesc}>{called?"Called to the counter. Verify their pass before completing.":"Your next call comes from the confirmed waiting line."}</Text></View></View><Action label="Call next confirmed customer" disabled={!selected||!!called||waiting.length===0||blocked} onPress={()=>action("Call next customer","post","/queue/outlet/"+(selected?.id??"")+"/advance")}/></View>
       <View style={s.sectionLine}><Text style={s.eyebrow}>REQUESTS TO REVIEW</Text><Text style={s.time}>{pending.length} pending</Text></View>
       {pending.length===0?<View style={s.empty}><Text style={s.muted}>No new requests at this outlet.</Text></View>:pending.map(x=><View key={x.id} style={s.row}><View style={s.rowTop}><Text style={s.token}>{number(x.tokenNumber)}</Text><View style={{flex:1}}><Text style={s.rowTitle}>New request</Text><Text style={s.muted}>Awaiting acceptance</Text></View></View><View style={s.rowActions}><Action label="Accept" disabled={blocked} onPress={()=>action("Accept request","patch","/queue/entry/"+x.id+"/accept",{outletId:selected?.id})}/><Action label="Decline" kind="danger" disabled={blocked} onPress={()=>action("Decline request","patch","/queue/entry/"+x.id+"/reject",{outletId:selected?.id})}/></View></View>)}
       <View style={s.sectionLine}><Text style={s.eyebrow}>CONFIRMED WAITING</Text><Text style={s.time}>{waiting.length} in line</Text></View>
       {waiting.length===0?<View style={s.empty}><Text style={s.muted}>The waiting line is clear.</Text></View>:waiting.map(x=><View key={x.id} style={s.waitingRow}><Text style={s.tokenSmall}>{number(x.tokenNumber)}</Text><Text style={s.rowTitle}>Confirmed spot</Text><Text style={s.waitingState}>WAITING</Text></View>)}
       {called?<View style={s.panel}><Text style={s.eyebrow}>VERIFY BEFORE SERVING</Text><Text style={s.panelTitle}>Token {number(called.tokenNumber)}</Text><Text style={s.muted}>Scan the customer's one-time QR. Do not mark a visit served based only on the displayed number.</Text><Action label="Verify customer QR" onPress={()=>router.push({pathname:"/business-verify",params:{outletId:selected?.id??""}})}/><Action label="Mark served" disabled={snapshot.verifiedEntryId!==called.id||blocked} onPress={()=>action("Mark served","patch","/queue/entry/"+called.id+"/served",{outletId:selected?.id})}/><Action label="Mark missed" kind="danger" disabled={blocked} onPress={()=>action("Mark missed","patch","/queue/entry/"+called.id+"/missed",{outletId:selected?.id})}/></View>:null}
       <View style={s.endNote}><Text style={s.endNoteTitle}>One queue. One shared status.</Text><Text style={s.muted}>Pull down to refresh your queue. Actions pause while the latest status is unavailable.</Text></View>
     </>}
   </ScrollView>
   <View style={s.bottom}><Pressable style={s.navSelected} onPress={()=>void load()} accessibilityRole="button"><Text style={s.navSelectedText}>Queue</Text></Pressable><Pressable style={s.nav} onPress={()=>selected?router.push({pathname:"/business-verify",params:{outletId:selected.id}}):Alert.alert("Choose an outlet","Select an outlet first.")} accessibilityRole="button"><Text style={s.navText}>▦  Verify QR</Text></Pressable><Pressable style={s.nav} accessibilityRole="button" onPress={()=>router.push("/business-manage")}><Text style={s.navText}>Manage</Text></Pressable></View>
 </SafeAreaView>;
}
const s=StyleSheet.create({
 workspaceHeading:{gap:10,paddingVertical:5},workspaceTopline:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:10},workspaceTitle:{fontFamily:"DM Sans",fontWeight:"600",fontSize:34,lineHeight:39,letterSpacing:-1.2,color:C.ink},
 deskPreview:{borderRadius:18,backgroundColor:C.night,padding:21,marginTop:5},deskPreviewHead:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingBottom:19,gap:10},deskPreviewMark:{fontFamily:"DM Sans",fontSize:24,color:"#D0E3CF"},deskStep:{flexDirection:"row",alignItems:"center",gap:15,borderTopWidth:1,borderTopColor:"#3C5350",paddingVertical:18},deskStepNumber:{fontFamily:"DM Sans",fontSize:16,color:"#9DB6A7"},deskStepTitle:{fontFamily:"Manrope",fontSize:13,color:"#F1F3EB",flex:1,fontWeight:"600"},deskStepArrow:{fontSize:18,color:"#9DB6A7"},
 currentBody:{flexDirection:"row",alignItems:"center",gap:19},currentSummary:{flex:1,gap:7,borderLeftWidth:1,borderLeftColor:"#48625B",paddingLeft:17},currentTitle:{fontFamily:"DM Sans",fontSize:21,fontWeight:"600",color:"#F1F3EB",letterSpacing:-.5},

 safe:{flex:1,backgroundColor:C.bg},header:{backgroundColor:C.paper,paddingHorizontal:20,paddingVertical:13,flexDirection:"row",alignItems:"center",gap:10,borderBottomColor:C.line,borderBottomWidth:1},
 brandIcon:{width:34,height:34,borderRadius:10,backgroundColor:"#F2F3ED",borderWidth:1,borderColor:C.line,justifyContent:"center",alignItems:"center"},brandLetter: { fontFamily: "DM Sans", color:C.ink,fontSize:23,fontWeight: "600",fontStyle:"italic",lineHeight:27},
 brand: { fontFamily: "DM Sans", fontSize:21,fontWeight: "600",letterSpacing:-.7,color:C.ink},dot:{color:C.brick},businessTag: { fontFamily: "Manrope", fontSize:12,fontWeight:"600",color:C.muted},brandSub: { fontFamily: "Manrope", fontSize:8,fontWeight: "700",letterSpacing:1.1,color:C.muted},
 account:{padding:10},accountText: { fontFamily: "Manrope", fontSize:12,color:C.muted,fontWeight: "700"},scroll:{flex:1},content:{padding:20,gap:17,paddingBottom:32},hero:{paddingTop:5,gap:17},
 eyebrowInverse: { fontFamily: "Manrope", fontSize:10,letterSpacing:1.4,color:"#AFC7BA",fontWeight: "700"},heroTitle: { fontFamily: "DM Sans", fontSize:47,lineHeight:49,fontWeight: "600",letterSpacing:-1.8,color:C.ink},
 heroSubtitle: { fontFamily: "Manrope", color:C.muted,fontSize:13,lineHeight:22,maxWidth:350},heroRule:{height:1,backgroundColor:"#425A54",marginTop:12},heroFoot: { fontFamily: "Manrope", fontSize:11,color:"#AAC0B4"},
 sectionLine:{flexDirection:"row",justifyContent:"space-between",alignItems:"center",marginTop:10},eyebrow: { fontFamily: "Manrope", fontSize:10,fontWeight: "700",letterSpacing:1.25,color:C.pine},time: { fontFamily: "Manrope", fontSize:10,color:C.muted},
 outletChooser:{flexDirection:"row",flexWrap:"wrap",gap:8},outletChip:{borderRadius:9,borderColor:C.line,borderWidth:1,paddingHorizontal:14,paddingVertical:11,backgroundColor:C.paper},outletChipActive:{backgroundColor:C.pine,borderColor:C.pine},outletText: { fontFamily: "Manrope", fontSize:12,color:C.ink,fontWeight: "700"},outletTextActive:{color:C.white},
 availability:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",padding:17,borderRadius:14,backgroundColor:C.paper,borderColor:C.line,borderWidth:1},availabilityTitle: { fontFamily: "DM Sans", fontSize:15,fontWeight: "600",color:C.ink,marginTop:6},availabilityDot: { fontFamily: "Manrope", fontSize:10,color:C.muted,fontWeight: "700"},availabilityOpen:{color:C.pine},
 stats:{flexDirection:"row",backgroundColor:C.paper,borderWidth:1,borderColor:C.line,borderRadius:16,overflow:"hidden"},stat:{flex:1,borderRightWidth:1,borderColor:C.line,padding:15,minHeight:104,gap:13},statTitle: { fontFamily: "DM Sans", fontSize:9,letterSpacing:.65,color:C.muted,fontWeight: "600"},statValue: { fontFamily: "DM Sans", fontSize:29,fontWeight: "600",color:C.pine,letterSpacing:-1},
 current:{borderRadius:18,padding:22,backgroundColor:C.night,gap:21},currentHead:{flexDirection:"row",justifyContent:"space-between",gap:10},currentBadge: { fontFamily: "Manrope", fontSize:9,color:"#D4E5DA",fontWeight: "700",letterSpacing:.8},
 currentNumber: { fontFamily: "DM Sans", fontSize:84,fontWeight: "600",color:"#D0E3CF",lineHeight:92,letterSpacing:-4},currentDesc: { fontFamily: "Manrope", fontSize:12,color:"#D8E5DC",lineHeight:19},
 panel:{backgroundColor:C.paper,borderWidth:1,borderColor:C.line,padding:19,borderRadius:16,gap:12},panelTitle: { fontFamily: "DM Sans", fontSize:22,fontWeight: "600",color:C.ink,letterSpacing:-.45},
 muted: { fontFamily: "Manrope", color:C.muted,fontSize:12,lineHeight:19},error:{backgroundColor:"#F9E9E7",borderWidth:1,borderColor:"#DFABA1",padding:14,borderRadius:12,gap:10},errorText: { fontFamily: "Manrope", color:"#963C36",fontSize:12,lineHeight:18},
 action:{minHeight:48,borderRadius:10,paddingHorizontal:14,paddingVertical:11,justifyContent:"center",alignItems:"center",alignSelf:"flex-start",borderWidth:1},solid:{backgroundColor:C.brick,borderColor:C.brick},quiet:{backgroundColor:C.paper,borderColor:C.line},danger:{backgroundColor:"#FCEBE7",borderColor:"#DDC6BE"},
 actionText: { fontFamily: "Manrope", fontSize:12,fontWeight: "700"},solidText:{color:"#FFFFFF"},quietText:{color:C.pine},dangerText:{color:"#9B4E41"},disabled:{opacity:.42},pressed:{opacity:.78},
 row:{padding:17,backgroundColor:C.paper,borderWidth:1,borderColor:C.line,borderRadius:14,gap:12},rowTop:{flexDirection:"row",gap:15,alignItems:"center"},token: { fontFamily: "DM Sans", fontSize:35,color:C.pine,fontWeight: "600",letterSpacing:-1},
 rowTitle: { fontFamily: "DM Sans", fontSize:14,color:C.ink,fontWeight: "600"},rowActions:{flexDirection:"row",gap:9},empty:{padding:22,borderWidth:1,borderColor:C.line,borderRadius:14,backgroundColor:C.paper},
 waitingRow:{flexDirection:"row",alignItems:"center",gap:14,padding:14,borderRadius:12,borderWidth:1,borderColor:C.line,backgroundColor:C.paper},
 tokenSmall: { fontFamily: "DM Sans", fontSize:21,fontWeight: "600",color:C.pine},waitingState: { fontFamily: "Manrope", fontSize:10,marginLeft:"auto",color:C.pine,fontWeight: "700"},
 endNote:{padding:19,borderTopWidth:1,borderTopColor:C.line,gap:6},endNoteTitle: { fontFamily: "DM Sans", fontSize:16,fontWeight: "600",color:C.ink},
 bottom:{flexDirection:"row",gap:9,padding:13,backgroundColor:C.paper,borderTopColor:C.line,borderTopWidth:1},navSelected:{flex:1,backgroundColor:C.light,padding:13,borderRadius:10,alignItems:"center"},navSelectedText: { fontFamily: "Manrope", fontSize:12,fontWeight: "700",color:C.pine},nav:{flex:1,padding:13,borderRadius:10,alignItems:"center"},navText: { fontFamily: "Manrope", fontSize:12,fontWeight:"600",color:C.muted}
});
