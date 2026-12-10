package com.gaint.academy;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.concurrent.ConcurrentHashMap;

@CapacitorPlugin(name="AcademyTracking", permissions={
    @Permission(alias="location", strings={Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION}),
    @Permission(alias="notifications", strings={Manifest.permission.POST_NOTIFICATIONS})
})
public class AcademyTrackingPlugin extends Plugin {
    private final ConcurrentHashMap<String,Long> pending=new ConcurrentHashMap<>();
    private void reject(PluginCall call,String message) {pending.remove(call.getCallbackId());call.reject(message);}
    private boolean locationAllowed() {
        return getContext().checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION)==PackageManager.PERMISSION_GRANTED
            || getContext().checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION)==PackageManager.PERMISSION_GRANTED;
    }
    @PluginMethod public void start(PluginCall call) {
        if(!Boolean.TRUE.equals(call.getBoolean("consent", false))) {call.reject("Explicit background sharing consent is required");return;}
        if(BackgroundTrackingService.isRunning()) {call.reject("Location sharing is already running");return;}
        pending.put(call.getCallbackId(),TrackingRules.currentSession());
        if(!locationAllowed()) {requestPermissionForAlias("location",call,"locationResult");return;}
        notifications(call);
    }
    @PermissionCallback private void locationResult(PluginCall call) {
        if(!locationAllowed()) {reject(call,"Location permission denied");return;}
        notifications(call);
    }
    private void notifications(PluginCall call) {
        if(Build.VERSION.SDK_INT>=33 && getContext().checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) {
            requestPermissionForAlias("notifications",call,"notificationResult");return;
        }
        launch(call);
    }
    @PermissionCallback private void notificationResult(PluginCall call) {
        if(Build.VERSION.SDK_INT>=33 && getContext().checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED) {
            reject(call,"Allow notifications so background location sharing remains visible");return;
        }
        launch(call);
    }
    private void launch(PluginCall call) {
        try {
            Long epoch=pending.remove(call.getCallbackId());
            if(epoch==null || !TrackingRules.sessionCurrent(epoch))throw new IllegalStateException("Session changed or sharing was stopped; start again from the current session");
            if(getActivity()==null || getActivity().isFinishing() || !getActivity().hasWindowFocus()) throw new IllegalStateException("Open the app to start location sharing");
            android.location.LocationManager manager=(android.location.LocationManager)getContext().getSystemService(android.content.Context.LOCATION_SERVICE);
            if(manager==null||(!manager.isProviderEnabled(android.location.LocationManager.GPS_PROVIDER)&&!manager.isProviderEnabled(android.location.LocationManager.NETWORK_PROVIDER)))throw new IllegalStateException("Enable device location services before sharing");
            String token=call.getString("token"), context=call.getString("context");
            int vehicle=call.getInt("vehicleId",0);
            Integer student=call.getInt(vehicle>0?"operatorId":"studentId"), tenant=call.getInt("tenantId");
            if(token==null || token.isEmpty() || token.length()>16384 || token.contains("\r") || token.contains("\n") || student==null || tenant==null) throw new IllegalArgumentException("Invalid tracking session");
            if(!TrackingRules.contextAllowed(context)) throw new IllegalArgumentException("Invalid tracking context");
            if(vehicle<0 || (vehicle>0&&!"TRANSPORT".equals(context)))throw new IllegalArgumentException("Invalid vehicle tracking session");
            if(BackgroundTrackingService.isRunning()) {call.reject("Location sharing is already running; stop it before starting another session");return;}
            Intent intent=new Intent(getContext(),BackgroundTrackingService.class);
            intent.putExtra("token",token).putExtra("context",context).putExtra("student",student).putExtra("tenant",tenant);
            intent.putExtra("epoch",epoch.longValue());
            intent.putExtra("vehicle",vehicle);
            if(Build.VERSION.SDK_INT>=26) getContext().startForegroundService(intent); else getContext().startService(intent);
            JSObject result=new JSObject();result.put("state","authorizing");call.resolve(result);
        } catch(Exception error) {call.reject(error.getMessage()==null?"Unable to start location sharing":error.getMessage());}
    }
    @PluginMethod public void stop(PluginCall call) {BackgroundTrackingService.stop(getContext(),"Stopped by user");call.resolve();}
    @PluginMethod public void status(PluginCall call) {call.resolve(BackgroundTrackingService.status());}
}
