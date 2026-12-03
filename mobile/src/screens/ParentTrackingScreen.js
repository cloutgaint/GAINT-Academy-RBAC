import React,{useEffect,useState} from "react";
import {View,Text,StyleSheet} from "react-native";
import api from "../api";

export default function ParentTrackingScreen(){
  const [loc,setLoc]=useState(null);
  const [child,setChild]=useState(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [reload,setReload]=useState(0);
  useEffect(()=>{
    let active=true;
    async function load(){
      setLoading(true);
      setError("");
      try{
        const {data:children}=await api.get("/api/v1/parents/children");
        if(!active) return;
        if(!children[0]){
          setChild(null);
          setLoc(null);
          return;
        }
        setChild(children[0]);
        const {data:location}=await api.get(`/api/v1/parents/children/${children[0].id}/location`);
        if(active) setLoc(location);
      }catch(e){
        if(active) setError(e?.response?.data?.detail||e.message||"Unable to load child tracking.");
      }finally{
        if(active) setLoading(false);
      }
    }
    load();
    return ()=>{active=false};
  },[reload]);
  if(loading) return <View style={s.center}><Text>Loading tracking...</Text></View>;
  if(error) return <View style={s.center}><Text style={s.error}>{error}</Text><Text style={s.retry} onPress={()=>setReload(x=>x+1)}>Try again</Text></View>;
  return <View style={s.page}>
    <Text style={s.title}>Linked Child</Text>
    <View style={s.card}>
      <Text style={s.name}>{child?.name||"No linked child"}</Text>
      <Text>{child?.relationship||""}</Text>
    </View>
    <Text style={s.title}>Live Safety Status</Text>
    <View style={s.card}>
      {loc?.available?<><Text style={s.status}>{loc.status}</Text><Text>Route: {loc.bus?.route}</Text><Text>Vehicle: {loc.bus?.vehicle}</Text><Text>ETA: {loc.bus?.eta_minutes} min</Text><Text>Location: {loc.latitude}, {loc.longitude}</Text></>:<Text>Location unavailable</Text>}
    </View>
    <View style={s.map}><Text>MAP PREVIEW</Text><Text style={{fontSize:11,textAlign:"center"}}>Connect your production map provider key.</Text></View>
  </View>
}
const s=StyleSheet.create({page:{flex:1,padding:20,backgroundColor:"#F4F7FB"},center:{flex:1,alignItems:"center",justifyContent:"center",padding:24},error:{color:"#B42318",textAlign:"center",marginBottom:14},retry:{color:"#3E63DD",fontWeight:"800"},title:{fontSize:21,fontWeight:"900",marginBottom:10},card:{backgroundColor:"#fff",padding:18,borderRadius:14,marginBottom:20},name:{fontSize:20,fontWeight:"900"},status:{fontSize:22,fontWeight:"900",color:"#2A8A67",marginBottom:8},map:{height:240,borderRadius:14,backgroundColor:"#EAF4FF",alignItems:"center",justifyContent:"center",gap:5}})
