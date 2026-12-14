import React,{useEffect,useState} from "react";
import {View,Text,StyleSheet,ScrollView,Pressable,ActivityIndicator} from "react-native";
import api from "../api";

export default function ParentTrackingScreen(){
  const [children,setChildren]=useState([]);
  const [child,setChild]=useState(null);
  useEffect(()=>{
    api.get("/api/v1/parents/children").then(async r=>{
      if(r.data[0]){
        setChild(r.data[0]);
        const x=await api.get(`/api/v1/parents/children/${r.data[0].id}/location`);
        setLoc(x.data);
      }
    });
  },[]);
  return <View style={s.page}>
    <Text style={s.title}>Linked Child</Text>
    <View style={s.card}>
      <Text style={s.name}>{child?.name||"Loading..."}</Text>
      <Text>{child?.relationship||""}</Text>
    </View>
    <Text style={s.title}>Live Safety Status</Text>
    {error?<View style={s.error}><Text>{error}</Text></View>:null}
    <View style={s.card}>
      {loading?<ActivityIndicator/>:loc?.available?<><Text style={s.name}>{loc.name}</Text><Text style={s.status}>{loc.status||"ACTIVE"}</Text><Text>Tracking: {loc.tracking_context||"—"}</Text><Text>Accuracy: {loc.accuracy==null?"—":Math.round(loc.accuracy)+" m"}</Text><Text>Location: {loc.latitude}, {loc.longitude}</Text><Text>Last updated: {loc.recorded_at?new Date(loc.recorded_at).toLocaleString():"—"}</Text></>:<Text>{child?"Location is currently unavailable for this child.":"Select a linked child to view location."}</Text>}
    </View>
    <View style={s.map}><Text>MAP PREVIEW</Text><Text style={s.mapNote}>Connect the production map provider for native map rendering.</Text></View>
  </ScrollView>
}
const s=StyleSheet.create({page:{flex:1,padding:20,backgroundColor:"#F4F7FB"},title:{fontSize:21,fontWeight:"900",marginBottom:10},card:{backgroundColor:"#fff",padding:18,borderRadius:14,marginBottom:20},name:{fontSize:20,fontWeight:"900"},status:{fontSize:22,fontWeight:"900",color:"#2A8A67",marginBottom:8},map:{height:240,borderRadius:14,backgroundColor:"#EAF4FF",alignItems:"center",justifyContent:"center",gap:5}})
