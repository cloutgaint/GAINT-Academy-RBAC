package com.gaint.academy;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState){
        registerPlugin(AcademySessionPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
