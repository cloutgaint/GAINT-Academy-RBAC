package com.gaint.academy;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.BackoffPolicy;
import androidx.work.Constraints;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import androidx.work.WorkManager;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

/** Android-owned replay: runs without WebView; OS may delay work during Doze. */
public final class AcademySyncWorker extends Worker {
    private static final String UNIQUE="academy-encrypted-queue";
    public AcademySyncWorker(@NonNull Context context,@NonNull WorkerParameters params){super(context,params);}
    static void schedule(Context context){
        Constraints requirements=new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build();
        OneTimeWorkRequest job=new OneTimeWorkRequest.Builder(AcademySyncWorker.class)
            .setConstraints(requirements)
            .setBackoffCriteria(BackoffPolicy.EXPONENTIAL,30,TimeUnit.SECONDS)
            .addTag(UNIQUE).build();
        WorkManager manager=WorkManager.getInstance(context);
        manager.enqueueUniqueWork(UNIQUE,ExistingWorkPolicy.KEEP,job);
        manager.enqueueUniquePeriodicWork(UNIQUE+"-periodic",androidx.work.ExistingPeriodicWorkPolicy.KEEP,
            new PeriodicWorkRequest.Builder(AcademySyncWorker.class,15,TimeUnit.MINUTES)
                .setConstraints(requirements).build());
    }
    static void cancel(Context context){WorkManager.getInstance(context).cancelUniqueWork(UNIQUE);
        WorkManager.getInstance(context).cancelUniqueWork(UNIQUE+"-periodic");}
    private String apiBase() throws Exception {
        int id=getApplicationContext().getResources().getIdentifier("academy_api_origin","string",getApplicationContext().getPackageName());
        if(id==0)throw new IllegalStateException("Missing pinned API origin");
        String origin=getApplicationContext().getString(id);
        URL url=new URL(origin);
        if(!"https".equals(url.getProtocol())||url.getUserInfo()!=null||url.getQuery()!=null||url.getRef()!=null||
           !(url.getPath().isEmpty()||"/".equals(url.getPath())))throw new SecurityException("Invalid API origin");
        return origin.replaceAll("/+$","");
    }
    private static final class Response {
        final int code; final String body;
        Response(int c,String b){code=c;body=b;}
    }
    private Response request(String origin,String path,String method,String bearer,String idempotency,String payload) throws Exception {
        if(!path.startsWith("/api/v1/")||path.contains("://")||path.contains("..")||path.contains("?")||path.contains("#"))
            throw new SecurityException("Unexpected API path");
        HttpURLConnection c=(HttpURLConnection)new URL(origin+path).openConnection();
        c.setInstanceFollowRedirects(false);
        c.setConnectTimeout(10000);c.setReadTimeout(15000);
        c.setRequestMethod(method);
        c.setRequestProperty("Accept","application/json");
        c.setRequestProperty("Cache-Control","no-store");
        if(bearer!=null)c.setRequestProperty("Authorization","Bearer "+bearer);
        if(idempotency!=null)c.setRequestProperty("Idempotency-Key",idempotency);
        try {
            if(payload!=null){
                c.setDoOutput(true);c.setRequestProperty("Content-Type","application/json");
                try(OutputStream out=c.getOutputStream()){out.write(payload.getBytes(StandardCharsets.UTF_8));}
            }
            int status=c.getResponseCode();
            String data="";
            InputStream stream=status>=400?c.getErrorStream():c.getInputStream();
            if(stream!=null){try(InputStream in=stream; ByteArrayOutputStream buffer=new ByteArrayOutputStream()){
                byte[] chunk=new byte[4096];int count;
                while((count=in.read(chunk))!=-1){if(buffer.size()+count>131072)throw new SecurityException("Response too large");buffer.write(chunk,0,count);}
                data=new String(buffer.toByteArray(),StandardCharsets.UTF_8);}}
            return new Response(status,data);
        } finally {c.disconnect();}
    }
    private boolean identity(JSONObject current,JSONObject entry){
        return String.valueOf(current.optInt("id",-1)).equals(entry.optString("userId")) &&
            String.valueOf(current.optInt("tenant_id",-1)).equals(entry.optString("tenant")) &&
            (current.isNull("campus_id")?"":String.valueOf(current.opt("campus_id"))).equals(entry.optString("campus")) &&
            current.optString("role").equals(entry.optString("role"));
    }
    @NonNull @Override public Result doWork(){
      synchronized(AcademySyncWorker.class) {
        Context ctx=getApplicationContext();
        try {
            String base=apiBase();
            JSONObject snapshot=AcademySyncStore.read(ctx);
            JSONArray entries=snapshot.getJSONArray("entries");
            java.util.HashSet<String> blocked = new java.util.HashSet<>();
            for(int i=0;i<entries.length();i++){
                if(isStopped())return Result.failure();
                JSONObject item=entries.getJSONObject(i);
                String state=item.optString("status");
                JSONObject data=item.optJSONObject("data");
                if(data==null){AcademySyncStore.update(ctx,item.optString("id"),"Conflict",0);continue;}
                String entity=item.optString("url")+":"+data.optString("student_id")+":"+data.optString("day");
                if("Conflict".equals(state)||"AuthRequired".equals(state)){blocked.add(entity);continue;}
                if("Synced".equals(state)||blocked.contains(entity))continue;
                String id=item.getString("id");
                int attempts=item.optInt("attempts",0);
                if(System.currentTimeMillis()-item.optLong("createdAt",0)>7L*86400000L){
                    AcademySyncStore.update(ctx,id,"Conflict",attempts);blocked.add(entity);continue;
                }
                String[] secrets=AcademySessionPlugin.workerCredentials(ctx);
                Response identity=request(base,"/api/v1/auth/me","GET",secrets[0],null,null);
                if(identity.code==401){
                    Response renewed=request(base,"/api/v1/auth/refresh","POST",null,null,
                        new JSONObject().put("refresh_token",secrets[1]).toString());
                    if(renewed.code==401||renewed.code==403){
                        AcademySyncStore.update(ctx,id,"AuthRequired",attempts);return Result.failure();
                    }
                    if(renewed.code>=500||renewed.code==429)return Result.retry();
                    if(renewed.code!=200)return Result.failure();
                    JSONObject tokens=new JSONObject(renewed.body);
                    String access=tokens.getString("access_token"),refresh=tokens.getString("refresh_token");
                    AcademySessionPlugin.rotateForWorker(ctx,secrets[1],access,refresh);
                    secrets[0]=access;
                    identity=request(base,"/api/v1/auth/me","GET",access,null,null);
                }
                if(identity.code==401||identity.code==403){
                    AcademySyncStore.update(ctx,id,"AuthRequired",attempts);return Result.failure();
                }
                if(identity.code==429||identity.code>=500)return Result.retry();
                if(identity.code!=200)return Result.failure();
                if(!identity(new JSONObject(identity.body),item)){
                    AcademySyncStore.update(ctx,id,"AuthRequired",attempts);return Result.failure();
                }
                String url=item.getString("url");
                if(!url.matches("^/api/v1/academic/groups/[0-9]+/attendance$")){
                    AcademySyncStore.update(ctx,id,"Conflict",attempts);continue;
                }
                Response result=request(base,url,"POST",secrets[0],item.getString("idempotency"),item.getJSONObject("data").toString());
                if(result.code>=200&&result.code<300) {
                    AcademySyncStore.update(ctx,id,"Synced",attempts);
                } else if(result.code==409||result.code==400||result.code==404||result.code==410||result.code==422){
                    AcademySyncStore.update(ctx,id,"Conflict",attempts+1);blocked.add(entity);
                } else if(result.code==401||result.code==403){
                    AcademySyncStore.update(ctx,id,"AuthRequired",attempts+1);return Result.failure();
                } else {
                    AcademySyncStore.update(ctx,id,"Failed",attempts+1);return Result.retry();
                }
            }
            return Result.success();
        } catch(java.io.IOException e){return Result.retry();}
          catch(Exception e){return Result.failure();}
      }
    }
}
