import { useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Linking, StyleSheet, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { CameraView, useCameraPermissions } from "expo-camera";
import { SafeAreaView } from "react-native-safe-area-context";
import api from "../../lib/api";

const C={page:"#F1F2EC",paper:"#FFFCF8",pine:"#23574A",ink:"#193E34",text:"#53685E",border:"#D1DBD0",brick:"#B26F59"};
type Ticket={verified:boolean;entryId:string;outletId:string;tokenNumber:number;verifiedAt:string};
const valid=(token:string)=>/^[A-Za-z0-9_-]{32,64}$/.test(token);

export default function BusinessVerificationScreen(){
 const router=useRouter();
 const params=useLocalSearchParams<{outletId?:string|string[]}>();
 const outletId=Array.isArray(params.outletId)?params.outletId[0]:params.outletId??"";
 const [permission,requestPermission]=useCameraPermissions();
 const [scanning,setScanning]=useState(false);
 const [token,setToken]=useState("");
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 const consumed=useRef(false);
 const redeem=async(value:string)=>{
   const trimmed=value.trim();
   if(consumed.current||busy)return;
   if(!outletId){setError("Choose an outlet in Spotly Business before scanning.");return;}
   if(!valid(trimmed)){setError("That is not a valid Spotly QR token.");return;}
   consumed.current=true;setBusy(true);setScanning(false);setError("");
   try{
      const response=await api.post("/queue/verification/redeem",{token:trimmed,outletId});
      const result=response.data?.data as Ticket;
      if(!result?.verified||result.outletId!==outletId)throw Error("The verification response was incomplete.");
      Alert.alert("Customer verified","Token "+String(result.tokenNumber).padStart(3,"0")+" verified. Return to the queue to complete this visit.",[{text:"Back to queue",onPress:()=>router.replace({pathname:"/business",params:{verifiedEntryId:result.entryId}})}]);
      setToken("");
   }catch(cause){
      setError(cause instanceof Error?cause.message:"Verification could not be confirmed. Return to the queue and refresh before trying again.");
      consumed.current=false;
   }finally{setBusy(false)}
 };
 const start=async()=>{
   setError("");
   if(!permission?.granted){const next=await requestPermission();if(!next.granted){setError("Camera permission was declined. You may enter the token manually.");return}}
   consumed.current=false;setScanning(true);
 };
 return <SafeAreaView style={s.safe}>
   <View style={s.top}><Pressable onPress={()=>router.replace("/business")} style={s.back} accessibilityRole="button"><Text style={s.backText}>← Queue</Text></Pressable><Text style={s.topTitle}>Ticket verification</Text></View>
   <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
    <View style={s.hero}><Text style={s.kicker}>SPOTLY BUSINESS / ONE-TIME VERIFICATION</Text><Text style={s.title}>A real visit.{"\n"}A verified pass.</Text><Text style={s.heroText}>Scan the QR on the customer's phone before completing the visit. Only Spotly's server can approve a token.</Text></View>
    <View style={s.cameraPanel}>
     <View style={s.panelTop}><Text style={s.label}>SECURE QR SCANNER</Text><Text style={s.label}>{scanning?"CAMERA LIVE":"IDLE"}</Text></View>
     {scanning?<View style={s.cameraWrap}><CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{barcodeTypes:["qr"]}} onBarcodeScanned={busy?undefined:(result)=>void redeem(result.data)}/><View pointerEvents="none" style={s.scanFrame}/></View>:<View style={s.cameraIdle}><Text style={s.cameraGlyph}>▦</Text><Text style={s.cameraIdleTitle}>Ready to scan.</Text><Text style={s.cameraIdleDetail}>Position the full customer QR inside the frame.</Text></View>}
     <Pressable disabled={busy} onPress={scanning?()=>setScanning(false):()=>void start()} style={s.button}><Text style={s.buttonText}>{scanning?"Stop camera":"Open camera scanner"}</Text></Pressable>
    </View>
    <View style={s.manual}><Text style={s.label}>MANUAL FALLBACK</Text><Text style={s.manualTitle}>Verification without a camera.</Text><Text style={s.manualDetail}>Enter the complete one-time QR token. A queue number on its own is not sufficient.</Text><TextInput autoCapitalize="none" autoCorrect={false} secureTextEntry placeholder="Paste one-time token" placeholderTextColor="#8A9B90" value={token} onChangeText={setToken} style={s.input} accessibilityLabel="One-time QR verification token"/><Pressable disabled={busy||!valid(token)} onPress={()=>void redeem(token)} style={[s.button,(!valid(token)||busy)&&s.disabled]}><Text style={s.buttonText}>{busy?"Verifying…":"Verify with Spotly"}</Text></Pressable></View>
    {permission&&!permission.granted&&!permission.canAskAgain?<Pressable accessibilityRole="button" style={s.button} onPress={()=>void Linking.openSettings()}><Text style={s.buttonText}>Open camera settings</Text></Pressable>:null}
    {error?<View style={s.error}><Text style={s.errorText}>{error}</Text><Pressable accessibilityRole="button" style={s.back} onPress={()=>router.replace("/business")}><Text style={s.backText}>Refresh queue status</Text></Pressable></View>:null}
    <Text style={s.notice}>Tokens expire quickly and can be redeemed only once. Failed verification never completes a customer visit.</Text>
   </ScrollView>
 </SafeAreaView>
}
const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:C.page},top:{paddingHorizontal:20,paddingVertical:16,flexDirection:"row",alignItems:"center",gap:13,backgroundColor:C.paper,borderBottomWidth:1,borderBottomColor:C.border},back:{padding:7},backText: { fontFamily: "Manrope", fontSize:13,color:C.pine,fontWeight: "700"},topTitle: { fontFamily: "DM Sans", fontSize:15,fontWeight: "600",color:C.ink},
 content:{gap:18,padding:20,paddingBottom:40},hero:{backgroundColor:"#172B2D",borderRadius:19,padding:26,gap:12},kicker: { fontFamily: "Manrope", fontSize:10,fontWeight: "700",letterSpacing:1.2,color:"#B5D2BF"},title: { fontFamily: "DM Sans", color:"#F3F6EF",fontSize:34,lineHeight:39,fontWeight: "600",letterSpacing:-.8},heroText: { fontFamily: "Manrope", color:"#C2D4CA",fontSize:13,lineHeight:21},
 cameraPanel:{backgroundColor:C.paper,borderWidth:1,borderColor:C.border,borderRadius:17,overflow:"hidden",paddingBottom:16},panelTop:{padding:17,flexDirection:"row",justifyContent:"space-between",borderBottomWidth:1,borderColor:C.border},label: { fontFamily: "Manrope", fontSize:10,letterSpacing:1.1,color:C.pine,fontWeight: "700"},
 cameraWrap:{height:320,margin:16,backgroundColor:"#101B1C",borderRadius:14,overflow:"hidden",alignItems:"center",justifyContent:"center"},scanFrame:{height:206,width:206,borderColor:"#C9E6D5",borderWidth:2,borderRadius:24},
 cameraIdle:{height:252,alignItems:"center",justifyContent:"center",gap:12},cameraGlyph: { fontFamily: "DM Sans", fontSize:66,color:C.pine},cameraIdleTitle: { fontFamily: "DM Sans", fontSize:23,fontWeight: "600",color:C.ink},cameraIdleDetail: { fontFamily: "Manrope", color:C.text,fontSize:12,textAlign:"center"},
 button:{marginHorizontal:16,marginTop:10,borderRadius:11,backgroundColor:C.pine,padding:15,alignItems:"center",justifyContent:"center",minHeight:48},buttonText: { fontFamily: "Manrope", color:"#FFFCF8",fontSize:13,fontWeight: "700"},disabled:{opacity:.45},
 manual:{backgroundColor:C.paper,borderRadius:17,borderColor:C.border,borderWidth:1,padding:18,gap:11},manualTitle: { fontFamily: "DM Sans", fontSize:21,color:C.ink,fontWeight: "600"},manualDetail: { fontFamily: "Manrope", fontSize:12,color:C.text,lineHeight:20},input: { fontFamily: "Manrope", minHeight:50,borderWidth:1,borderColor:C.border,borderRadius:10,backgroundColor:"#F5F5EF",paddingHorizontal:14,color:C.ink,fontSize:14},
 error:{padding:17,borderWidth:1,borderColor:"#D5ADA4",backgroundColor:"#FBE9E6",borderRadius:12},errorText: { fontFamily: "Manrope", color:"#A34A3A",fontSize:12,lineHeight:19},
 notice: { fontFamily: "Manrope", fontSize:11,color:C.text,lineHeight:18,textAlign:"center"}
});
