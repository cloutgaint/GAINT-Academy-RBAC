package com.gaint.academy;

import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/** Opens user-requested API documents through read-only private FileProvider URIs. */
@CapacitorPlugin(name="AcademyDownloads")
public class AcademyDownloadsPlugin extends Plugin {
    private static final Object LOCK=new Object();
    private static final int MAX_BYTES=20*1024*1024;
    private static final long MAX_CACHE=50L*1024*1024, MAX_AGE=24L*60*60*1000;
    private static long generation;
    private static final Map<String,String> TYPES=new HashMap<>();
    static {
        TYPES.put("pdf","application/pdf");TYPES.put("csv","text/csv");TYPES.put("txt","text/plain");TYPES.put("json","application/json");
        TYPES.put("png","image/png");TYPES.put("jpg","image/jpeg");TYPES.put("jpeg","image/jpeg");TYPES.put("webp","image/webp");
        TYPES.put("mp4","video/mp4");TYPES.put("mp3","audio/mpeg");
        TYPES.put("docx","application/vnd.openxmlformats-officedocument.wordprocessingml.document");
        TYPES.put("xlsx","application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        TYPES.put("pptx","application/vnd.openxmlformats-officedocument.presentationml.presentation");
    }
    private static File directory(Context context) {return new File(context.getCacheDir(),"academy_downloads");}
    private static boolean owned(File root,File file) throws Exception {return file.getCanonicalPath().startsWith(root.getCanonicalPath()+File.separator);}
    private static boolean remove(Context context,File root,File folder) {
        try {
            if(!owned(root,folder))return false;
            File[] files=folder.listFiles();
            if(files!=null)for(File file:files) {
                if(file.isDirectory()||!owned(root,file))return false;
                try {context.revokeUriPermission(FileProvider.getUriForFile(context,context.getPackageName()+".fileprovider",file),Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(Exception ignored){}
                if(file.exists()&&!file.delete())return false;
            }
            return !folder.exists()||folder.delete();
        } catch(Exception ignored) {return false;}
    }
    /** Called before a native token/scope change or logout. Also invalidates queued opens. */
    public static void clear(Context context) {
        synchronized(LOCK) {
            generation++;
            File root=directory(context);File[] folders=root.listFiles();
            if(folders!=null)for(File folder:folders)if(!remove(context,root,folder))throw new IllegalStateException("Private document cleanup failed; retry clearing the session");
            if(root.exists()&&!root.delete())throw new IllegalStateException("Private document cleanup failed; retry clearing the session");
        }
    }
    private static void prune(Context context,File root,long incoming) {
        File[] folders=root.listFiles();if(folders==null)return;
        Arrays.sort(folders,Comparator.comparingLong(File::lastModified));
        long total=0;
        for(File folder:folders) {
            File[] files=folder.listFiles();
            if(files!=null)for(File file:files)if(file.isFile())total+=file.length();
        }
        for(File folder:folders) {
            if(System.currentTimeMillis()-folder.lastModified()<=MAX_AGE&&total+incoming<=MAX_CACHE)continue;
            long size=0;File[] files=folder.listFiles();if(files!=null)for(File file:files)if(file.isFile())size+=file.length();
            if(!remove(context,root,folder))throw new IllegalStateException("Unable to clear old private documents");total-=size;
        }
    }
    private static boolean prefix(byte[] bytes,int... signature) {
        if(bytes.length<signature.length)return false;
        for(int index=0;index<signature.length;index++)if((bytes[index]&255)!=signature[index])return false;
        return true;
    }
    private static boolean safeFilename(String name) {
        if(name==null||name.length()<1||name.length()>180||!name.equals(name.trim())||name.startsWith(".")||name.contains(".."))return false;
        for(int index=0;index<name.length();index++) {
            char value=name.charAt(index);
            if(value=='/'||value=='\\'||value=='<'||value=='>'||value==':'||value=='"'||value=='|'||value=='?'||value=='*'||Character.isISOControl(value)||Character.getType(value)==Character.FORMAT)return false;
        }
        return true;
    }
    private static boolean contentMatches(byte[] bytes,String extension) {
        if(extension.equals("pdf"))return prefix(bytes,37,80,68,70,45);
        if(extension.equals("png"))return prefix(bytes,137,80,78,71,13,10,26,10);
        if(extension.equals("jpg")||extension.equals("jpeg"))return prefix(bytes,255,216,255);
        if(extension.equals("webp"))return bytes.length>=12&&new String(bytes,0,4,StandardCharsets.US_ASCII).equals("RIFF")&&new String(bytes,8,4,StandardCharsets.US_ASCII).equals("WEBP");
        if(extension.equals("mp4"))return bytes.length>=12&&new String(bytes,4,4,StandardCharsets.US_ASCII).equals("ftyp");
        if(extension.equals("mp3"))return bytes.length>=10&&prefix(bytes,73,68,51)&&bytes[3]>=2&&bytes[3]<=4&&(bytes[6]&128)==0&&(bytes[7]&128)==0&&(bytes[8]&128)==0&&(bytes[9]&128)==0 || bytes.length>=4&&(bytes[0]&255)==255&&(bytes[1]&224)==224&&(bytes[1]&24)!=8&&(bytes[1]&6)!=0&&(bytes[2]&240)!=240&&(bytes[2]&12)!=12;
        if(extension.equals("docx")||extension.equals("xlsx")||extension.equals("pptx"))return prefix(bytes,80,75,3,4);
        return true;
    }
    @PluginMethod public void open(PluginCall call) {
        File file=null;
        try {
            final long expected;
            synchronized(LOCK) {expected=generation;}
            String filename=call.getString("filename"),mime=call.getString("mimeType"),base64=call.getString("base64");
            if(!safeFilename(filename))throw new IllegalArgumentException("Choose a safe document filename");
            int dot=filename.lastIndexOf('.');String extension=dot<0?"":filename.substring(dot+1).toLowerCase(Locale.ROOT);
            if(!TYPES.containsKey(extension)||!TYPES.get(extension).equals(mime))throw new IllegalArgumentException("Unsupported document type");
            if(base64==null||base64.length()>((MAX_BYTES+2)/3)*4||!base64.matches("[A-Za-z0-9+/]*={0,2}"))throw new IllegalArgumentException("Document exceeds the 20 MB limit or has invalid data");
            byte[] bytes=Base64.decode(base64,Base64.NO_WRAP);
            if(bytes.length==0||bytes.length>MAX_BYTES||!contentMatches(bytes,extension))throw new IllegalArgumentException("Document content does not match its type");
            final Uri uri;
            synchronized(LOCK) {
                if(expected!=generation)throw new IllegalStateException("Session changed before document could be opened");
                File root=directory(getContext());if(!root.isDirectory()&&!root.mkdirs())throw new IllegalStateException();
                prune(getContext(),root,bytes.length);
                File folder=new File(root,UUID.randomUUID().toString());if(!folder.mkdir())throw new IllegalStateException();
                file=new File(folder,filename);
                try(FileOutputStream output=new FileOutputStream(file)) {output.write(bytes);}
                uri=FileProvider.getUriForFile(getContext(),getContext().getPackageName()+".fileprovider",file);
            }
            final File saved=file;final String type=mime;
            getActivity().runOnUiThread(()->{
                synchronized(LOCK) {
                    if(expected!=generation||!saved.isFile()) {call.reject("Session changed before document could be opened");return;}
                    try {
                        Intent view=new Intent(Intent.ACTION_VIEW).setDataAndType(uri,type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        view.setClipData(ClipData.newRawUri("GAINT document",uri));
                        getActivity().startActivity(view);
                        JSObject result=new JSObject();result.put("opened",true);result.put("filename",saved.getName());call.resolve(result);
                    } catch(ActivityNotFoundException error) {
                        remove(getContext(),directory(getContext()),saved.getParentFile());
                        call.reject("No document viewer is installed for this file type");
                    } catch(Exception error) {
                        remove(getContext(),directory(getContext()),saved.getParentFile());call.reject("Unable to open document securely");
                    }
                }
            });
        } catch(Exception error) {
            if(file!=null)remove(getContext(),directory(getContext()),file.getParentFile());
            call.reject((error instanceof IllegalArgumentException||error instanceof IllegalStateException)&&error.getMessage()!=null?error.getMessage():"Unable to save document securely");
        }
    }
}
