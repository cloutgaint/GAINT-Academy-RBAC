package com.gaint.academy;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
public class MainActivity extends BridgeActivity implements com.razorpay.PaymentResultWithDataListener {
    @Override public void onCreate(Bundle savedInstanceState){
        registerPlugin(AcademyLinksPlugin.class);
        registerPlugin(AcademySessionPlugin.class);
        registerPlugin(AcademySyncPlugin.class);
        registerPlugin(AcademyPaymentsPlugin.class);
        registerPlugin(AcademyTrackingPlugin.class);
        registerPlugin(AcademyDownloadsPlugin.class);
        registerPlugin(AcademyBiometricPlugin.class);
        super.onCreate(savedInstanceState);
    }
    @Override public void onPaymentSuccess(String id, com.razorpay.PaymentData data) {
        AcademyPaymentsPlugin.finish(id,data);
    }
    @Override public void onPaymentError(int code,String message,com.razorpay.PaymentData data) {
        AcademyPaymentsPlugin.fail("Checkout unsuccessful. Refresh payment status before retrying.");
    }
}
