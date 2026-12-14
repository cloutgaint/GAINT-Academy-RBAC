package com.gaint.academy;

import android.content.SharedPreferences;
import android.os.Build;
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
    private static final String BIOMETRIC_ALIAS="academy_biometric_v1";
    private SharedPreferences prefs(){return getContext().getSharedPreferences("academy_secure_session",0);}
    private KeyStore store() throws Exception {KeyStore ks=KeyStore.getInstance("AndroidKeyStore");ks.load(null);return ks;}
    private SecretKey key(boolean create,boolean biometric) throws Exception {
        KeyStore ks=store();
        String alias=biometric?BIOMETRIC_ALIAS:ALIAS;
        if(ks.containsAlias(alias)) return (SecretKey)ks.getKey(alias,null);
        if(!create) throw new IllegalStateException("Missing key");
        KeyGenerator gen=KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES,"AndroidKeyStore");
        KeyGenParameterSpec.Builder spec=new KeyGenParameterSpec.Builder(alias,KeyProperties.PURPOSE_ENCRYPT|KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256);
        if(biometric){
            spec.setUserAuthenticationRequired(true).setInvalidatedByBiometricEnrollment(true);
            if(Build.VERSION.SDK_INT>=Build.VERSION_CODES.R)
                spec.setUserAuthenticationParameters(86400,KeyProperties.AUTH_BIOMETRIC_STRONG);
            else spec.setUserAuthenticationValidityDurationSeconds(86400);
        }
        gen.init(spec.build());
        return gen.generateKey();
    }
    private String encrypt(String value) throws Exception {
        return encrypt(value,prefs().getBoolean("biometric_enabled",false));
    }
    private String encrypt(String value,boolean biometric) throws Exception {
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,key(true,biometric));
        return Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
    }
    private String decrypt(String data) throws Exception {
        return decrypt(data,prefs().getBoolean("biometric_enabled",false));
    }
    private String decrypt(String data,boolean biometric) throws Exception {
        String[] parts=data.split(":",2);
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,key(false,biometric),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8);
    }
    // Shared, synchronized Keystore bridge for WorkManager, never exposes raw secrets to disk.
    static synchronized String sealForWorker(android.content.Context context,String plain) throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        SharedPreferences p=context.getSharedPreferences("academy_secure_session",0);
        String alias=p.getBoolean("biometric_enabled",false)?BIOMETRIC_ALIAS:ALIAS;
        SecretKey secret=(SecretKey)ks.getKey(alias,null);
        if(secret==null)throw new IllegalStateException("No authenticated session key");
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE,secret);
        return Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP);
    }
    static synchronized String openForWorker(android.content.Context context,String stored) throws Exception {
        KeyStore ks=KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        SharedPreferences p=context.getSharedPreferences("academy_secure_session",0);
        String alias=p.getBoolean("biometric_enabled",false)?BIOMETRIC_ALIAS:ALIAS;
        SecretKey secret=(SecretKey)ks.getKey(alias,null);
        if(secret==null)throw new IllegalStateException("No authenticated session key");
        String[] parts=stored.split(":",2);
        if(parts.length!=2)throw new IllegalArgumentException("Invalid ciphertext");
        Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE,secret,new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
        return new String(cipher.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8);
    }
    static synchronized String[] workerCredentials(android.content.Context context) throws Exception {
        SharedPreferences p=context.getSharedPreferences("academy_secure_session",0);
        String token=p.getString("ciphertext",null),refresh=p.getString("refresh_ciphertext",null);
        if(token==null||refresh==null)throw new IllegalStateException("No authenticated refresh session");
        return new String[]{openForWorker(context,token),openForWorker(context,refresh)};
    }
    static synchronized void rotateForWorker(android.content.Context context,String previousRefresh,String access,String refresh) throws Exception {
        SharedPreferences p=context.getSharedPreferences("academy_secure_session",0);
        String current=p.getString("refresh_ciphertext",null);
        if(current==null||!previousRefresh.equals(openForWorker(context,current)))throw new IllegalStateException("Session changed");
        if(!p.edit().putString("ciphertext",sealForWorker(context,access))
            .putString("refresh_ciphertext",sealForWorker(context,refresh)).commit()) throw new IllegalStateException("Session update failed");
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
            else editor.remove("refresh_ciphertext");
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
    @PluginMethod public synchronized void configureBiometric(PluginCall call){
        boolean enabled=call.getBoolean("enabled",false);
        try {
            SharedPreferences p=prefs();
            if(enabled==p.getBoolean("biometric_enabled",false)){call.resolve();return;}
            String token=p.getString("ciphertext",null),refresh=p.getString("refresh_ciphertext",null);
            String push=p.getString("push_ciphertext",null),grant=p.getString("offline_grant_ciphertext",null);
            String plainToken=token==null?null:decrypt(token,!enabled);
            String plainRefresh=refresh==null?null:decrypt(refresh,!enabled);
            String plainPush=push==null?null:decrypt(push,!enabled);
            String plainGrant=grant==null?null:decrypt(grant,!enabled);
            if(enabled&&key(false,true)==null)throw new IllegalStateException("Biometric key unavailable");
            String nextToken=plainToken==null?null:encrypt(plainToken,enabled);
            String nextRefresh=plainRefresh==null?null:encrypt(plainRefresh,enabled);
            String nextPush=plainPush==null?null:encrypt(plainPush,enabled);
            String nextGrant=plainGrant==null?null:encrypt(plainGrant,enabled);
            SharedPreferences.Editor editor=p.edit().putBoolean("biometric_enabled",enabled);
            if(nextToken==null)editor.remove("ciphertext");else editor.putString("ciphertext",nextToken);
            if(nextRefresh==null)editor.remove("refresh_ciphertext");else editor.putString("refresh_ciphertext",nextRefresh);
            if(nextPush==null)editor.remove("push_ciphertext");else editor.putString("push_ciphertext",nextPush);
            if(nextGrant==null)editor.remove("offline_grant_ciphertext");else editor.putString("offline_grant_ciphertext",nextGrant);
            if(!editor.commit())throw new IllegalStateException("Session migration failed");
            call.resolve();
        }catch(Exception e){call.reject("Biometric session key update failed");}
    }
    @PluginMethod public synchronized void resetBiometric(PluginCall call){
        try {
            if(!prefs().edit().putBoolean("biometric_enabled",false).remove("ciphertext")
                .remove("refresh_ciphertext").remove("push_ciphertext")
                .remove("offline_grant_ciphertext").commit())
                throw new IllegalStateException();
            store().deleteEntry(BIOMETRIC_ALIAS);
            call.resolve();
        }catch(Exception e){call.reject("Biometric session reset failed");}
    }
    @PluginMethod public synchronized void clear(PluginCall call){
        BackgroundTrackingService.stop(getContext(),"Signed out");
        AcademySyncWorker.cancel(getContext());
        AcademySyncStore.wipe(getContext());
        try {
            store().deleteEntry(ALIAS);
            store().deleteEntry(BIOMETRIC_ALIAS);
            if(!prefs().edit().clear().commit()) throw new IllegalStateException();
            AcademyDownloadsPlugin.clear(getContext());
            call.resolve();
        }catch(Exception e){call.reject("Secure session removal failed");}
    }
    @PluginMethod public synchronized void savePush(PluginCall call){
        try {
            JSObject value=call.getObject("value");
            if(value==null||value.toString().length()>2048) throw new IllegalArgumentException();
            if(!prefs().edit().putString("push_ciphertext",encrypt(value.toString())).commit()) throw new IllegalStateException();
            call.resolve();
        }catch(Exception e){call.reject("Secure push storage failed");}
    }
    @PluginMethod public synchronized void readPush(PluginCall call){
        try {
            JSObject result=new JSObject();
            String value=prefs().getString("push_ciphertext",null);
            if(value!=null) result.put("value",new JSObject(decrypt(value)));
            call.resolve(result);
        }catch(Exception e){call.reject("Secure push restore failed");}
    }
    @PluginMethod public synchronized void clearPush(PluginCall call){
        if(prefs().edit().remove("push_ciphertext").commit()) call.resolve();
        else call.reject("Secure push removal failed");
    }
    // Offline authorization snapshots are encrypted with the same Android Keystore AES-GCM key.
    // They are not exposed in SharedPreferences or restored without the session ciphertext.
    @PluginMethod public synchronized void saveOfflineGrant(PluginCall call) {
        try {
            String value = call.getString("value");
            if (value == null || value.isEmpty() || value.length() > 8192 ||
                prefs().getString("ciphertext", null) == null) throw new IllegalArgumentException();
            if (!prefs().edit().putString("offline_grant_ciphertext", encrypt(value)).commit())
                throw new IllegalStateException();
            call.resolve();
        } catch (Exception e) { call.reject("Offline grant save failed"); }
    }
    @PluginMethod public synchronized void readOfflineGrant(PluginCall call) {
        try {
            JSObject result = new JSObject();
            String data = prefs().getString("offline_grant_ciphertext", null);
            if (data != null) {
                if (prefs().getString("ciphertext", null) == null)
                    throw new IllegalStateException("Missing authenticated session");
                result.put("value", decrypt(data));
            }
            call.resolve(result);
        } catch (Exception e) { call.reject("Offline grant restore failed"); }
    }
    @PluginMethod public synchronized void clearOfflineGrant(PluginCall call) {
        if (prefs().edit().remove("offline_grant_ciphertext").commit()) call.resolve();
        else call.reject("Offline grant removal failed");
    }
    // The encryption key stays in Android Keystore; record identity is authenticated.
    @PluginMethod public synchronized void encryptOffline(PluginCall call){
        try {
            String value=call.getString("value"),record=call.getString("record");
            if(value==null||value.length()>2097152||record==null||record.length()>4096) throw new IllegalArgumentException();
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.ENCRYPT_MODE,key(true,false));
            cipher.updateAAD(record.getBytes(StandardCharsets.UTF_8));
            JSObject result=new JSObject();
            result.put("data",Base64.encodeToString(cipher.getIV(),Base64.NO_WRAP)+":"+Base64.encodeToString(cipher.doFinal(value.getBytes(StandardCharsets.UTF_8)),Base64.NO_WRAP));
            call.resolve(result);
        }catch(Exception e){call.reject("Offline encryption failed");}
    }
    @PluginMethod public synchronized void decryptOffline(PluginCall call){
        try {
            String value=call.getString("data"),record=call.getString("record");
            if(value==null||value.length()>12582912||record==null||record.length()>4096) throw new IllegalArgumentException();
            String[] parts=value.split(":",2);
            Cipher cipher=Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE,key(false,false),new GCMParameterSpec(128,Base64.decode(parts[0],Base64.NO_WRAP)));
            cipher.updateAAD(record.getBytes(StandardCharsets.UTF_8));
            JSObject result=new JSObject();
            result.put("value",new String(cipher.doFinal(Base64.decode(parts[1],Base64.NO_WRAP)),StandardCharsets.UTF_8));
            call.resolve(result);
        }catch(Exception e){call.reject("Offline decryption failed");}
    }
}
