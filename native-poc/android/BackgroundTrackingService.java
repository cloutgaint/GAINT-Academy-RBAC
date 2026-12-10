package com.gaint.academy;

import android.app.*;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.location.*;
import android.os.*;
import com.getcapacitor.JSObject;
import org.json.JSONObject;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicBoolean;

/** User-started, visible and bounded. No boot restart, disk queue or saved token. */
public class BackgroundTrackingService extends Service implements LocationListener {
    private static final String CHANNEL="academy_location", STOP="com.gaint.academy.STOP_TRACKING";
    private static volatile BackgroundTrackingService running;
    private static volatile String state="stopped", reason="";
    private static volatile long lastSentAt=0;
    private static volatile float lastAccuracy=-1;
    private final Handler handler=new Handler(Looper.getMainLooper());
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private final AtomicBoolean sending=new AtomicBoolean();
    private volatile boolean closed=false;
    private volatile String token;
    private volatile HttpURLConnection connection;
    private String origin, context;
    private int student,tenant,vehicle;
    private long epoch=-1;
    private volatile long deadline, startedAt, lastAuthorized, lastSent, fixWaitStarted;
    private LocationManager locations;
    private final Runnable expire=()->cancel("Sharing session ended; start again to renew consent");
    private boolean notificationsVisible(NotificationManager manager) {
        return manager.areNotificationsEnabled() && (Build.VERSION.SDK_INT<26 || manager.getNotificationChannel(CHANNEL)==null || manager.getNotificationChannel(CHANNEL).getImportance()!=NotificationManager.IMPORTANCE_NONE);
    }

