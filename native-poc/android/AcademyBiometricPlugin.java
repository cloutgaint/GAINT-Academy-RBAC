package com.gaint.academy;

import android.content.pm.PackageManager;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyPermanentlyInvalidatedException;
import android.security.keystore.KeyProperties;
import androidx.annotation.NonNull;
import androidx.appcompat.app.AppCompatActivity;
import androidx.biometric.BiometricManager;
import androidx.biometric.BiometricPrompt;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyStore;
import java.security.SecureRandom;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;

/**
 * Class 3 (strong) biometric authentication backed by an Android Keystore key
 * that requires recent user authentication for every use. A successful prompt is only
 * reported after the authenticated Cipher completes an operation, so a spoofed
 * callback cannot unlock the app. The key is invalidated whenever biometric
 * enrollment changes.
 */
@CapacitorPlugin(name="AcademyBiometric")
public class AcademyBiometricPlugin extends Plugin {
    static final String ALIAS="academy_biometric_v1";
    private static final int AUTHENTICATORS=BiometricManager.Authenticators.BIOMETRIC_STRONG;
    private PluginCall pending;
    private BiometricPrompt prompt;

    private int status(){
        return BiometricManager.from(getContext()).canAuthenticate(AUTHENTICATORS);
    }

    @PluginMethod public void isAvailable(PluginCall call){
        PackageManager pm=getContext().getPackageManager();
        String reason=BiometricRules.availability(status());
        JSObject result=new JSObject();
        result.put("available","available".equals(reason));
        result.put("reason",reason);
        result.put("fingerprint",pm.hasSystemFeature(PackageManager.FEATURE_FINGERPRINT));
        result.put("strong",true);
        call.resolve(result);
    }

    @PluginMethod public void authenticate(PluginCall call){
        String title=BiometricRules.promptText(call.getString("title"),"Unlock GAINT Academy");
        String subtitle=BiometricRules.promptText(call.getString("subtitle"),"Confirm your identity to continue");
        String cancel=BiometricRules.promptText(call.getString("cancelLabel"),"Use password");
        if(title==null||subtitle==null||cancel==null){reject(call,"invalid-options");return;}
        String reason=BiometricRules.availability(status());
        if(!"available".equals(reason)){reject(call,reason);return;}
        Cipher cipher;
        try {
            cipher=cipher();
        } catch(KeyPermanentlyInvalidatedException e){
            deleteKey();
            reject(call,"key-invalidated");
            return;
        } catch(Exception e){
            reject(call,"failed");
            return;
        }
        synchronized(this){
            if(pending!=null){reject(call,"busy");return;}
            pending=call;
        }
        getActivity().runOnUiThread(()->show(title,subtitle,cancel,cipher));
    }

    @PluginMethod public void cancel(PluginCall call){
        getActivity().runOnUiThread(()->{
            if(prompt!=null) prompt.cancelAuthentication();
            call.resolve();
        });
    }

    /** Removes the biometric key when the user disables biometric unlock. */
    @PluginMethod public void reset(PluginCall call){
        deleteKey();
        call.resolve();
    }

    private void show(String title,String subtitle,String cancel,Cipher cipher){
        AppCompatActivity activity=getActivity();
        if(activity==null||activity.isFinishing()||activity.isDestroyed()){finish(null,"failed");return;}
        BiometricPrompt.PromptInfo info=new BiometricPrompt.PromptInfo.Builder()
            .setTitle(title)
            .setSubtitle(subtitle)
            .setNegativeButtonText(cancel)
            .setAllowedAuthenticators(AUTHENTICATORS)
            .setConfirmationRequired(false)
            .build();
        prompt=new BiometricPrompt(activity,ContextCompat.getMainExecutor(activity),new BiometricPrompt.AuthenticationCallback(){
            @Override public void onAuthenticationSucceeded(@NonNull BiometricPrompt.AuthenticationResult result){
                BiometricPrompt.CryptoObject crypto=result.getCryptoObject();
                try {
                    Cipher authenticated=crypto==null?null:crypto.getCipher();
                    if(authenticated==null) throw new IllegalStateException();
                    byte[] challenge=new byte[32];
                    new SecureRandom().nextBytes(challenge);
                    authenticated.doFinal(challenge);
                    JSObject value=new JSObject();
                    value.put("authenticated",true);
                    value.put("method",result.getAuthenticationType()==BiometricPrompt.AUTHENTICATION_RESULT_TYPE_BIOMETRIC?"biometric":"unknown");
                    finish(value,null);
                } catch(Exception e){
                    finish(null,"failed");
                }
            }
            @Override public void onAuthenticationError(int code,@NonNull CharSequence message){
                finish(null,BiometricRules.errorCode(code));
            }
            // onAuthenticationFailed: a single unrecognised finger; the system prompt stays open.
        });
        try {
            prompt.authenticate(info,new BiometricPrompt.CryptoObject(cipher));
        } catch(Exception e){
            finish(null,"failed");
        }
    }

    private void finish(JSObject value,String code){
        PluginCall call;
        synchronized(this){call=pending;pending=null;}
        prompt=null;
        if(call==null) return;
        if(value!=null) call.resolve(value);
        else reject(call,code);
    }

    private static void reject(PluginCall call,String code){
        call.reject(BiometricRules.message(code),code);
    }

    private Cipher cipher() throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,key());
        return cipher;
    }

    private SecretKey key() throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if(ks.containsAlias(ALIAS)) return (SecretKey)ks.getKey(ALIAS,null);
        KeyGenParameterSpec.Builder spec=new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .setUserAuthenticationRequired(true)
            .setInvalidatedByBiometricEnrollment(true);
        if(Build.VERSION.SDK_INT>=Build.VERSION_CODES.R)
            spec.setUserAuthenticationParameters(86400,KeyProperties.AUTH_BIOMETRIC_STRONG);
        else spec.setUserAuthenticationValidityDurationSeconds(86400);
        KeyGenerator generator=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        generator.init(spec.build());
        return generator.generateKey();
    }

    private void deleteKey(){
        try {
            KeyStore ks=KeyStore.getInstance("AndroidKeyStore");
            ks.load(null);
            if(ks.containsAlias(ALIAS)) ks.deleteEntry(ALIAS);
        } catch(Exception ignored){}
    }

    @Override protected void handleOnDestroy(){
        if(prompt!=null) prompt.cancelAuthentication();
        finish(null,"cancelled");
        super.handleOnDestroy();
    }
}
