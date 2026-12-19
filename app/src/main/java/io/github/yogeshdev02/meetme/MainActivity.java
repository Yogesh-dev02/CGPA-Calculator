package io.github.yogeshdev02.meetme;

import android.app.Activity;
import android.content.*;
import android.net.Uri;
import android.os.Bundle;
import android.view.*;
import android.webkit.*;
import android.widget.*;

public class MainActivity extends Activity {
    private static final String HOME = "https://yogesh-dev02.github.io/meet-me/";
    private static final int PICK = 9;
    private ValueCallback<Uri[]> result;
    private WebView web;
    private PermissionRequest request;
    private String[] allowed;
    private boolean inApp(){
        return web.getUrl()!=null && trusted(Uri.parse(web.getUrl()));
    }
    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] grants){
        super.onRequestPermissionsResult(code,permissions,grants);
        if(code!=42 || request==null)return;
        PermissionRequest pending=request;
        request=null;
        boolean ok=inApp() && grants.length==allowed.length;
        for(int grant:grants)ok &= grant==android.content.pm.PackageManager.PERMISSION_GRANTED;
        if(ok)pending.grant(allowed);else pending.deny();
    }
    private ProgressBar loading;
    private Button retry;
    private boolean trusted(Uri url) {
        return "https".equals(url.getScheme()) && "yogesh-dev02.github.io".equals(url.getHost())
            && (url.getPort()==-1 || url.getPort()==443)
            && ("/meet-me/".equals(url.getPath()) || "/meet-me/index.html".equals(url.getPath()));
    }
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        root.setOnApplyWindowInsetsListener((v,insets)->{
            v.setPadding(insets.getSystemWindowInsetLeft(),insets.getSystemWindowInsetTop(),
                insets.getSystemWindowInsetRight(),insets.getSystemWindowInsetBottom());
            return insets.consumeSystemWindowInsets();
        });
        web = new WebView(this);
        web.setBackgroundColor(0xFFF7F7FE);
        WebSettings prefs = web.getSettings();
        prefs.setJavaScriptEnabled(true);
        prefs.setUserAgentString(prefs.getUserAgentString()+" MeetMeAndroid/1.3");
        prefs.setMediaPlaybackRequiresUserGesture(false);
        prefs.setDomStorageEnabled(true);
        prefs.setAllowFileAccess(false);
        prefs.setAllowContentAccess(false);
        prefs.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        CookieManager.getInstance().setAcceptThirdPartyCookies(web,false);
        loading = new ProgressBar(this,null,android.R.attr.progressBarStyleHorizontal);
        retry = new Button(this);
        retry.setText("Connection unavailable · Tap to retry");
        retry.setVisibility(View.GONE);
        retry.setOnClickListener(v->web.loadUrl(HOME));
        root.addView(web,new FrameLayout.LayoutParams(-1,-1));
        root.addView(loading,new FrameLayout.LayoutParams(-1,-2,Gravity.TOP));
        root.addView(retry,new FrameLayout.LayoutParams(-2,-2,Gravity.CENTER));
        setContentView(root);
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView view,WebResourceRequest req){
                Uri url=req.getUrl();
                if(trusted(url))return false;
                if(req.isForMainFrame() && req.hasGesture() && inApp() && "meetmeshare".equals(url.getScheme()) && "send".equals(url.getHost())){
                    String link=url.getQueryParameter("url");
                    if(link!=null && link.startsWith(HOME) && trusted(Uri.parse(link))){
                        startActivity(Intent.createChooser(new Intent(Intent.ACTION_SEND)
                            .setType("text/plain").putExtra(Intent.EXTRA_TEXT,link),"Share Meet Me"));
                    }
                    return true;
                }
                if(req.isForMainFrame() && req.hasGesture() && "https".equals(url.getScheme())){
                    try{startActivity(new Intent(Intent.ACTION_VIEW,url));}
                    catch(ActivityNotFoundException ignored){}
                }
                return true;
            }
            @Override public void onPageStarted(WebView view,String url,android.graphics.Bitmap icon){
                web.setVisibility(View.VISIBLE);
                retry.setVisibility(View.GONE);
            }
            @Override public void onReceivedError(WebView view,WebResourceRequest req,WebResourceError err){
                if(req.isForMainFrame()){
                    web.setVisibility(View.GONE);
                    retry.setVisibility(View.VISIBLE);
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient(){
            @Override public boolean onJsPrompt(WebView v,String origin,String message,String data,JsPromptResult reply){
                if (!"MeetMe.SavePhoto".equals(message)) return false;
                if(!inApp() || origin==null || !trusted(Uri.parse(origin)) || data==null ||
                    data.length()>32000000 || saving || pendingPhoto!=null){
                    reply.confirm("busy");return true;
                }
                saving=true;
                reply.confirm("queued");
                new Thread(()->{
                    try{
                        byte[] bytes=android.util.Base64.decode(data,android.util.Base64.DEFAULT);
                        android.graphics.BitmapFactory.Options opts=new android.graphics.BitmapFactory.Options();
                        opts.inJustDecodeBounds=true;
                        android.graphics.BitmapFactory.decodeByteArray(bytes,0,bytes.length,opts);
                        String mime=opts.outMimeType;
                        if(opts.outWidth<1 || opts.outHeight<1 ||
                          !("image/jpeg".equals(mime)||"image/png".equals(mime)||"image/webp".equals(mime)))throw new java.io.IOException();
                        String name="MeetMe-"+System.currentTimeMillis()+("." + ("image/jpeg".equals(mime)?"jpg":mime.substring(6)));
                        if(android.os.Build.VERSION.SDK_INT<29){
                            runOnUiThread(()->{
                                pendingPhoto=bytes;
                                try{startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                                    .addCategory(Intent.CATEGORY_OPENABLE).setType(mime).putExtra(Intent.EXTRA_TITLE,name),77);}
                                catch(Exception e){pendingPhoto=null;finishSave("Choose a file manager to save photos");}
                            });
                            return;
                        }
                        ContentValues meta=new ContentValues();
                        meta.put("_display_name",name);meta.put("mime_type",mime);
                        meta.put("relative_path","Pictures/Meet Me");meta.put("is_pending",1);
                        Uri uri=getContentResolver().insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI,meta);
                        if(uri==null)throw new java.io.IOException();
                        try{
                            writePhoto(uri,bytes);
                            meta.clear();meta.put("is_pending",0);
                            if(getContentResolver().update(uri,meta,null,null)!=1)throw new java.io.IOException();
                        }catch(Exception e){getContentResolver().delete(uri,null,null);throw e;}
                        finishSave("Saved to Pictures / Meet Me");
                    }catch(Exception e){finishSave("Could not save photo. Check free space.");}
                }).start();
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest req){
                if(!inApp() || !Uri.parse(HOME).getAuthority().equals(req.getOrigin().getAuthority())
                    || !"https".equals(req.getOrigin().getScheme()) || request!=null){req.deny();return;}
                String[] resources=req.getResources();
                String[] permissions=new String[resources.length];
                for(int i=0;i<resources.length;i++){
                    if(PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(resources[i]))permissions[i]=android.Manifest.permission.RECORD_AUDIO;
                    else if(PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(resources[i]))permissions[i]=android.Manifest.permission.CAMERA;
                    else {req.deny();return;}
                }
                request=req;
                allowed=resources;
                requestPermissions(permissions,42);
            }
            @Override public void onPermissionRequestCanceled(PermissionRequest req){
                if(request==req)request=null;
            }
            @Override public void onProgressChanged(WebView v,int p){
                loading.setProgress(p);
                loading.setVisibility(p>=100?View.GONE:View.VISIBLE);
            }
            @Override public boolean onShowFileChooser(WebView v,ValueCallback<Uri[]> cb,FileChooserParams params){
                if(result!=null){result.onReceiveValue(null);result=null;}
                if(v.getUrl()==null || !trusted(Uri.parse(v.getUrl())))return false;
                result=cb;
                try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"),PICK);}
                catch(ActivityNotFoundException e){result=null;return false;}
                return true;
            }
        });
        web.loadUrl(HOME);
    }
    private boolean saving;
    private byte[] pendingPhoto;
    private void writePhoto(Uri uri,byte[] data)throws java.io.IOException{
        try(java.io.OutputStream out=getContentResolver().openOutputStream(uri)){
            if(out==null)throw new java.io.IOException();
            out.write(data);
        }
    }
    private void finishSave(String msg){
        runOnUiThread(()->{saving=false;Toast.makeText(this,msg,Toast.LENGTH_SHORT).show();});
    }
    @Override protected void onActivityResult(int code,int status,Intent intent){
        super.onActivityResult(code,status,intent);
        if(code==77){
            byte[] bytes=pendingPhoto;pendingPhoto=null;
            Uri uri=status==RESULT_OK && intent!=null?intent.getData():null;
            if(bytes==null||uri==null||!"content".equals(uri.getScheme())){finishSave("Save cancelled");return;}
            new Thread(()->{try{writePhoto(uri,bytes);finishSave("Photo saved");}
                catch(Exception e){finishSave("Photo could not be saved");}}).start();
            return;
        }
        if(code!=PICK||result==null)return;
        Uri data=status==RESULT_OK&&intent!=null?intent.getData():null;
        result.onReceiveValue(data!=null && "content".equals(data.getScheme())?new Uri[]{data}:null);
        result=null;
    }
    @Override public void onBackPressed(){
        if(web.getVisibility()!=View.VISIBLE){finish();return;}
        web.evaluateJavascript("(function(){if(window.meetBack)return window.meetBack();return false})()",ans->{
            if(!"true".equals(ans))finish();
        });
    }
    @Override protected void onDestroy(){
        if(result!=null)result.onReceiveValue(null);
        web.destroy();
        super.onDestroy();
    }
}