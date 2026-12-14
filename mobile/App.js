import React,{useEffect,useState} from "react";
import {ActivityIndicator,StyleSheet,View,Text,Pressable} from "react-native";
import {NavigationContainer} from "@react-navigation/native";
import {createNativeStackNavigator} from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api,{onSessionExpired} from "./src/api";
import {restoreToken,clearToken} from "./src/session";
import LoginScreen from "./src/screens/LoginScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import StudentSafetyScreen from "./src/screens/StudentSafetyScreen";
import ParentTrackingScreen from "./src/screens/ParentTrackingScreen";

const Stack=createNativeStackNavigator();

export default function App(){
  const [session,setSession]=useState(undefined);
  const [restoreError,setRestoreError]=useState("");
  const [retry,setRetry]=useState(0);

  useEffect(()=>{
    async function restoreSession(){
      try{
        await AsyncStorage.multiRemove(["gaint_token","gaint_user"]);
        const token=await restoreToken();
        if(!token){setSession(null);return;}
        const {data}=await api.get("/api/v1/auth/me");
        setSession(data);
      }catch(error){
        if(error.response?.status===401){
          try{await clearToken();setSession(null);}catch{setRestoreError("Unable to clear saved session. Please retry.");}
        }else setRestoreError("Unable to verify your saved session. Check your connection and retry.");
      }
    }
    setRestoreError("");
    restoreSession();
  },[retry]);

  useEffect(()=>onSessionExpired(()=>setSession(null)),[]);

  if(session===undefined && restoreError){
    return <View style={styles.loading}><Text>{restoreError}</Text><Pressable onPress={()=>setRetry(n=>n+1)}><Text>Retry</Text></Pressable><Pressable onPress={async()=>{try{await clearToken();setSession(null);}catch{setRestoreError("Unable to clear saved session. Please retry.");}}}><Text>Sign out</Text></Pressable></View>;
  }
  if(session===undefined){
    return <View style={styles.loading}><ActivityIndicator size="large" color="#3E63DD"/></View>;
  }

  return <NavigationContainer key={session?"authenticated":"anonymous"}>
    <Stack.Navigator initialRouteName={session?"Dashboard":"Login"}>
      {!session ? <Stack.Screen name="Login" options={{headerShown:false}}>
        {props=><LoginScreen {...props} onLogin={setSession}/>}
      </Stack.Screen> : <>
      <Stack.Screen name="Dashboard" options={{headerShown:false}} initialParams={{user:session}}>
        {props=><DashboardScreen {...props} onLogout={()=>setSession(null)}/>}
      </Stack.Screen>
      {session.role==="Student" && <Stack.Screen name="StudentSafety" component={StudentSafetyScreen} options={{title:"My Safety"}}/>}
      {session.role==="Parent / Guardian" && <Stack.Screen name="ParentTracking" component={ParentTrackingScreen} options={{title:"Child Live Tracking"}}/>}
      </>}
    </Stack.Navigator>
  </NavigationContainer>
}

const styles=StyleSheet.create({
  loading:{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:"#F4F7FB"},
});
