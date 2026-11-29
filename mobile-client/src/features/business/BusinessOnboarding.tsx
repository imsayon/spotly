import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as Location from "expo-location";
import api from "../../lib/api";
import { createOrResumeBusiness } from "./workspace";

type Merchant={id:string;name:string;category?:string};
type Stage="business"|"outlet";
const C={bg:"#F8FAF4",paper:"#FFFFFF",ink:"#193E34",pine:"#245949",muted:"#6A8174",brick:"#B97961",line:"#D4DED2"};
const CATEGORIES=["Food & Beverage","Grocery","Pharmacy","Retail","Salon & Spa","Other"];
type Props={merchant:Merchant|null;onComplete:()=>void};
export default function BusinessOnboarding({merchant,onComplete}:Props){
 const [stage,setStage]=useState<Stage>(merchant?"outlet":"business");
 const [name,setName]=useState(merchant?.name??""),[category,setCategory]=useState(merchant?.category??"Food & Beverage"),[description,setDescription]=useState("");
 const [merchantId,setMerchantId]=useState(merchant?.id??"");
 const [outletName,setOutletName]=useState(""),[address,setAddress]=useState(""),[latitude,setLatitude]=useState(""),[longitude,setLongitude]=useState(""),[saving,setSaving]=useState(false),[error,setError]=useState("");
 const [openTime,setOpenTime]=useState("09:00"),[closeTime,setCloseTime]=useState("21:00");
 async function saveBusiness(){
  if(saving)return;
  if(name.trim().length<2)return setError("Enter the business name.");
  if(!CATEGORIES.includes(category))return setError("Choose a valid business category.");
  setSaving(true);setError("");
  try{
   const business=await createOrResumeBusiness(path=>api.get(path),()=>api.post("/merchant",{name:name.trim(),category,description:description.trim()||undefined}));
   const id=business?.id;
   if(!id)throw new Error("The business could not be created.");
   setMerchantId(id);setStage("outlet");
  }catch(e){setError(e instanceof Error?e.message:"Business could not be saved.")}
  finally{setSaving(false)}
 }
 async function getLocation(){
  try{
   const p=await Location.requestForegroundPermissionsAsync();
   if(!p.granted){setError("Location permission is off. You can enter coordinates instead.");return}
   const l=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
   setLatitude(l.coords.latitude.toFixed(6));setLongitude(l.coords.longitude.toFixed(6));setError("");
  }catch(e){setError(e instanceof Error?e.message:"Unable to read your position.")}
 }
 async function createOutlet(){
  if(saving)return;
  if(!merchantId||outletName.trim().length<2||address.trim().length<4)return setError("Enter a valid outlet name and address.");
  const lat=latitude.trim()!==""?Number(latitude):undefined;
  const lng=longitude.trim()!==""?Number(longitude):undefined;
  if((lat===undefined)!==(lng===undefined)||(lat!==undefined&&(!Number.isFinite(lat)||lat< -90||lat>90))||(lng!==undefined&&(!Number.isFinite(lng)||lng< -180||lng>180)))return setError("Enter valid latitude and longitude together, or leave both blank.");
  if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(openTime)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(closeTime))return setError("Opening and closing times must use HH:MM.");
  setSaving(true);setError("");
  try{
   await api.post("/outlet",{merchantId,name:outletName.trim(),address:address.trim(),openTime,closeTime,...(lat!==undefined&&lng!==undefined?{lat,lng}:{})});
   Alert.alert("Outlet ready","Your new outlet is available to configure. Manage queue acceptance in Spotly Business.",[{text:"Open workspace",onPress:onComplete}]);
  }catch(e){setError(e instanceof Error?e.message:"Unable to create outlet.")}
  finally{setSaving(false)}
 }
 const field=(label:string,value:string,change:(s:string)=>void,hint:string,opts?:{keyboardType?:"default"|"numeric"})=>
  <View style={s.field}><Text style={s.label}>{label}</Text><TextInput accessibilityLabel={label} editable={!saving} style={s.input} value={value} onChangeText={change} placeholder={hint} placeholderTextColor="#A1AFA5" autoCapitalize="sentences" keyboardType={opts?.keyboardType||"default"}/></View>;
 return <View style={s.root}><View style={s.hero}><Text style={s.kicker}>SPOTLY BUSINESS / SETUP</Text><Text style={s.heroTitle}>{stage==="business"?"Make a place for your business.":"Bring your first outlet online."}</Text><Text style={s.heroSub}>A few essentials to make sure customers find the right counter.</Text><View style={s.progress}><View style={s.progressActive}/><View style={stage==="outlet"?s.progressActive:s.progressIdle}/></View></View>
 {error?<View style={s.error}><Text style={s.errorText}>{error}</Text></View>:null}
 {stage==="business"?<View style={s.form}><Text style={s.heading}>The business.</Text>{field("Business name",name,setName,"Your business name")}<Text style={s.label}>CATEGORY</Text><View style={s.chips}>{CATEGORIES.map(c=><Pressable key={c} onPress={()=>setCategory(c)} style={[s.chip,category===c&&s.chipActive]}><Text style={[s.chipText,category===c&&s.chipTextActive]}>{c}</Text></Pressable>)}</View>{field("Description (optional)",description,setDescription,"A brief introduction")}<Pressable disabled={saving} onPress={()=>void saveBusiness()} style={[s.primary,saving&&s.disabled]}><Text style={s.primaryText}>{saving?"Saving…":"Continue to outlet setup →"}</Text></Pressable></View>:
 <View style={s.form}><Text style={s.heading}>Your first outlet.</Text>{field("Outlet name",outletName,setOutletName,"Main store, café, branch…")}{field("Full address",address,setAddress,"Street, area, city")}<View style={s.row}>{field("Opening time",openTime,setOpenTime,"09:00")}{field("Closing time",closeTime,setCloseTime,"21:00")}</View><Text style={s.label}>MAP POSITION (OPTIONAL)</Text><Pressable onPress={()=>void getLocation()} style={s.secondary}><Text style={s.secondaryText}>⌖ Use current location</Text></Pressable><View style={s.row}>{field("Latitude",latitude,setLatitude,"12.900", {keyboardType:"numeric"})}{field("Longitude",longitude,setLongitude,"77.600", {keyboardType:"numeric"})}</View><Text style={s.notice}>Accurate coordinates help visitors find this outlet. You can update them in Manage outlets.</Text><Pressable disabled={saving} onPress={()=>void createOutlet()} style={[s.primary,saving&&s.disabled]}><Text style={s.primaryText}>{saving?"Creating…":"Create outlet and open queue →"}</Text></Pressable></View>}
 <Text style={s.endnote}>Finish setup to start reviewing customer requests.</Text></View>;
}
const s=StyleSheet.create({
 root:{gap:18},hero:{padding:23,backgroundColor:"#182B2D",borderRadius:18,gap:12},kicker: { fontFamily: "Manrope", fontSize:10,color:"#B4D5BC",letterSpacing:1.15,fontWeight: "700"},heroTitle: { fontFamily: "DM Sans", fontSize:31,lineHeight:36,fontWeight: "600",color:"#F5F6F0",letterSpacing:-.6},heroSub: { fontFamily: "Manrope", fontSize:12,color:"#C2D5C7",lineHeight:20},progress:{flexDirection:"row",gap:7,marginTop:13},progressActive:{height:4,flex:1,backgroundColor:"#B5D6BC",borderRadius:4},progressIdle:{height:4,flex:1,backgroundColor:"#4A6259",borderRadius:4},
 form:{padding:22,borderRadius:17,backgroundColor:C.paper,borderColor:C.line,borderWidth:1,gap:14},heading: { fontFamily: "DM Sans", fontSize:24,fontWeight: "600",color:C.ink,marginBottom:5},field:{flex:1,gap:7},label: { fontFamily: "Manrope", fontSize:10,letterSpacing:.8,color:C.pine,fontWeight: "700"},input: { fontFamily: "Manrope", minHeight:48,borderRadius:10,borderColor:C.line,borderWidth:1,paddingHorizontal:13,fontSize:13,color:C.ink,backgroundColor:C.bg},chips:{flexDirection:"row",flexWrap:"wrap",gap:7},chip:{paddingHorizontal:12,paddingVertical:9,borderRadius:22,backgroundColor:C.bg,borderColor:C.line,borderWidth:1},chipActive:{backgroundColor:C.pine,borderColor:C.pine},chipText: { fontFamily: "Manrope", fontSize:11,fontWeight: "700",color:C.ink},chipTextActive:{color:"#FFF"},row:{flexDirection:"row",gap:9},primary:{borderRadius:11,backgroundColor:C.pine,minHeight:49,justifyContent:"center",alignItems:"center",marginTop:10,padding:12},primaryText: { fontFamily: "Manrope", color:"#FFF",fontSize:12,fontWeight: "700"},secondary:{alignSelf:"flex-start",borderWidth:1,borderColor:C.line,paddingHorizontal:12,paddingVertical:10,borderRadius:10},secondaryText: { fontFamily: "Manrope", color:C.pine,fontSize:12,fontWeight: "700"},disabled:{opacity:.5},notice: { fontFamily: "Manrope", fontSize:11,color:C.muted,lineHeight:18},endnote: { fontFamily: "Manrope", fontSize:11,color:C.muted,lineHeight:18,paddingHorizontal:5},error:{backgroundColor:"#FBECE7",borderWidth:1,borderColor:"#DCAEA0",borderRadius:10,padding:15},errorText: { fontFamily: "Manrope", fontSize:12,color:"#A35043"}
});
