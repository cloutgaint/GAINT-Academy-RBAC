import React,{useEffect,useState} from "react";
import {View,Text,Pressable,StyleSheet,Alert} from "react-native";
import * as Location from "expo-location";
import api from "../api";

export default function StudentSafetyScreen(){
  const [current,setCurrent]=useState(null);
  const [error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  async function load(){
    try{
      setError("");
      const {data}=await api.get("/api/v1/location/me");
      setCurrent(data);
    }catch(e){
      setError(e?.response?.data?.detail||e.message||"Unable to load your safety status.");
    }
  }
  useEffect(()=>{load()},[]);
  async function share(){
    setBusy(true);
    try{
      const {status}=await Location.requestForegroundPermissionsAsync();
      if(status!=="granted") return Alert.alert("Permission required","Location permission was not granted.");
      const loc=await Location.getCurrentPositionAsync({});
      await api.post("/api/v1/location/update",{
        latitude:loc.coords.latitude,longitude:loc.coords.longitude,accuracy:loc.coords.accuracy||0,
        source:"MOBILE",tracking_context:"TRANSPORT",status:"ACTIVE"
      });
      await load();
      Alert.alert("Updated","Your approved safety location was updated.");
    }catch(e){
      Alert.alert("Update failed",e?.response?.data?.detail||e.message||"Unable to update your location.");
    }finally{
      setBusy(false);
    }
  }
  async function sos(){
    setBusy(true);
    try{
      const {status}=await Location.requestForegroundPermissionsAsync();
      if(status!=="granted") return Alert.alert("Permission required","Location permission was not granted.");
      const loc=await Location.getCurrentPositionAsync({});
      await api.post("/api/v1/sos",{latitude:loc.coords.latitude,longitude:loc.coords.longitude,message:"Student SOS"});
      Alert.alert("SOS sent","Emergency location has been recorded.");
    }catch(e){
      Alert.alert("SOS failed",e?.response?.data?.detail||e.message||"Unable to send the emergency alert.");
    }finally{
      setBusy(false);
    }
  }
  return <View style={s.page}>
    <Text style={s.title}>My Location & Safety</Text>
    <Text style={s.copy}>Location is shared only for approved safety contexts such as school transport, field trips or SOS.</Text>
    {error?<Text style={s.error} onPress={load}>{error} Tap to retry.</Text>:null}
    <View style={s.card}>
      <Text style={s.label}>Current status</Text>
      <Text style={s.value}>{current?.available?current.status:"Location unavailable"}</Text>
      {current?.available&&<><Text>{current.latitude}, {current.longitude}</Text><Text>Context: {current.tracking_context}</Text></>}
    </View>
    <Pressable style={[s.btn,busy&&s.disabled]} onPress={share} disabled={busy}><Text style={s.btnt}>{busy?"Please wait...":"Update safety location"}</Text></Pressable>
    <Pressable style={[s.sos,busy&&s.disabled]} onPress={sos} disabled={busy}><Text style={s.btnt}>SOS / Emergency</Text></Pressable>
  </View>
}
const s=StyleSheet.create({page:{flex:1,padding:20,backgroundColor:"#F4F7FB"},title:{fontSize:24,fontWeight:"900"},copy:{color:"#687C90",lineHeight:20,marginVertical:12},error:{color:"#B42318",backgroundColor:"#FEECEB",padding:10,borderRadius:8,marginBottom:12},card:{backgroundColor:"#fff",padding:18,borderRadius:14,marginBottom:18},label:{color:"#687C90"},value:{fontSize:21,fontWeight:"900",marginVertical:7},btn:{backgroundColor:"#3E63DD",padding:15,borderRadius:12,alignItems:"center",marginBottom:10},sos:{backgroundColor:"#B42318",padding:15,borderRadius:12,alignItems:"center"},disabled:{opacity:.6},btnt:{color:"#fff",fontWeight:"900"}})
