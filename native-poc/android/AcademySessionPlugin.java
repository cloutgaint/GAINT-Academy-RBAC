package com.gaint.academy;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.security.KeyStore;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name="AcademySession")
public class AcademySessionPlugin extends Plugin {
    private static final String ALIAS="academy_session_v1";
    private SharedPreferences prefs(){return getContext().getSharedPreferences("academy_secure_session",0);}
    private KeyStore store() throws Exception {KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);return ks;}
    private SecretKey key(boolean create) throws Exception {
        KeyStore ks=store();
        if(ks.containsAlias(ALIAS)) return (SecretKey)ks.getKey(ALIAS,null);
        if(!create) throw new IllegalStateException("Missing key");
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        gen.init(new KeyGenParameterSpec.Builder(ALIAS,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return gen.generateKey();
    }
    private String encrypt(String value) throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,key(true));
        return Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
    }
    private String decrypt(String data) throws Exception {
        String[] parts=data.split(":",2);
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,key(false),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8);
    }
    @PluginMethod public synchronized void save(PluginCall call){
        BackgroundTrackingService.stop(getContext(),"Session changed; restart sharing to authorize this session");
        try {
            AcademyDownloadsPlugin.clear(getContext());
            String value=call.getString("token");
            String refresh=call.getString("refreshToken");
            if(value==null||value.isEmpty()||value.length()>16384) throw new IllegalArgumentException();
            if(refresh!=null&&(refresh.isEmpty()||refresh.length()>16384)) throw new IllegalArgumentException();
            SharedPreferences.Editor editor=prefs().edit().putString("ciphertext",encrypt(value));
            if(refresh!=null) editor.putString("refresh_ciphertext",encrypt(refresh));
            if(!editor.commit()) throw new IllegalStateException();
            call.resolve();
        }catch(Exception e){call.reject("Secure session save failed");}
    }
    @PluginMethod public synchronized void restore(PluginCall call){
        try {
            JSObject result=new JSObject();
            String data=prefs().getString("ciphertext",null);
            if(data!=null) result.put("token",decrypt(data));
            String refresh=prefs().getString("refresh_ciphertext",null);
            if(refresh!=null) result.put("refreshToken",decrypt(refresh));
            call.resolve(result);
        }catch(Exception e){call.reject("Secure session restore failed");}
    }
    @PluginMethod public synchronized void clear(PluginCall call){
        BackgroundTrackingService.stop(getContext(),"Signed out");
        try {
            store().deleteEntry(ALIAS);
            if(!prefs().edit().clear().commit()) throw new IllegalStateException();
            AcademyDownloadsPlugin.clear(getContext());
            call.resolve();
        }catch(Exception e){call.reject("Secure session removal failed");}
    }
}
