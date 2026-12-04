import React,{useState} from "react";
import {View,Text,TextInput,Pressable,StyleSheet,Alert} from "react-native";
import {setSessionTokens} from "../session";
import api from "../api";

export default function LoginScreen({navigation,onLogin}){
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [challenge,setChallenge]=useState("");
  const [code,setCode]=useState("");
  const [recoveryMode,setRecoveryMode]=useState("");
  const [resetToken,setResetToken]=useState("");
  const [newPassword,setNewPassword]=useState("");
  async function complete(data){
    await setSessionTokens(data.access_token,data.refresh_token);
    onLogin?.(data.user);
  }
  async function login(){
    if(busy) return;
    if(!email.trim()||!password){Alert.alert("Sign in","Enter your email and password.");return;}
    setBusy(true);
    try{
      const {data}=await api.post("/api/v1/auth/login",{email:email.trim(),password});
      if(data.mfa_required){setChallenge(data.challenge_token);return;}
      await complete(data);
    }catch(e){
      Alert.alert("Login failed",e?.response?.data?.detail||e.message||"Unable to reach the server.");
    }finally{
      setBusy(false);
    }
  }
  async function verifyCode(){
    if(!/^\d{6}$/.test(code)){Alert.alert("Verification","Enter the six-digit code.");return;}
    setBusy(true);
    try{
      const {data}=await api.post("/api/v1/auth/mfa/verify",{challenge_token:challenge,code});
      await complete(data);
    }catch(e){Alert.alert("Verification failed",e?.response?.data?.detail||e.message);}
    finally{setBusy(false);}
  }
  async function requestRecovery(){
    if(!email.trim()){Alert.alert("Password recovery","Enter your email address.");return;}
    setBusy(true);
    try{
      const {data}=await api.post("/api/v1/auth/password/forgot",{email:email.trim()});
      Alert.alert("Password recovery",data.message);
      setRecoveryMode("reset");
    }catch(e){Alert.alert("Recovery failed",e?.response?.data?.detail||e.message);}
    finally{setBusy(false);}
  }
  async function resetPassword(){
    if(!resetToken||newPassword.length<12){Alert.alert("Password reset","Enter the recovery token and a password of at least 12 characters.");return;}
    setBusy(true);
    try{
      await api.post("/api/v1/auth/password/reset",{token:resetToken,new_password:newPassword});
      Alert.alert("Password reset","Sign in with your new password.");
      setRecoveryMode("");setResetToken("");setNewPassword("");setPassword("");
    }catch(e){Alert.alert("Reset failed",e?.response?.data?.detail||e.message);}
    finally{setBusy(false);}
  }
  return <View style={s.page}>
    <Text style={s.brand}>GAINT ACADEMY</Text>
    <Text style={s.title}>Welcome back</Text>
    {recoveryMode==="forgot"?<>
      <TextInput style={s.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="Email address"/>
      <Pressable style={[s.btn,busy&&s.disabled]} onPress={requestRecovery} disabled={busy}><Text style={s.btnt}>Send recovery email</Text></Pressable>
      <Pressable onPress={()=>setRecoveryMode("")}><Text style={s.link}>Back to sign in</Text></Pressable>
    </>:recoveryMode==="reset"?<>
      <TextInput style={s.input} value={resetToken} onChangeText={setResetToken} autoCapitalize="none" placeholder="Recovery token"/>
      <TextInput style={s.input} value={newPassword} onChangeText={setNewPassword} secureTextEntry placeholder="New password"/>
      <Pressable style={[s.btn,busy&&s.disabled]} onPress={resetPassword} disabled={busy}><Text style={s.btnt}>Reset password</Text></Pressable>
      <Pressable onPress={()=>setRecoveryMode("")}><Text style={s.link}>Back to sign in</Text></Pressable>
    </>:!challenge?<>
      <TextInput style={s.input} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" placeholder="Email address"/>
      <TextInput style={s.input} value={password} onChangeText={setPassword} secureTextEntry placeholder="Password"/>
      <Pressable style={[s.btn,busy&&s.disabled]} onPress={login} disabled={busy}><Text style={s.btnt}>{busy?"Signing in...":"Sign in"}</Text></Pressable>
      <Pressable onPress={()=>setRecoveryMode("forgot")}><Text style={s.link}>Forgot password?</Text></Pressable>
    </>:<>
      <Text style={s.copy}>Enter the six-digit code sent to your email.</Text>
      <TextInput style={s.input} value={code} onChangeText={value=>setCode(value.replace(/\D/g,"").slice(0,6))} keyboardType="number-pad" maxLength={6} placeholder="Verification code"/>
      <Pressable style={[s.btn,busy&&s.disabled]} onPress={verifyCode} disabled={busy}><Text style={s.btnt}>{busy?"Verifying...":"Verify code"}</Text></Pressable>
      <Pressable onPress={()=>{setChallenge("");setCode("");}}><Text style={s.link}>Back to sign in</Text></Pressable>
    </>}
  </View>
}
const s=StyleSheet.create({page:{flex:1,justifyContent:"center",padding:24,backgroundColor:"#F4F7FB"},brand:{fontSize:28,fontWeight:"900",color:"#176B4D"},title:{fontSize:22,fontWeight:"800",marginVertical:20},copy:{color:"#6B7C93",marginBottom:12},input:{backgroundColor:"#fff",padding:14,borderRadius:12,borderWidth:1,borderColor:"#DDE6EE",marginBottom:10},btn:{backgroundColor:"#3E63DD",padding:15,borderRadius:12,alignItems:"center"},disabled:{opacity:.6},btnt:{color:"#fff",fontWeight:"800"},link:{textAlign:"center",marginTop:15,color:"#3E63DD",fontWeight:"700"}})
