package com.funhousedigital.hintcoach;

import android.app.Activity;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import androidx.annotation.RequiresApi;
import androidx.core.content.FileProvider;

import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

/**
 * FunHouse Hint Coach for Android.
 *
 * The whole web app lives inside the APK (assets/app). It is shown in a WebView through a private
 * address (https://appassets.androidplatform.net/assets/app/), so ES modules, fetch and audio work
 * without a server. The app has no INTERNET permission and the WebView refuses to leave its own address,
 * so nothing can leave the phone. The only bridge to Android is shareCsv(), used by "Export session notes".
 */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String PREFIX = "/assets/";
    private static final String START = "https://" + HOST + PREFIX + "app/index.html";
    private static final Map<String, String> MIME = new HashMap<>();

    static {
        MIME.put("html", "text/html");
        MIME.put("js", "text/javascript");
        MIME.put("mjs", "text/javascript");
        MIME.put("css", "text/css");
        MIME.put("json", "application/json");
        MIME.put("webmanifest", "application/manifest+json");
        MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png");
        MIME.put("mp3", "audio/mpeg");
        MIME.put("woff2", "font/woff2");
        MIME.put("txt", "text/plain");
    }

    private WebView web;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        clearOldExports();

        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setBuiltInZoomControls(false);
        s.setSupportZoom(false);
        s.setMediaPlaybackRequiresUserGesture(true);
        // Lets the web app know it is inside the Android app (see IN_APK in js/config.js).
        s.setUserAgentString(s.getUserAgentString() + " HintCoachApp/" + versionName());

        web.addJavascriptInterface(new Bridge(), "HintCoachApp");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return serve(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                // Never leave the app's own address.
                return !HOST.equals(request.getUrl().getHost());
            }
        });

        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            web.loadUrl(START);
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    protected void onDestroy() {
        if (web != null) {
            web.removeJavascriptInterface("HintCoachApp");
            web.destroy();
        }
        super.onDestroy();
    }

    private String versionName() {
        try {
            return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
        } catch (PackageManager.NameNotFoundException e) {
            return "0";
        }
    }

    // ---- serve the app files from assets ----
    private WebResourceResponse serve(Uri uri) {
        if (!HOST.equals(uri.getHost())) return reply(404, "text/plain", new byte[0]);
        String path = uri.getPath();
        if (path == null || !path.startsWith(PREFIX) || path.contains("..")) return reply(404, "text/plain", new byte[0]);
        String asset = path.substring(PREFIX.length());
        if (asset.endsWith("/")) asset += "index.html";
        try {
            InputStream in = getAssets().open(asset);
            String ext = asset.substring(asset.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT);
            String type = MIME.containsKey(ext) ? MIME.get(ext) : "application/octet-stream";
            boolean text = type.startsWith("text/") || type.endsWith("json") || type.endsWith("svg+xml");
            WebResourceResponse r = new WebResourceResponse(type, text ? "utf-8" : null, in);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            r.setResponseHeaders(h);
            return r;
        } catch (IOException e) {
            return reply(404, "text/plain", new byte[0]);
        }
    }

    private static WebResourceResponse reply(int code, String type, byte[] body) {
        return new WebResourceResponse(type, "utf-8", code, code == 404 ? "Not Found" : "OK", new HashMap<String, String>(), new ByteArrayInputStream(body));
    }

    // ---- export session notes (CSV) ----
    private class Bridge {
        @JavascriptInterface
        public void shareCsv(String name, String csv) {
            if (name == null || csv == null || csv.length() > 2_000_000) return;
            String safe = name.replaceAll("[^A-Za-z0-9._-]", "_");
            final String file = safe.endsWith(".csv") ? safe : safe + ".csv";
            runOnUiThread(() -> saveAndShare(file, csv));
        }
    }

    private void saveAndShare(String name, String csv) {
        try {
            File dir = new File(getCacheDir(), "exports");
            //noinspection ResultOfMethodCallIgnored
            dir.mkdirs();
            File f = new File(dir, name);
            try (OutputStream o = new FileOutputStream(f)) {
                o.write(csv.getBytes(StandardCharsets.UTF_8));
            }
            if (Build.VERSION.SDK_INT >= 29) saveToDownloads(name, csv);
            Uri uri = FileProvider.getUriForFile(this, getPackageName() + ".files", f);
            Intent send = new Intent(Intent.ACTION_SEND);
            send.setType("text/csv");
            send.putExtra(Intent.EXTRA_STREAM, uri);
            send.setClipData(ClipData.newRawUri("", uri));
            send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            startActivity(Intent.createChooser(send, "Send or save the session notes"));
        } catch (Exception e) {
            Toast.makeText(this, "Could not export the notes.", Toast.LENGTH_LONG).show();
        }
    }

    @RequiresApi(29)
    private void saveToDownloads(String name, String csv) {
        try {
            ContentValues v = new ContentValues();
            v.put(MediaStore.Downloads.DISPLAY_NAME, name);
            v.put(MediaStore.Downloads.MIME_TYPE, "text/csv");
            v.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
            if (u == null) return;
            try (OutputStream o = getContentResolver().openOutputStream(u)) {
                if (o != null) o.write(csv.getBytes(StandardCharsets.UTF_8));
            }
            Toast.makeText(this, "Saved to Downloads: " + name, Toast.LENGTH_LONG).show();
        } catch (Exception ignored) {
            // The share sheet still opens, so the notes are not lost.
        }
    }

    // Exported notes hold learner codes. Remove old copies each time the app starts.
    private void clearOldExports() {
        File dir = new File(getCacheDir(), "exports");
        File[] old = dir.listFiles();
        if (old != null) for (File f : old) //noinspection ResultOfMethodCallIgnored
            f.delete();
    }
}
