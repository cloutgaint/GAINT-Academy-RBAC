package com.gaint.academy;

import android.content.ActivityNotFoundException;
import android.app.Activity;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.annotation.ActivityCallback;
import android.print.PrintDocumentInfo;
import java.io.InputStream;
import java.io.OutputStream;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import android.graphics.BitmapFactory;
import android.os.Bundle;
import android.os.CancellationSignal;
import android.os.Handler;
import android.os.Looper;
import android.os.ParcelFileDescriptor;
import android.print.PageRange;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintJob;
import android.print.PrintManager;
import android.webkit.WebView;
import android.webkit.WebViewClient;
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
    private static WebView printingView;
    private static PrintJob printingJob;
    private static final Map<String,String> TYPES=new HashMap<>();
    static {
        TYPES.put("zip","application/zip");TYPES.put("pdf","application/pdf");TYPES.put("csv","text/csv");TYPES.put("txt","text/plain");TYPES.put("json","application/json");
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
            final WebView previousView=printingView;final PrintJob previousJob=printingJob;
            printingView=null;printingJob=null;
            if(previousView!=null||previousJob!=null)new Handler(Looper.getMainLooper()).post(()->{if(previousJob!=null)previousJob.cancel();if(previousView!=null)previousView.destroy();});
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
        if(extension.equals("zip")||extension.equals("docx")||extension.equals("xlsx")||extension.equals("pptx"))return prefix(bytes,80,75,3,4);
        return true;
    }
    @PluginMethod public void open(PluginCall call) {
        File file=null;
        try {
            final long expected;
            synchronized(LOCK) {expected=generation;}
            String filename=call.getString("filename"),mime=call.getString("mimeType"),base64=call.getString("base64");
            final String action=call.getString("action","open");
            if(!action.equals("open")&&!action.equals("share")&&!action.equals("save")&&!action.equals("print"))throw new IllegalArgumentException("Unsupported document action");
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
                        if(action.equals("save")){
                            Intent picker=new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(type).putExtra(Intent.EXTRA_TITLE,saved.getName());
                            call.getData().put("privatePath",saved.getAbsolutePath());
                            call.getData().put("generation",expected);
                            startActivityForResult(call,picker,"saveResult");return;
                        }
                        if(action.equals("print")){
                            if(!"application/pdf".equals(type))throw new IllegalArgumentException("Only PDF documents can be printed directly");
                            PrintManager manager=(PrintManager)getActivity().getSystemService(Context.PRINT_SERVICE);
                            if(manager==null||printingJob!=null)throw new IllegalStateException("Print service unavailable or busy");
                            printingJob=manager.print(saved.getName(),new PrintDocumentAdapter(){
                                @Override public void onLayout(PrintAttributes oldA,PrintAttributes newA,CancellationSignal cancel,LayoutResultCallback cb,Bundle extras){
                                    if(cancel.isCanceled()||expected!=generation){cb.onLayoutCancelled();return;}
                                    cb.onLayoutFinished(new PrintDocumentInfo.Builder(saved.getName()).setContentType(PrintDocumentInfo.CONTENT_TYPE_DOCUMENT).setPageCount(PrintDocumentInfo.PAGE_COUNT_UNKNOWN).build(),true);
                                }
                                @Override public void onWrite(PageRange[] pages,ParcelFileDescriptor dest,CancellationSignal cancel,WriteResultCallback cb){
                                    synchronized(LOCK){
                                        if(cancel.isCanceled()||expected!=generation){cb.onWriteCancelled();return;}
                                        try(InputStream in=new java.io.FileInputStream(saved);OutputStream out=new ParcelFileDescriptor.AutoCloseOutputStream(dest)){
                                            byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1){if(cancel.isCanceled()){cb.onWriteCancelled();return;}out.write(buf,0,n);}
                                            cb.onWriteFinished(new PageRange[]{PageRange.ALL_PAGES});
                                        }catch(Exception e){cb.onWriteFailed("Unable to read PDF");}
                                    }
                                }
                                @Override public void onFinish(){synchronized(LOCK){printingJob=null;}}
                            },new PrintAttributes.Builder().build());
                            call.resolve(new JSObject().put("printDialogShown",true));return;
                        }
                        Intent view=action.equals("share")?new Intent(Intent.ACTION_SEND).setType(type).putExtra(Intent.EXTRA_STREAM,uri):new Intent(Intent.ACTION_VIEW).setDataAndType(uri,type);
                        view.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        view.setClipData(ClipData.newRawUri("GAINT document",uri));
                        getActivity().startActivity(action.equals("share")?Intent.createChooser(view,"Save or share GAINT document"):view);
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
    @PluginMethod public void pick(PluginCall call){
        Intent intent=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
        intent.putExtra(Intent.EXTRA_MIME_TYPES,new String[]{"application/pdf","image/jpeg","image/png"});
        synchronized(LOCK){call.getData().put("generation",generation);}
        try{startActivityForResult(call,intent,"pickResult");}catch(Exception e){call.reject("Document picker unavailable");}
    }
    @ActivityCallback private void pickResult(PluginCall call,ActivityResult result){
        if(call==null)return;
        if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null||result.getData().getData()==null){call.resolve(new JSObject().put("cancelled",true));return;}
        synchronized(LOCK){
            try{
                if(call.getData().optLong("generation",-1)!=generation)throw new IllegalStateException();
                Uri uri=result.getData().getData();
                String mime=getContext().getContentResolver().getType(uri);
                String ext="application/pdf".equals(mime)?"pdf":"image/jpeg".equals(mime)?"jpg":"image/png".equals(mime)?"png":"";
                if(ext.isEmpty())throw new IllegalArgumentException("Unsupported file type");
                try(InputStream in=getContext().getContentResolver().openInputStream(uri);java.io.ByteArrayOutputStream out=new java.io.ByteArrayOutputStream()){
                    if(in==null)throw new java.io.IOException();
                    byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1){if(out.size()+n>MAX_BYTES)throw new IllegalArgumentException("File exceeds 20 MB");out.write(buf,0,n);}
                    byte[] bytes=out.toByteArray();
                    if(!contentMatches(bytes,ext))throw new IllegalArgumentException("Invalid file content");
                    call.resolve(new JSObject().put("filename","document."+ext).put("mimeType",mime).put("base64",Base64.encodeToString(bytes,Base64.NO_WRAP)));
                }
            }catch(Exception e){call.reject(e instanceof IllegalArgumentException?e.getMessage():"Unable to read selected document");}
        }
    }
    @ActivityCallback private void saveResult(PluginCall call,ActivityResult result){
        if(call==null)return;
        if(result.getResultCode()!=Activity.RESULT_OK||result.getData()==null||result.getData().getData()==null){call.resolve(new JSObject().put("cancelled",true));return;}
        synchronized(LOCK){
            try{
                File file=new File(call.getString("privatePath",""));
                if(call.getData().optLong("generation",-1)!=generation||!owned(directory(getContext()),file)||!file.isFile())throw new IllegalStateException("Session changed");
                try(InputStream in=new java.io.FileInputStream(file);OutputStream out=getContext().getContentResolver().openOutputStream(result.getData().getData(),"w")){
                    if(out==null)throw new java.io.IOException("Destination unavailable");
                    byte[] buf=new byte[8192];int n;while((n=in.read(buf))!=-1)out.write(buf,0,n);
                }
                call.resolve(new JSObject().put("saved",true).put("filename",file.getName()));
            }catch(Exception e){call.reject("Unable to save document to selected location");}
        }
    }
    /** Native print UI receives escaped text and an optional bounded PNG, never HTML/URLs. */
    @PluginMethod public void print(PluginCall call) {
        try {
            final String title=call.getString("title"),text=call.getString("text"),image=call.getString("imageBase64");
            if(title==null||title.length()>180||text==null||text.trim().isEmpty()||text.length()>200000)throw new IllegalArgumentException("Invalid printable content");
            if(image!=null) {
                if(image.length()>2*1024*1024||!image.matches("[A-Za-z0-9+/]*={0,2}"))throw new IllegalArgumentException("Invalid printable image");
                byte[] bytes=Base64.decode(image,Base64.NO_WRAP);
                if(!prefix(bytes,137,80,78,71,13,10,26,10))throw new IllegalArgumentException("Printable image must be PNG");
                BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;
                BitmapFactory.decodeByteArray(bytes,0,bytes.length,bounds);
                if(bounds.outWidth<1||bounds.outHeight<1||bounds.outWidth>2048||bounds.outHeight>2048)throw new IllegalArgumentException("Printable image dimensions exceed the limit");
            }
            final long expected;synchronized(LOCK){expected=generation;}
            final String html="<!doctype html><html><head><meta charset='utf-8'><meta http-equiv='Content-Security-Policy' content=\"default-src 'none'; img-src data:; style-src 'unsafe-inline'\"><style>body{font:14px sans-serif;color:#111;padding:24px}pre{white-space:pre-wrap;overflow-wrap:anywhere}img{width:180px;height:180px}</style></head><body><h1>"+android.text.TextUtils.htmlEncode(title)+"</h1><pre>"+android.text.TextUtils.htmlEncode(text)+"</pre>"+(image==null?"":"<img alt='Identity QR' src='data:image/png;base64,"+image+"'>")+"</body></html>";
            getActivity().runOnUiThread(()->{
                synchronized(LOCK) {
                    if(expected!=generation){call.reject("Session changed before printing");return;}
                    if(printingView!=null||printingJob!=null){call.reject("A print dialog is already active");return;}
                    final PrintManager manager=(PrintManager)getActivity().getSystemService(Context.PRINT_SERVICE);
                    if(manager==null){call.reject("Printing is unavailable on this device");return;}
                    final WebView view=new WebView(getActivity());printingView=view;
                    view.getSettings().setJavaScriptEnabled(false);view.getSettings().setBlockNetworkLoads(true);
                    view.getSettings().setAllowFileAccess(false);view.getSettings().setAllowContentAccess(false);
                    view.getSettings().setMixedContentMode(android.webkit.WebSettings.MIXED_CONTENT_NEVER_ALLOW);
                    view.setWebViewClient(new WebViewClient(){
                        private boolean started;
                        @Override public void onPageFinished(WebView ignored,String url){
                            synchronized(LOCK){
                                if(started||printingView!=view||expected!=generation)return;started=true;
                                final PrintDocumentAdapter adapter=view.createPrintDocumentAdapter(title);
                                PrintDocumentAdapter guarded=new PrintDocumentAdapter(){
                                    @Override public void onStart(){adapter.onStart();}
                                    @Override public void onLayout(PrintAttributes oldAttributes,PrintAttributes newAttributes,CancellationSignal cancel,LayoutResultCallback result,Bundle extras){
                                        synchronized(LOCK){if(expected!=generation){result.onLayoutCancelled();return;}adapter.onLayout(oldAttributes,newAttributes,cancel,result,extras);}
                                    }
                                    @Override public void onWrite(PageRange[] pages,ParcelFileDescriptor destination,CancellationSignal cancel,WriteResultCallback result){
                                        synchronized(LOCK){if(expected!=generation){result.onWriteCancelled();return;}adapter.onWrite(pages,destination,cancel,result);}
                                    }
                                    @Override public void onFinish(){
                                        synchronized(LOCK){if(printingView==view){adapter.onFinish();view.destroy();printingView=null;printingJob=null;}}
                                    }
                                };
                                try{printingJob=manager.print(title,guarded,new PrintAttributes.Builder().build());call.resolve(new JSObject().put("printDialogShown",true));}
                                catch(Exception error){view.destroy();printingView=null;printingJob=null;call.reject("Unable to show the print dialog");}
                            }
                        }
                    });
                    view.loadDataWithBaseURL(null,html,"text/html","UTF-8",null);
                }
            });
        }catch(Exception error){call.reject(error instanceof IllegalArgumentException?error.getMessage():"Unable to print securely");}
    }
}
