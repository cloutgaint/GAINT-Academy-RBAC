package com.gaint.academy;

public class TrackingRulesTest {
    private static int checks=0;
    private static void check(boolean condition) {checks++;if(!condition)throw new AssertionError("Tracking rule check "+checks+" failed");}
    public static void main(String[] args) throws Exception {
        check(TrackingRules.acceptableFix(17,78,10,1000000));
        check(!TrackingRules.acceptableFix(Double.NaN,78,10,0));
        check(!TrackingRules.acceptableFix(17,Double.POSITIVE_INFINITY,10,0));
        check(!TrackingRules.acceptableFix(91,78,10,0));
        check(!TrackingRules.acceptableFix(17,-181,10,0));
        check(!TrackingRules.acceptableFix(17,78,-1,0));
        check(!TrackingRules.acceptableFix(17,78,Float.NaN,0));
        check(!TrackingRules.acceptableFix(17,78,1001,0));
        check(!TrackingRules.acceptableFix(17,78,10,-1));
        check(!TrackingRules.acceptableFix(17,78,10,30000000001L));
        check(TrackingRules.acceptableFix(-90,180,0,30000000000L));
        for(String context:new String[]{"TRANSPORT","SCHOOL_HOURS","FIELD_TRIP"})check(TrackingRules.contextAllowed(context));
        check(!TrackingRules.contextAllowed("SOS"));check(!TrackingRules.contextAllowed(null));
        check(TrackingRules.deadline(3600000,100,99999)==3600000);
        check(TrackingRules.deadline(3600000,100,10)==10100);
        check(TrackingRules.deadline(10000,200,3600)==10000);
        check(TrackingRules.deadline(14400000,100,99999,14400)==14400000);
        check(TrackingRules.deadline(14400000,100,600,14400)==600100);
        try{TrackingRules.deadline(3600000,100,0);throw new AssertionError("Expired consent accepted");}catch(IllegalArgumentException expected){checks++;}
        check(TrackingRules.apiOrigin("https://academy.example.test/").equals("https://academy.example.test"));
        for(String origin:new String[]{"http://example.test","https://user:secret@example.test","https://example.test/api","https://example.test/?token=secret","https://example.test/#fragment","https://example.test:99999"}) {
            try{TrackingRules.apiOrigin(origin);throw new AssertionError("Invalid origin accepted");}catch(IllegalArgumentException expected){checks++;}
        }
        long first=TrackingRules.currentSession(),pending=TrackingRules.currentSession();
        TrackingRules.invalidateSession(first);
        check(!TrackingRules.sessionCurrent(first));
        check(!TrackingRules.sessionCurrent(pending));
        long current=TrackingRules.currentSession();
        TrackingRules.invalidateSession(first);
        check(TrackingRules.sessionCurrent(current));
        TrackingRules.invalidateSession();
        check(!TrackingRules.sessionCurrent(current));
        System.out.println(checks+" native tracking rule checks passed");
    }
}
