package com.gaint.academy;

import java.net.URI;
import java.util.concurrent.atomic.AtomicLong;

/** Deterministic safety limits shared by the plugin and the native service. */
public final class TrackingRules {
    public static final long MAX_SESSION_MS=3600000, INTERVAL_MS=30000, AUTHORIZATION_WINDOW_MS=45000;
    public static final long MAX_VEHICLE_SESSION_MS=14400000;
    private TrackingRules() {}
    private static final AtomicLong session=new AtomicLong();
    public static long currentSession() {return session.get();}
    public static boolean sessionCurrent(long expected) {return session.get()==expected;}
    public static void invalidateSession() {session.incrementAndGet();}
    public static void invalidateSession(long expected) {session.compareAndSet(expected,expected+1);}
    public static boolean contextAllowed(String value) {
        return "TRANSPORT".equals(value)||"SCHOOL_HOURS".equals(value)||"FIELD_TRIP".equals(value);
    }
    public static boolean acceptableFix(double latitude,double longitude,float accuracy,long ageNanos) {
        return Double.isFinite(latitude)&&Math.abs(latitude)<=90&&Double.isFinite(longitude)&&Math.abs(longitude)<=180
            && Float.isFinite(accuracy)&&accuracy>=0&&accuracy<=1000&&ageNanos>=0&&ageNanos<=30000000000L;
    }
    public static long deadline(long current,long now,int serverSeconds) {
        return deadline(current,now,serverSeconds,3600);
    }
    public static long deadline(long current,long now,int serverSeconds,int limitSeconds) {
        if(serverSeconds<=0)throw new IllegalArgumentException("Tracking consent expired");
        if(limitSeconds!=3600&&limitSeconds!=14400)throw new IllegalArgumentException("Invalid session bound");
        return Math.min(current,now+Math.min(limitSeconds,serverSeconds)*1000L);
    }
    public static String apiOrigin(String value) throws Exception {
        URI uri=new URI(value);
        if(!"https".equals(uri.getScheme()) || uri.getHost()==null || uri.getUserInfo()!=null || uri.getQuery()!=null || uri.getFragment()!=null || !(uri.getPath().isEmpty()||"/".equals(uri.getPath())) || uri.getPort()==0 || uri.getPort()>65535)throw new IllegalArgumentException("A trusted HTTPS API origin is required");
        return value.replaceAll("/+$","");
    }
}
