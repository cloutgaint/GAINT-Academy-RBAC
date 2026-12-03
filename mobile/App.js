import React,{useEffect,useState} from "react";
import {ActivityIndicator,StyleSheet,View} from "react-native";
import {NavigationContainer} from "@react-navigation/native";
import {createNativeStackNavigator} from "@react-navigation/native-stack";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {onSessionExpired} from "./src/api";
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
        await AsyncStorage.multiRemove(["gaint_token","gaint_user"]);
        setSession(null);
      }catch{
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
      {session.role==="Student" && <Stack.Screen name="StudentSafety" component={StudentSafetyScreen} options={{title:"My Safety"}}/>}
      {session.role==="Parent / Guardian" && <Stack.Screen name="ParentTracking" component={ParentTrackingScreen} options={{title:"Child Live Tracking"}}/>}
      </>}
    </Stack.Navigator>
  </NavigationContainer>
}

const styles=StyleSheet.create({
  loading:{flex:1,alignItems:"center",justifyContent:"center",backgroundColor:"#F4F7FB"},
});
