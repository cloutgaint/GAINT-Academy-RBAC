package com.gaint.academy;
import android.content.Intent;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
@CapacitorPlugin(name="AcademyLinks")
public class AcademyLinksPlugin extends Plugin {
 @PluginMethod public void getLaunchUrl(PluginCall call){
  Intent intent=getActivity().getIntent();
  JSObject result=new JSObject();
  if(intent!=null&&Intent.ACTION_VIEW.equals(intent.getAction())&&intent.getData()!=null)result.put("url",intent.getDataString());
  call.resolve(result);
 }
 @Override protected void handleOnNewIntent(Intent intent){
  if(Intent.ACTION_VIEW.equals(intent.getAction())&&intent.getData()!=null)notifyListeners("appUrlOpen",new JSObject().put("url",intent.getDataString()),true);
 }
}