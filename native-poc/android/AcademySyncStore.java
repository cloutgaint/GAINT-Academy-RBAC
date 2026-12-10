package com.gaint.academy;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONArray;
import org.json.JSONObject;

/** Entire journal is encrypted with the existing Android Keystore key. */
final class AcademySyncStore {
    private static final String PREFS="academy_secure_session", FIELD="background_sync_ciphertext";
    private AcademySyncStore(){}
    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences(PREFS,Context.MODE_PRIVATE);
    }
    static synchronized JSONObject read(Context context) throws Exception {
        String sealed=prefs(context).getString(FIELD,null);
        if(sealed==null)return new JSONObject().put("entries",new JSONArray()).put("lastSuccess",0L);
        JSONObject state=new JSONObject(AcademySessionPlugin.openForWorker(context,sealed));
        if(!state.has("entries")||!(state.get("entries") instanceof JSONArray))throw new IllegalStateException("Corrupt synchronization journal");
        return state;
    }
    static synchronized void write(Context context,JSONObject state) throws Exception {
        if(!prefs(context).edit().putString(FIELD,AcademySessionPlugin.sealForWorker(context,state.toString())).commit())
            throw new IllegalStateException("Native synchronization journal write failed");
    }
    static synchronized void wipe(Context context) {
        prefs(context).edit().remove(FIELD).commit();
    }
    static synchronized void add(Context context,JSONObject entry) throws Exception {
        JSONObject state=read(context);
        JSONArray rows=state.getJSONArray("entries");
        for(int i=0;i<rows.length();i++){
            JSONObject existing=rows.getJSONObject(i);
            if(existing.getString("id").equals(entry.getString("id"))){
                if(!existing.getString("url").equals(entry.getString("url"))||
                  !existing.getJSONObject("data").similar(entry.getJSONObject("data")))
                    throw new IllegalArgumentException("Idempotency key reused with different data");
                return;
            }
        }
        if(rows.length()>=500)throw new IllegalStateException("Offline queue capacity reached");
        rows.put(entry);
        write(context,state);
    }
    static synchronized void update(Context context,String id,String status,int attempts) throws Exception {
        JSONObject state=read(context);JSONArray rows=state.getJSONArray("entries");
        for(int i=0;i<rows.length();i++){
            JSONObject row=rows.getJSONObject(i);
            if(row.getString("id").equals(id)){
                row.put("status",status).put("attempts",attempts);
                if("Synced".equals(status))state.put("lastSuccess",System.currentTimeMillis());
                write(context,state);return;
            }
        }
    }
    static synchronized void remove(Context context,String id) throws Exception {
        JSONObject state=read(context),unused=new JSONObject();
        JSONArray next=new JSONArray(),rows=state.getJSONArray("entries");
        for(int i=0;i<rows.length();i++)if(!rows.getJSONObject(i).getString("id").equals(id))next.put(rows.getJSONObject(i));
        state.put("entries",next);write(context,state);
    }
}
