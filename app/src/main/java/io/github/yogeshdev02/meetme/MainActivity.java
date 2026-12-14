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
        WebSettings prefs = web.getSettings();
        prefs.setJavaScriptEnabled(true);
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
    @Override protected void onActivityResult(int code,int status,Intent intent){
        super.onActivityResult(code,status,intent);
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