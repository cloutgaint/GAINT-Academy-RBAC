package com.gaint.academy;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.razorpay.Checkout;
import com.razorpay.PaymentData;
import org.json.JSONObject;

@CapacitorPlugin(name="AcademyPayments")
public class AcademyPaymentsPlugin extends Plugin {
    private static PluginCall pending;
    private static String pendingOrder;
    @PluginMethod public void open(PluginCall call) {
        String key=call.getString("key"), order=call.getString("order_id");
        Integer amount=call.getInt("amount");
        if(key==null || !key.matches("rzp_(test|live)_[A-Za-z0-9]+") || order==null || !order.matches("order_[A-Za-z0-9]+") || amount==null || amount<=0 || !"INR".equals(call.getString("currency"))) {
            call.reject("Invalid payment order");return;
        }
        synchronized(AcademyPaymentsPlugin.class){
            if(pending!=null){call.reject("Checkout already active");return;}
            pending=call;
            pendingOrder=order;
        }
        getActivity().runOnUiThread(()->{
            try{
                Checkout checkout=new Checkout();
                checkout.setKeyID(key);
                JSONObject options=new JSONObject();
                options.put("order_id",order);
                options.put("amount",amount);
                options.put("currency","INR");
                options.put("name","GAINT Academy");
                checkout.open(getActivity(),options);
            }catch(Exception e){fail("Unable to open native checkout");}
        });
    }
    static synchronized void finish(String id,PaymentData data){
        if(pending==null)return;
        PluginCall call=pending;pending=null;
        String expected=pendingOrder;pendingOrder=null;
        if(data==null || id==null || !id.matches("pay_[A-Za-z0-9]+") || !expected.equals(data.getOrderId()) || data.getSignature()==null || !data.getSignature().matches("[a-fA-F0-9]{64}")){call.reject("Payment confirmation unavailable. Refresh status.");return;}
        JSObject result=new JSObject();
        result.put("payment_id",id);
        result.put("order_id",data.getOrderId());
        result.put("signature",data.getSignature());
        call.resolve(result);
    }
    static synchronized void fail(String message){
        if(pending!=null){PluginCall call=pending;pending=null;pendingOrder=null;call.reject(message);}
    }
    @Override protected void handleOnDestroy(){fail("Checkout interrupted. Refresh payment status.");super.handleOnDestroy();}
}
