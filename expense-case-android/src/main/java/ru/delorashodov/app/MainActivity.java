package ru.delorashodov.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Locale;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String START = "https://" + HOST + "/index.html";
    private static final int IMPORT_REQUEST = 100;
    private static final int EXPORT_REQUEST = 101;

    private WebView web;
    private ValueCallback<Uri[]> picker;
    private final AndroidFiles files = new AndroidFiles();

    @Override public void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setJavaScriptCanOpenWindowsAutomatically(false);
        web.getSettings().setSupportMultipleWindows(false);
        web.addJavascriptInterface(files, "NativeFiles");
        web.addJavascriptInterface(new Reminders.Bridge(this), "NativeReminders");
        Reminders.schedule(this);

        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !trusted(request.getUrl());
            }

            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                String path = uri.getPath();
                if (!trusted(uri) || !"GET".equals(request.getMethod()) || path == null
                        || !path.matches("/(?:[A-Za-z0-9._-]+/)*[A-Za-z0-9._-]*")
                        || path.contains("..")) {
                    return notFound();
                }
                if (path.equals("/")) path = "/index.html";
                String mime = mimeType(path);
                try {
                    String encoding = mime.startsWith("text/") || mime.equals("application/javascript") ? "UTF-8" : null;
                    return new WebResourceResponse(mime, encoding, getAssets().open("www" + path));
                } catch (IOException error) {
                    return notFound();
                }
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback,
                    FileChooserParams params) {
                if (picker != null) picker.onReceiveValue(null);
                picker = callback;
                Intent intent = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                intent.addCategory(Intent.CATEGORY_OPENABLE);
                intent.setType("*/*"); // Some providers label JSON as a generic file.
                try {
                    startActivityForResult(intent, IMPORT_REQUEST);
                } catch (ActivityNotFoundException error) {
                    picker = null;
                    callback.onReceiveValue(null);
                }
                return true;
            }
        });

        setContentView(web);
        if (saved == null || web.restoreState(saved) == null) web.loadUrl(START);
    }

    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results){
        super.onRequestPermissionsResult(code,permissions,results);
        if(code==40 && getPreferences(0).getBoolean("testPending",false)){
            getPreferences(0).edit().remove("testPending").apply();
            Reminders.notifyNow(this,3);
        }
    }

    private static boolean trusted(Uri uri) {
        return "https".equals(uri.getScheme()) && HOST.equals(uri.getHost()) && uri.getPort() == -1;
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "UTF-8", 404, "Not Found",
                Collections.emptyMap(),
                new ByteArrayInputStream("Not Found".getBytes(StandardCharsets.UTF_8)));
    }

    private static String mimeType(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".js")) return "application/javascript";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".woff2")) return "font/woff2";
        if (path.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    @Override protected void onSaveInstanceState(Bundle out) {
        web.saveState(out);
        super.onSaveInstanceState(out);
    }

    @Override protected void onActivityResult(int requestCode, int resultCode, Intent result) {
        super.onActivityResult(requestCode, resultCode, result);
        if (requestCode == IMPORT_REQUEST && picker != null) {
            ValueCallback<Uri[]> callback = picker;
            picker = null;
            Uri uri = resultCode == RESULT_OK && result != null ? result.getData() : null;
            callback.onReceiveValue(uri != null ? new Uri[]{uri} : null);
        }
        if (requestCode == EXPORT_REQUEST) {
            Uri uri = resultCode == RESULT_OK && result != null ? result.getData() : null;
            files.writeTo(uri);
        }
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript(
            "(()=>{const dialog=document.querySelector('dialog[open]');"
                + "if(!dialog)return false;dialog.close();return true;})()",
            handled -> {
                if ("true".equals(handled)) return;
                if (web.canGoBack()) web.goBack();
                else super.onBackPressed();
            });
    }

    @Override protected void onDestroy() {
        files.dispose();
        if (picker != null) picker.onReceiveValue(null);
        web.removeJavascriptInterface("NativeFiles");
        web.destroy();
        super.onDestroy();
    }

    public final class AndroidFiles {
        private File pendingFile;
        private FileOutputStream staging;
        private String token;
        private String filename;
        private String mime;

        @JavascriptInterface
        public synchronized boolean start(String requestedToken, String requestedName, String requestedMime) {
            if (pendingFile != null || !requestedToken.matches("[a-zA-Z0-9-]{1,60}")
                    || !requestedName.matches("[a-zA-Z0-9_.-]{1,120}") || requestedName.startsWith(".")) return false;
            switch (requestedMime) {
                case "application/pdf":
                case "application/json":
                case "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet":
                    break;
                default:
                    return false;
            }
            try {
                pendingFile = File.createTempFile("report-", ".tmp", getCacheDir());
                staging = new FileOutputStream(pendingFile);
                token = requestedToken;
                filename = requestedName.toLowerCase(Locale.ROOT);
                mime = requestedMime;
                return true;
            } catch (IOException error) {
                dispose();
                return false;
            }
        }

        @JavascriptInterface
        public synchronized boolean append(String requestedToken, String chunk) {
            if (!requestedToken.equals(token) || staging == null || chunk.length() > 200000) return false;
            try {
                staging.write(Base64.decode(chunk, Base64.NO_WRAP));
                return true;
            } catch (IOException | IllegalArgumentException error) {
                dispose();
                return false;
            }
        }

        @JavascriptInterface
        public synchronized boolean finish(String requestedToken) {
            if (!requestedToken.equals(token) || staging == null) return false;
            try {
                staging.close();
                staging = null;
            } catch (IOException error) {
                dispose();
                return false;
            }
            Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            intent.addCategory(Intent.CATEGORY_OPENABLE);
            intent.setType(mime);
            intent.putExtra(Intent.EXTRA_TITLE, filename);
            runOnUiThread(() -> {
                try {
                    startActivityForResult(intent, EXPORT_REQUEST);
                } catch (ActivityNotFoundException error) {
                    respond("error");
                }
            });
            return true;
        }

        @JavascriptInterface
        public synchronized void cancel(String requestedToken) {
            if (requestedToken.equals(token)) dispose();
        }

        void writeTo(Uri uri) {
            if (uri == null) {
                respond("cancelled");
                return;
            }
            File source;
            synchronized (this) { source = pendingFile; }
            if (source == null) return;
            new Thread(() -> {
                try (FileInputStream input = new FileInputStream(source);
                     OutputStream output = getContentResolver().openOutputStream(uri, "wt")) {
                    if (output == null) throw new IOException("Unable to open destination");
                    byte[] buffer = new byte[32 * 1024];
                    int size;
                    while ((size = input.read(buffer)) != -1) output.write(buffer, 0, size);
                    output.flush();
                } catch (IOException | SecurityException error) {
                    respond("error");
                    return;
                }
                respond("saved");
            }, "file-export").start();
        }

        private synchronized void respond(String status) {
            if (token == null) return;
            String response = "window.onNativeExportResult?.(" + JSONObject.quote(token) + ","
                    + JSONObject.quote(status) + ")";
            dispose();
            runOnUiThread(() -> {
                if (!isDestroyed()) web.evaluateJavascript(response, null);
            });
        }

        synchronized void dispose() {
            if (staging != null) {
                try { staging.close(); } catch (IOException ignored) { }
                staging = null;
            }
            if (pendingFile != null) {
                pendingFile.delete();
                pendingFile = null;
            }
            token = null;
        }
    }
}
