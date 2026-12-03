import React,{useEffect,useState} from "react";
import {api} from "./api";
import {session} from "./session.js";
import Login from "./components/Login";
import Shell from "./components/Shell";

export default function App(){
  const [user,setUser]=useState(null);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  async function restore(){
    setLoading(true);setError("");
    try{
      const token=session.restore ? await session.restore() : session.getToken();
      if(token){const r=await api.get("/api/v1/auth/me");setUser(r.data);}
    }catch(e){if(e?.response?.status!==401)setError("Unable to restore session. Retry or clear the saved session.");}
    finally{setLoading(false);}
  }
  async function logout(){
    setUser(null);setError("");
    try{await session.clearToken();}catch{setError("Secure session removal failed. Retry clearing the session.");}
  }
  useEffect(()=>{
    const expired=()=>{setUser(null);};
    window.addEventListener("gaint:session-expired",expired);
    restore();
    return ()=>window.removeEventListener("gaint:session-expired",expired);
  },[]);
  if(loading)return <div className="center">Loading GAINT Academy...</div>;
  if(error)return <div className="center"><div role="alert">{error}<button onClick={restore}>Retry</button><button onClick={logout}>Clear saved session</button></div></div>;
  if(!user)return <Login onLogin={setUser}/>;
  return <Shell user={user} onLogout={logout}/>;
}
