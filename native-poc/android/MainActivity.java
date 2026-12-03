package com.gaint.academy.poc;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity {
    @Override public void onCreate(Bundle savedInstanceState){
        registerPlugin(AcademySessionPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
