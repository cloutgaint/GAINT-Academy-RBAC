package com.gaint.academy;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;
import org.json.JSONObject;

/** Mirror authorized attendance writes into a Keystore-encrypted durable native journal. */
@CapacitorPlugin(name="AcademySync")
public class AcademySyncPlugin extends Plugin {
    @PluginMethod public void enqueue(PluginCall call) {
        try {
            String id=call.getString("id"),url=call.getString("url"),key=call.getString("idempotency");
            String tenant=call.getString("tenant"),campus=call.getString("campus"),role=call.getString("role"),userId=call.getString("userId");
            JSObject data=call.getObject("data");
            if(id==null||id.length()>256||!id.matches("^v2:[0-9]+:[0-9]+:.*")||
                url==null||!url.matches("^/api/v1/academic/groups/[0-9]+/attendance$")||
                key==null||!key.matches("^[a-zA-Z0-9_-]{8,128}$")||
                tenant==null||!tenant.matches("[0-9]+")||userId==null||!userId.matches("[0-9]+")||
                campus==null||role==null||data==null||data.toString().length()>16384)
                throw new IllegalArgumentException("Unsupported native offline request");
            if(!id.startsWith("v2:"+tenant+":"+userId+":"+campus+":"+role+":"))throw new SecurityException("Scope mismatch");
            JSONObject item=new JSONObject().put("id",id).put("url",url).put("idempotency",key)
                .put("tenant",tenant).put("campus",campus).put("role",role).put("userId",userId)
                .put("data",new JSONObject(data.toString())).put("createdAt",System.currentTimeMillis())
                .put("attempts",0).put("status","Pending");
            AcademySyncStore.add(getContext(),item);
            AcademySyncWorker.schedule(getContext());
            call.resolve();
        }catch(Exception e){call.reject("Native background synchronization enqueue failed");}
    }
    @PluginMethod public void status(PluginCall call){
        try{
            JSONObject state=AcademySyncStore.read(getContext());
            JSObject result=new JSObject();
            result.put("entries",state.getJSONArray("entries"));
            result.put("lastSuccess",state.optLong("lastSuccess",0));
            call.resolve(result);
        }catch(Exception e){call.reject("Native synchronization status unavailable");}
    }
    @PluginMethod public void acknowledge(PluginCall call){
        try{
            String id=call.getString("id");
            if(id==null||id.length()>256)throw new IllegalArgumentException();
            JSONObject state=AcademySyncStore.read(getContext());
            JSONArray entries=state.getJSONArray("entries");
            for(int i=0;i<entries.length();i++){
                JSONObject entry=entries.getJSONObject(i);
                if(id.equals(entry.getString("id"))&&"Synced".equals(entry.optString("status"))){
                    AcademySyncStore.remove(getContext(),id);call.resolve();return;
                }
            }
            call.reject("Only successfully synchronized entries can be acknowledged");
        }catch(Exception e){call.reject("Native synchronization acknowledgement failed");}
    }
    @PluginMethod public void retry(PluginCall call){
        try{
            String id=call.getString("id");
            if(id==null)throw new IllegalArgumentException();
            JSONObject state=AcademySyncStore.read(getContext()); boolean allowed=false;
            JSONArray rows=state.getJSONArray("entries");
            for(int i=0;i<rows.length();i++)if(id.equals(rows.getJSONObject(i).optString("id")) &&
              ("Failed".equals(rows.getJSONObject(i).optString("status")) || "Conflict".equals(rows.getJSONObject(i).optString("status"))))allowed=true;
            if(!allowed)throw new IllegalStateException("No retryable queue entry");
            AcademySyncStore.update(getContext(),id,"Pending",0);
            AcademySyncWorker.schedule(getContext());call.resolve();
        }catch(Exception e){call.reject("Native synchronization retry failed");}
    }
    @PluginMethod public void cancel(PluginCall call){
        AcademySyncWorker.cancel(getContext());
        AcademySyncStore.wipe(getContext());
        call.resolve();
    }
}
