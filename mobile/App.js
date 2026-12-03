import React,{useEffect,useState} from "react";
import {ActivityIndicator,StyleSheet,View} from "react-native";
import {NavigationContainer} from "@react-navigation/native";
import {createNativeStackNavigator} from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api,{onSessionExpired} from "./src/api";
import LoginScreen from "./src/screens/LoginScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import StudentSafetyScreen from "./src/screens/StudentSafetyScreen";
import ParentTrackingScreen from "./src/screens/ParentTrackingScreen";

const Stack=createNativeStackNavigator();

export default function App(){
  const [session,setSession]=useState(undefined);

  useEffect(()=>{
    async function restoreSession(){
      try{
        const [token,storedUser]=await Promise.all([
          AsyncStorage.getItem("gaint_token"),
          AsyncStorage.getItem("gaint_user"),
        ]);
        if(!token){setSession(null);return;}
        const {data}=await api.get("/api/v1/auth/me");
        await AsyncStorage.setItem("gaint_user",JSON.stringify(data));
        setSession(data);
      }catch{
        await AsyncStorage.multiRemove(["gaint_token","gaint_user"]);
        setSession(null);
      }
    }
    restoreSession();
  },[]);

  useEffect(()=>onSessionExpired(()=>setSession(null)),[]);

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
      <Stack.Screen name="StudentSafety" component={StudentSafetyScreen} options={{title:"My Safety"}}/>
      <Stack.Screen name="ParentTracking" component={ParentTrackingScreen} options={{title:"Child Live Tracking"}}/>
      </>}
    </Stack.Navigator>
  </NavigationContainer>
}

const styles=StyleSheet.create({
  loading:{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:"#F4F7FB"},
});