    public static boolean isRunning() {return running!=null && !running.closed;}
    public static JSObject status() {
        JSObject result=new JSObject();result.put("active",isRunning());result.put("state",state);
        result.put("reason",reason);result.put("lastSentAt",lastSentAt);result.put("accuracy",lastAccuracy);
        BackgroundTrackingService service=running;
        result.put("vehicleId",service==null?0:service.vehicle);
        result.put("mode",service!=null&&service.vehicle>0?"vehicle":"student");return result;
    }
    public static void stop(Context context,String message) {
        TrackingRules.invalidateSession();
        BackgroundTrackingService service=running;
        if(service!=null) service.cancel(message);
        context.stopService(new Intent(context,BackgroundTrackingService.class));
    }
    private void cancel(String message) {
        TrackingRules.invalidateSession(epoch);
        closed=true;token=null;lastAccuracy=-1;lastSentAt=0;state="stopped";reason=message;
        HttpURLConnection current=connection;if(current!=null)current.disconnect();
        handler.post(this::stopSelf);
    }
    @Override public IBinder onBind(Intent intent) {return null;}
    @Override public int onStartCommand(Intent intent,int flags,int startId) {
        if(intent==null || STOP.equals(intent.getAction())) {cancel("Stopped from notification");return START_NOT_STICKY;}
        if(running==this) return START_NOT_STICKY;
        running=this;state="authorizing";reason="";lastSentAt=0;lastAccuracy=-1;
        token=intent.getStringExtra("token");context=intent.getStringExtra("context");
        epoch=intent.getLongExtra("epoch",-1);
        student=intent.getIntExtra("student",-1);tenant=intent.getIntExtra("tenant",-1);
        vehicle=intent.getIntExtra("vehicle",0);
        origin=getString(R.string.academy_api_origin);
        try {
            origin=TrackingRules.apiOrigin(origin);
            if(token==null || student<1 || tenant<1 || !TrackingRules.sessionCurrent(epoch)) throw new IllegalArgumentException();
            NotificationManager manager=(NotificationManager)getSystemService(NOTIFICATION_SERVICE);
            if(Build.VERSION.SDK_INT>=26) manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Location sharing",NotificationManager.IMPORTANCE_LOW));
            if(!notificationsVisible(manager))throw new IllegalStateException("Location notifications are disabled");
            PendingIntent stop=PendingIntent.getService(this,0,new Intent(this,BackgroundTrackingService.class).setAction(STOP),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
            Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,CHANNEL):new Notification.Builder(this);
            Notification notification=builder.setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle(vehicle>0?"GAINT school bus tracking":"GAINT location sharing")
                .setContentText(vehicle>0?"Sharing this bus device location. Stop when the trip ends.":"Sharing for up to one hour. Tap Stop sharing to end.").setOngoing(true).setDeleteIntent(stop)
                .addAction(new Notification.Action.Builder(null,"Stop sharing",stop).build()).build();
            if(Build.VERSION.SDK_INT>=29) startForeground(2203,notification,ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION); else startForeground(2203,notification);
            startedAt=SystemClock.elapsedRealtime();deadline=startedAt+(vehicle>0?TrackingRules.MAX_VEHICLE_SESSION_MS:TrackingRules.MAX_SESSION_MS);
            handler.postDelayed(expire,deadline-startedAt);
            locations=(LocationManager)getSystemService(LOCATION_SERVICE);
            worker.execute(()->authorize(true));
        } catch(Exception error) {cancel("Unable to start authorized location sharing");}
        return START_NOT_STICKY;
    }
    private JSONObject request(String path,JSONObject body) throws Exception {
        if(closed || token==null || !TrackingRules.sessionCurrent(epoch)) throw new IllegalStateException();
        HttpURLConnection http=(HttpURLConnection)new URL(origin+path).openConnection();
        connection=http;
        try {
            http.setConnectTimeout(10000);http.setReadTimeout(10000);http.setInstanceFollowRedirects(false);
            http.setUseCaches(false);http.setRequestProperty("Cache-Control","no-store");
            http.setRequestProperty("Authorization","Bearer "+token);
            if(body!=null) {
                http.setRequestMethod("POST");http.setDoOutput(true);http.setRequestProperty("Content-Type","application/json");
                if(closed||!TrackingRules.sessionCurrent(epoch))throw new IllegalStateException();
                try(java.io.OutputStream output=http.getOutputStream()) {output.write(body.toString().getBytes(StandardCharsets.UTF_8));}
            }
            int status=http.getResponseCode();
            if(status==429||status>=500)throw new java.io.IOException("Tracking provider temporarily unavailable");
            if(status!=200&&!(body!=null&&status==201)) throw new SecurityException("Tracking authorization or upload rejected");
            if(closed) throw new IllegalStateException();
            try(java.io.InputStream input=http.getInputStream();java.io.ByteArrayOutputStream buffer=new java.io.ByteArrayOutputStream()) {
                byte[] block=new byte[2048];int size;
                while((size=input.read(block))!=-1) {if(buffer.size()+size>16384)throw new IllegalStateException();buffer.write(block,0,size);}
                return new JSONObject(buffer.toString("UTF-8"));
            }
        } finally {http.disconnect();if(connection==http)connection=null;}
    }
    private void authorize(boolean initial) {
        try {
            JSONObject policy=request(vehicle>0?"/api/v1/transport/vehicles/"+vehicle+"/tracking-policy":"/api/v1/location/tracking-policy",null);
            if(policy.getInt(vehicle>0?"operator_id":"student_id")!=student || policy.getInt("tenant_id")!=tenant || (vehicle>0&&policy.getInt("vehicle_id")!=vehicle) || policy.getInt("max_session_seconds")<=0) throw new SecurityException();
            boolean allowed=false;
            for(int i=0;i<policy.getJSONArray("contexts").length();i++)if(context.equals(policy.getJSONArray("contexts").getString(i)))allowed=true;
            if(!allowed)throw new SecurityException();
            long now=SystemClock.elapsedRealtime();lastAuthorized=now;
            deadline=TrackingRules.deadline(deadline,now,policy.getInt("max_session_seconds"),vehicle>0?14400:3600);
            handler.post(()->{
                if(closed)return;
                if(!TrackingRules.sessionCurrent(epoch)){cancel("Session changed; restart sharing to authorize this session");return;}
                long remaining=deadline-SystemClock.elapsedRealtime();
                if(remaining<=0) {expire.run();return;}
                handler.removeCallbacks(expire);handler.postDelayed(expire,remaining);
                if(initial) {
                    try {
                        boolean available=false;
                        for(String provider:new String[]{LocationManager.GPS_PROVIDER,LocationManager.NETWORK_PROVIDER}) {
                            if(LocationManager.GPS_PROVIDER.equals(provider) && checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)!=android.content.pm.PackageManager.PERMISSION_GRANTED)continue;
                            if(locations.isProviderEnabled(provider)) {locations.requestLocationUpdates(provider,TrackingRules.INTERVAL_MS,5,this,Looper.getMainLooper());available=true;}
                        }
                        if(!available) {cancel("Enable device location services before sharing");return;}
                        fixWaitStarted=SystemClock.elapsedRealtime();state="sharing";reason="";
                    } catch(SecurityException error) {cancel("Location permission was removed");return;}
                }
                handler.postDelayed(heartbeat,TrackingRules.INTERVAL_MS);
            });
        } catch(Exception error) {handleFailure(error);}
    }
    private void handleFailure(Exception error) {
        if(closed)return;
        if(error instanceof java.io.IOException && !(error instanceof javax.net.ssl.SSLException)) {
            state="paused";reason="Network unavailable; GPS paused until live authorization succeeds";
            handler.post(()->{
                if(closed)return;
                if(locations!=null)try{locations.removeUpdates(this);}catch(Exception ignored){}
                handler.removeCallbacks(heartbeat);handler.postDelayed(heartbeat,TrackingRules.INTERVAL_MS);
            });
        } else cancel("Sharing stopped: consent, session, TLS or authorization could not be verified");
    }
    private final Runnable heartbeat=()->{
        if(closed)return;
        if(!TrackingRules.sessionCurrent(epoch)){cancel("Session changed; restart sharing to authorize this session");return;}
        if(checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)!=android.content.pm.PackageManager.PERMISSION_GRANTED && checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION)!=android.content.pm.PackageManager.PERMISSION_GRANTED) {cancel("Location permission was removed");return;}
        if(!notificationsVisible((NotificationManager)getSystemService(NOTIFICATION_SERVICE))) {cancel("Notifications were disabled");return;}
        long now=SystemClock.elapsedRealtime();
        if(now>=deadline) {cancel("Sharing session ended; start again to renew consent");return;}
        if("sharing".equals(state)&&lastSent<fixWaitStarted&&now-fixWaitStarted>120000) {cancel("No recent location fix; check GPS before restarting");return;}
        worker.execute(()->authorize(!"sharing".equals(state)));
    };
    @Override public void onLocationChanged(Location location) {
        long now=SystemClock.elapsedRealtime();
        if(closed)return;
        if(!"sharing".equals(state))return;
        if(now>=deadline){expire.run();return;}
        if(now-lastAuthorized>TrackingRules.AUTHORIZATION_WINDOW_MS || (lastSent>0&&now-lastSent<TrackingRules.INTERVAL_MS))return;
        long age=SystemClock.elapsedRealtimeNanos()-location.getElapsedRealtimeNanos();
        if(!location.hasAccuracy() || !TrackingRules.acceptableFix(location.getLatitude(),location.getLongitude(),location.getAccuracy(),age))return;
        if(!sending.compareAndSet(false,true))return;
        final double latitude=location.getLatitude(),longitude=location.getLongitude();final float accuracy=location.getAccuracy();
        final long capturedAt=location.getElapsedRealtimeNanos();
        worker.execute(()->{
            try {
                if(closed||!"sharing".equals(state)||!TrackingRules.sessionCurrent(epoch)||SystemClock.elapsedRealtime()>=deadline||SystemClock.elapsedRealtime()-lastAuthorized>TrackingRules.AUTHORIZATION_WINDOW_MS)return;
                if(!TrackingRules.acceptableFix(latitude,longitude,accuracy,SystemClock.elapsedRealtimeNanos()-capturedAt))return;
                JSONObject position=new JSONObject();position.put("latitude",latitude).put("longitude",longitude).put("accuracy",accuracy);
                if(vehicle==0)position.put("source","ANDROID_BACKGROUND").put("tracking_context",context).put("status","ACTIVE");
                request(vehicle>0?"/api/v1/transport/vehicles/"+vehicle+"/position":"/api/v1/location/update",position);
                lastSent=SystemClock.elapsedRealtime();lastSentAt=System.currentTimeMillis();lastAccuracy=accuracy;
            } catch(Exception error) {handleFailure(error);}
            finally {sending.set(false);}
        });
    }
    @Override public void onProviderDisabled(String provider) {if(locations!=null && !locations.isProviderEnabled(LocationManager.GPS_PROVIDER) && !locations.isProviderEnabled(LocationManager.NETWORK_PROVIDER))cancel("Device location services were disabled");}
    @Override public void onProviderEnabled(String provider) {}
    @Override public void onStatusChanged(String provider,int status,Bundle extras) {}
    @Override public void onTaskRemoved(Intent intent) {cancel("App was closed");}
    @Override public void onDestroy() {
        TrackingRules.invalidateSession(epoch);
        closed=true;token=null;handler.removeCallbacksAndMessages(null);
        if(locations!=null) {try{locations.removeUpdates(this);}catch(Exception ignored){}}
        HttpURLConnection current=connection;if(current!=null)current.disconnect();
        worker.shutdownNow();if(running==this){running=null;state="stopped";}
        stopForeground(STOP_FOREGROUND_REMOVE);super.onDestroy();
    }
}
