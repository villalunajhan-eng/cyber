package com.cyberwise.app;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.text.InputType;
import android.util.Log;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.os.Handler;
import android.os.Looper;
import android.webkit.JsResult;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.AdapterView;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.EditText;
import android.widget.FrameLayout;
import android.widget.ImageView;
import android.widget.LinearLayout;
import android.widget.MediaController;
import android.widget.RadioButton;
import android.widget.RadioGroup;
import android.widget.ScrollView;
import android.widget.Spinner;
import android.widget.TextView;
import android.widget.Toast;
import android.widget.VideoView;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.GeneralSecurityException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String PREFERENCES = "cyberwise_session";
    private static final String TOKEN_KEY = "api_token";
    private static final String WEB_API_TOKEN_KEY = "web_api_token";
    private static final String WEB_API_USER_KEY = "web_api_user";
    private static final String LANGUAGE_KEY = "app_language";
    private static final String APP_ASSET_HOST = "appassets.androidplatform.net";
    private static final String ONLINE_WEBSITE_HOST = Uri.parse(ApiClient.BASE_URL).getHost();
    private static final String NEWS_CACHE = "news_catalog";
    private static final int INK = Color.rgb(20, 32, 54);
    private static final int MUTED = Color.rgb(93, 106, 125);
    private static final int BACKGROUND = Color.rgb(244, 247, 242);
    private static final int TEAL = Color.rgb(0, 143, 126);
    private static final int BORDER = Color.rgb(222, 230, 222);
    private static final int TAB_CHALLENGE = 0;
    private static final int TAB_NEWS = 1;
    private static final int TAB_HOME = 2;
    private static final int TAB_PROGRESS = 3;
    private static final int TAB_PROFILE = 4;
    private static final ExecutorService IMAGE_EXECUTOR = Executors.newSingleThreadExecutor();
    private static final ExecutorService SYNC_EXECUTOR = Executors.newSingleThreadExecutor();

    private SharedPreferences preferences;
    private WebView website;
    private TextToSpeech deviceSpeech;
    private volatile boolean deviceSpeechReady;
    private View fullScreenView;
    private FrameLayout fullScreenContainer;
    private WebChromeClient.CustomViewCallback fullScreenCallback;
    private int quizPreviousOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
    private int quizPreviousSystemUiVisibility = View.SYSTEM_UI_FLAG_VISIBLE;
    private boolean quizOrientationActive;
    private int onlinePvpPreviousOrientation = ActivityInfo.SCREEN_ORIENTATION_UNSPECIFIED;
    private int onlinePvpPreviousSystemUiVisibility = View.SYSTEM_UI_FLAG_VISIBLE;
    private boolean onlinePvpOrientationActive;
    private boolean onlineWebsiteEntryPending;
    private volatile boolean onlineLogoutPending;
    private OfflineStore offlineStore;
    private final Object syncLock = new Object();
    private boolean syncInProgress;
    private String token;
    private String currentLanguage = "en";
    private JSONObject currentUser;
    private LinearLayout root;
    private LinearLayout content;
    private int currentTab = -1;
    private JSONObject newsCatalog;
    private String newsTopic = "";
    private boolean newsOffline;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(INK);
        getWindow().setNavigationBarColor(INK);
        preferences = getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        currentLanguage = preferences.getString(LANGUAGE_KEY, "en");
        offlineStore = new OfflineStore(getApplicationContext());
        website = new WebView(this);
        initializeDeviceSpeech();
        WebSettings settings = website.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(true);
        settings.setSupportZoom(false);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        attachAppBridges();
        website.setWebChromeClient(new CyberWiseWebChromeClient());
        website.setWebViewClient(new WebViewClient() {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                Uri uri = Uri.parse(url);
                String path = uri.getPath();
                setOnlinePvpOrientation(isOnlineWebsite(uri)
                        && path != null && path.matches("^/pvp/match/\\d+$"));
            }

            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view,
                                                              WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (APP_ASSET_HOST.equalsIgnoreCase(uri.getHost())) {
                    return interceptBundledAsset(uri);
                }
                if (isOnlineWebsite(uri)) {
                    if (request.isForMainFrame()
                            && "POST".equalsIgnoreCase(request.getMethod())
                            && "/logout".equals(uri.getPath())) {
                        onlineLogoutPending = true;
                    }
                    return null;
                }
                if (!request.isForMainFrame()
                        && "https".equalsIgnoreCase(uri.getScheme())
                        && uri.getHost() != null
                        && uri.getUserInfo() == null) {
                    return null;
                }
                return new WebResourceResponse("text/plain", "UTF-8",
                        new java.io.ByteArrayInputStream(new byte[0]));
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if (APP_ASSET_HOST.equalsIgnoreCase(uri.getHost())) {
                    return false;
                }
                if (isOnlineWebsite(uri)) {
                    return false;
                }
                if (!request.isForMainFrame()
                        && "https".equalsIgnoreCase(uri.getScheme())
                        && uri.getHost() != null
                        && uri.getUserInfo() == null) {
                    return false;
                }
                if ("https".equalsIgnoreCase(uri.getScheme()) && uri.getHost() != null
                        && uri.getUserInfo() == null) {
                    try {
                        startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    } catch (android.content.ActivityNotFoundException exception) {
                        Log.w("CyberWise", "No browser can open the external link.", exception);
                    }
                }
                return true;
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                Uri uri = Uri.parse(url);
                if (!isOnlineWebsite(uri)) return;
                boolean expiredSessionLogin = "/login".equals(uri.getPath())
                        && "expired".equals(uri.getQueryParameter("app-auth"));
                boolean loggedOut = "/login".equals(uri.getPath())
                        && (!onlineWebsiteEntryPending || onlineLogoutPending);
                if (expiredSessionLogin || loggedOut) {
                    finishOnlineWebsiteSession();
                    return;
                }
                if (onlineWebsiteEntryPending) {
                    onlineWebsiteEntryPending = false;
                    website.clearHistory();
                }
            }

            @Override
            public void onReceivedError(WebView view, WebResourceRequest request,
                                        WebResourceError error) {
                if (request.isForMainFrame()) {
                    Log.w("CyberWise", "Bundled app content failed to load: " + error.getDescription());
                    Toast.makeText(MainActivity.this,
                            "CyberWise app content could not be loaded.",
                            Toast.LENGTH_LONG).show();
                }
            }
        });
        setContentView(website);
        loadBundledApp();
    }

    private void attachAppBridges() {
        if (website == null) return;
        website.addJavascriptInterface(new WebAppBridge(), "CyberWiseApi");
        website.addJavascriptInterface(new OfflineBridge(), "CyberWiseNative");
    }

    private boolean isOnlineWebsite(Uri uri) {
        return uri != null
                && "https".equalsIgnoreCase(uri.getScheme())
                && ONLINE_WEBSITE_HOST.equalsIgnoreCase(uri.getHost())
                && uri.getPort() == -1;
    }

    private void loadBundledApp() {
        if (website == null) return;
        try {
            website.loadDataWithBaseURL("https://" + APP_ASSET_HOST + "/",
                    readAsset("app.html"), "text/html", "UTF-8", null);
        } catch (IOException exception) {
            Log.e("CyberWise", "Could not read the bundled app interface.", exception);
            Toast.makeText(this, "CyberWise app content could not be loaded.",
                    Toast.LENGTH_LONG).show();
        }
    }

    private void openOnlineWebsite(String apiToken) {
        openOnlineWebsite(apiToken, "/dashboard");
    }

    private void openOnlineWebsite(String apiToken, String returnTo) {
        if (apiToken == null || !apiToken.matches("[A-Za-z0-9_-]{43}")) {
            Log.w("CyberWise", "Refused an invalid online website session token.");
            return;
        }
        String destination = "/pvp".equals(returnTo) ? "/pvp" : "/dashboard";
        runOnUiThread(() -> {
            if (website == null) return;
            website.removeJavascriptInterface("CyberWiseApi");
            website.removeJavascriptInterface("CyberWiseNative");
            onlineLogoutPending = false;
            onlineWebsiteEntryPending = true;
            Map<String, String> headers = new HashMap<>();
            headers.put("Authorization", "Bearer " + apiToken);
            website.loadUrl(ApiClient.BASE_URL + "/api/v1/auth/web-session?return_to="
                    + Uri.encode(destination), headers);
        });
    }

    private void finishOnlineWebsiteSession() {
        onlineLogoutPending = false;
        onlineWebsiteEntryPending = false;
        preferences.edit()
                .remove(WEB_API_TOKEN_KEY)
                .remove(WEB_API_USER_KEY)
                .remove(TOKEN_KEY)
                .apply();
        token = null;
        currentUser = null;
        website.clearHistory();
        attachAppBridges();
        loadBundledApp();
    }

    @Override
    public void onBackPressed() {
        if (fullScreenView != null) {
            hideCustomView();
            return;
        }
        if (website == null) {
            super.onBackPressed();
            return;
        }
        if (website.canGoBack()) {
            website.goBack();
        } else {
            finish();
        }
    }

    @Override
    protected void onDestroy() {
        hideCustomView();
        if (deviceSpeech != null) {
            deviceSpeech.stop();
            deviceSpeech.shutdown();
            deviceSpeech = null;
            deviceSpeechReady = false;
        }
        if (website != null) {
            website.stopLoading();
            website.removeJavascriptInterface("CyberWiseNative");
            website.removeJavascriptInterface("CyberWiseApi");
            website.setWebChromeClient(null);
            website.setWebViewClient(null);
            website.destroy();
            website = null;
        }
        super.onDestroy();
    }

    private final class CyberWiseWebChromeClient extends WebChromeClient {
        @Override
        public boolean onJsConfirm(WebView view, String url, String message, JsResult result) {
            new AlertDialog.Builder(MainActivity.this)
                    .setMessage(message)
                    .setPositiveButton("Exit quiz", (dialog, which) -> result.confirm())
                    .setNegativeButton("Stay", (dialog, which) -> result.cancel())
                    .setOnCancelListener(dialog -> result.cancel())
                    .show();
            return true;
        }

        @Override
        public void onShowCustomView(View view, CustomViewCallback callback) {
            if (fullScreenView != null) {
                callback.onCustomViewHidden();
                return;
            }
            fullScreenView = view;
            fullScreenCallback = callback;
            fullScreenContainer = new FrameLayout(MainActivity.this);
            fullScreenContainer.addView(view, new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
            View decor = getWindow().getDecorView();
            if (decor instanceof ViewGroup) {
                ((ViewGroup) decor).addView(fullScreenContainer,
                        new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT,
                                ViewGroup.LayoutParams.MATCH_PARENT));
            }
            decor.setSystemUiVisibility(immersiveQuizUiFlags());
            setRequestedOrientation(ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
        }

        @Override
        public void onHideCustomView() {
            hideCustomView();
        }
    }

    private void hideCustomView() {
        if (fullScreenView == null) {
            return;
        }
        View decor = getWindow().getDecorView();
        if (fullScreenContainer != null && decor instanceof ViewGroup) {
            ((ViewGroup) decor).removeView(fullScreenContainer);
        }
        decor.setSystemUiVisibility(quizOrientationActive
                ? immersiveQuizUiFlags() : quizPreviousSystemUiVisibility);
        fullScreenView = null;
        fullScreenContainer = null;
        WebChromeClient.CustomViewCallback callback = fullScreenCallback;
        fullScreenCallback = null;
        setRequestedOrientation(quizOrientationActive
                ? ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE : quizPreviousOrientation);
        if (callback != null) {
            callback.onCustomViewHidden();
        }
    }

    private void setQuizOrientation(boolean active) {
        runOnUiThread(() -> {
            if (active && !quizOrientationActive) {
                quizPreviousOrientation = getRequestedOrientation();
                quizPreviousSystemUiVisibility = getWindow().getDecorView().getSystemUiVisibility();
            }
            quizOrientationActive = active;
            setRequestedOrientation(active ? ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE
                    : quizPreviousOrientation);
            getWindow().getDecorView().setSystemUiVisibility(active
                    ? immersiveQuizUiFlags() : quizPreviousSystemUiVisibility);
        });
    }

    private void setOnlinePvpOrientation(boolean active) {
        runOnUiThread(() -> {
            if (active && !onlinePvpOrientationActive) {
                onlinePvpPreviousOrientation = getRequestedOrientation();
                onlinePvpPreviousSystemUiVisibility =
                        getWindow().getDecorView().getSystemUiVisibility();
            }
            if (!active && !onlinePvpOrientationActive) return;
            onlinePvpOrientationActive = active;
            setRequestedOrientation(active ? ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
                    : onlinePvpPreviousOrientation);
            getWindow().getDecorView().setSystemUiVisibility(active
                    ? immersiveQuizUiFlags() : onlinePvpPreviousSystemUiVisibility);
        });
    }

    private void initializeDeviceSpeech() {
        deviceSpeech = new TextToSpeech(getApplicationContext(), status -> {
            if (status != TextToSpeech.SUCCESS || deviceSpeech == null) {
                Log.w("CyberWise", "Device speech is unavailable.");
                return;
            }
            int languageStatus = deviceSpeech.setLanguage(speechLocale());
            if (languageStatus == TextToSpeech.LANG_MISSING_DATA
                    || languageStatus == TextToSpeech.LANG_NOT_SUPPORTED) {
                Log.w("CyberWise", "Device speech does not support English.");
                return;
            }
            deviceSpeech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                @Override
                public void onStart(String utteranceId) {
                    reportDeviceSpeechEvent(utteranceId, "start", 0);
                }

                @Override
                public void onDone(String utteranceId) {
                    reportDeviceSpeechEvent(utteranceId, "done", 0);
                }

                @Override
                public void onError(String utteranceId) {
                    reportDeviceSpeechEvent(utteranceId, "error", 0);
                }

                @Override
                public void onRangeStart(String utteranceId, int start, int end, int frame) {
                    reportDeviceSpeechEvent(utteranceId, "range", start);
                }
            });
            deviceSpeechReady = true;
        });
    }

    private void reportDeviceSpeechEvent(String utteranceId, String event, int start) {
        WebView view = website;
        if (view == null || utteranceId == null) return;
        String script = "window.__cyberwiseNativeSpeech&&window.__cyberwiseNativeSpeech("
                + JSONObject.quote(utteranceId) + "," + JSONObject.quote(event) + "," + start + ")";
        view.post(() -> {
            if (website != null) website.evaluateJavascript(script, null);
        });
    }

    private Locale speechLocale() {
        return "tl".equals(currentLanguage) ? new Locale("fil", "PH") : Locale.US;
    }

    private int immersiveQuizUiFlags() {
        return View.SYSTEM_UI_FLAG_FULLSCREEN
                | View.SYSTEM_UI_FLAG_LAYOUT_STABLE
                | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY;
    }

    private String readAsset(String name) throws IOException {
        try (InputStream input = getAssets().open(name);
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
            }
            return output.toString(StandardCharsets.UTF_8.name());
        }
    }

    private WebResourceResponse interceptBundledAsset(Uri uri) {
        String path = uri.getPath();
        if (path == null) {
            return null;
        }
        while (path.startsWith("/")) {
            path = path.substring(1);
        }
        if (path.startsWith("assets/")) {
            path = path.substring("assets/".length());
        }
        if (path.isEmpty() || path.contains("..")) {
            return new WebResourceResponse("text/plain", "UTF-8",
                    new java.io.ByteArrayInputStream(new byte[0]));
        }
        String mimeType;
        if (path.endsWith(".css")) {
            mimeType = "text/css";
        } else if (path.endsWith(".js")) {
            mimeType = "application/javascript";
        } else if (path.endsWith(".svg")) {
            mimeType = "image/svg+xml";
        } else if (path.endsWith(".png")) {
            mimeType = "image/png";
        } else if (path.endsWith(".webp")) {
            mimeType = "image/webp";
        } else if (path.endsWith(".jpeg") || path.endsWith(".jpg")) {
            mimeType = "image/jpeg";
        } else if (path.endsWith(".mp3")) {
            mimeType = "audio/mpeg";
        } else if (path.endsWith(".wasm")) {
            mimeType = "application/wasm";
        } else if (path.endsWith(".riv")) {
            mimeType = "application/octet-stream";
        } else {
            mimeType = "text/plain";
        }
        try {
            String encoding = mimeType.startsWith("text/") || mimeType.contains("javascript")
                    || mimeType.contains("svg") ? "UTF-8" : null;
            return new WebResourceResponse(mimeType, encoding, getAssets().open(path));
        } catch (IOException exception) {
            Log.w("CyberWise", "Bundled website asset is missing: " + path, exception);
            return new WebResourceResponse("text/plain", "UTF-8",
                    new java.io.ByteArrayInputStream(new byte[0]));
        }
    }

    private final class WebAppBridge {
        @JavascriptInterface
        public String getSession() {
            JSONObject result = new JSONObject();
            try {
                String encryptedToken = preferences.getString(WEB_API_TOKEN_KEY, "");
                String token = encryptedToken.isEmpty() ? ""
                        : OfflineStore.decryptSecret(encryptedToken);
                String userJson = preferences.getString(WEB_API_USER_KEY, "");
                result.put("token", token);
                result.put("user", userJson.isEmpty() ? JSONObject.NULL : new JSONObject(userJson));
            } catch (GeneralSecurityException | JSONException exception) {
                Log.e("CyberWise", "Could not read the saved website session.", exception);
                try {
                    result.put("error", "Saved sign-in could not be read.");
                } catch (JSONException jsonException) {
                    Log.e("CyberWise", "Could not report the saved session error.", jsonException);
                }
            }
            return result.toString();
        }

        @JavascriptInterface
        public boolean saveSession(String token, String userJson) {
            if (token == null || token.isEmpty() || userJson == null) {
                Log.w("CyberWise", "Refused to save an incomplete website session.");
                return false;
            }
            try {
                new JSONObject(userJson);
                preferences.edit()
                        .putString(WEB_API_TOKEN_KEY, OfflineStore.encryptSecret(token))
                        .putString(WEB_API_USER_KEY, userJson)
                        .apply();
                return true;
            } catch (GeneralSecurityException | JSONException exception) {
                Log.e("CyberWise", "Could not securely save the website session.", exception);
                return false;
            }
        }

        @JavascriptInterface
        public void clearSession() {
            preferences.edit().remove(WEB_API_TOKEN_KEY).remove(WEB_API_USER_KEY).apply();
        }

        @JavascriptInterface
        public void openOnlineWebsite(String apiToken) {
            MainActivity.this.openOnlineWebsite(apiToken);
        }

        @JavascriptInterface
        public void request(String requestId, String method, String path, String payload) {
            if (requestId == null || !requestId.matches("[0-9]{1,9}")) {
                Log.w("CyberWise", "Rejected an API request with an invalid request ID.");
                return;
            }
            if (path == null || !path.startsWith("/api/v1/") || path.contains("..")
                    || method == null || !("GET".equals(method) || "POST".equals(method)
                    || "PATCH".equals(method))) {
                Log.w("CyberWise", "Rejected an invalid bundled UI API request.");
                deliverApiResponse(requestId, 0, new JSONObject(),
                        "The app sent an invalid API request.");
                return;
            }
            JSONObject body = null;
            try {
                if (payload != null && !payload.isEmpty()) {
                    body = new JSONObject(payload);
                }
            } catch (JSONException exception) {
                deliverApiResponse(requestId, 0, new JSONObject(),
                        "The app sent an invalid request.");
                return;
            }
            String encryptedToken = preferences.getString(WEB_API_TOKEN_KEY, "");
            String token;
            try {
                token = encryptedToken.isEmpty() ? "" : OfflineStore.decryptSecret(encryptedToken);
            } catch (GeneralSecurityException exception) {
                Log.e("CyberWise", "Could not access the saved API session.", exception);
                deliverApiResponse(requestId, 0, new JSONObject(),
                        "Saved sign-in could not be read.");
                return;
            }
            ApiClient.request(method, path, body, token, (status, response, networkError) ->
                    deliverApiResponse(requestId, status, response, networkError));
        }
    }

    private void deliverApiResponse(String requestId, int status, JSONObject response,
                                    String networkError) {
        if (website == null) {
            return;
        }
        String body = JSONObject.quote(response.toString());
        String error = JSONObject.quote(networkError == null ? "" : networkError);
        website.post(() -> {
            if (website != null) {
                website.evaluateJavascript("window.__apiResponse(" + requestId + "," + status
                        + "," + body + "," + error + ")", null);
            }
        });
    }

    private String tokenPreferenceKey(String localId) {
        return TOKEN_KEY + "_" + localId;
    }

    private String readStoredToken(String localId) throws GeneralSecurityException {
        if (localId == null) {
            return "";
        }
        String encrypted = preferences.getString(tokenPreferenceKey(localId), "");
        return encrypted.isEmpty() ? "" : OfflineStore.decryptSecret(encrypted);
    }

    private void saveStoredToken(String localId, String value) throws GeneralSecurityException {
        if (localId == null) {
            throw new IllegalStateException("No active learner account is available.");
        }
        preferences.edit().putString(tokenPreferenceKey(localId),
                OfflineStore.encryptSecret(value)).apply();
    }

    private void publishSyncResult(String localId, String message, String error) {
        synchronized (syncLock) {
            syncInProgress = false;
        }
        JSONObject result = new JSONObject();
        try {
            result.put("pending", offlineStore == null ? 0 : offlineStore.pendingCount());
            result.put("rejected", offlineStore == null ? 0 : offlineStore.rejectedCount());
            result.put("message", message == null ? "" : message);
            if (error != null && !error.isEmpty()) {
                result.put("error", error);
            }
        } catch (JSONException exception) {
            Log.e("CyberWise", "Could not prepare offline sync status.", exception);
            return;
        }
        String argument = JSONObject.quote(result.toString());
        new Handler(Looper.getMainLooper()).post(() -> {
            if (website != null) {
                website.evaluateJavascript(
                        "window.CyberWiseApp&&window.CyberWiseApp.onSyncResult(" + argument + ")", null);
            }
        });
    }

    private void synchronizeOfflineAccount() {
        if (offlineStore == null) {
            return;
        }
        String localId = offlineStore.activeLocalId();
        JSONObject user;
        String password;
        try {
            user = offlineStore.activeUser();
            password = offlineStore.activePassword();
        } catch (JSONException | GeneralSecurityException exception) {
            Log.e("CyberWise", "Could not read the active offline account.", exception);
            publishSyncResult(localId, "", "The saved account could not be read. Your quiz answers remain on this device.");
            return;
        }
        if (localId == null || user == null || password == null || password.isEmpty()) {
            publishSyncResult(localId, "", "Sign in to the saved account before syncing its answers.");
            return;
        }
        boolean linkedAccount = !localId.equals(user.optString("id"));
        try {
            String savedToken = readStoredToken(localId);
            if (!savedToken.isEmpty()) {
                syncAttempts(localId, savedToken, true);
                return;
            }
        } catch (GeneralSecurityException exception) {
            Log.e("CyberWise", "Could not decrypt the saved service token.", exception);
        }
        authenticateOfflineAccount(localId, user, password, null, false, linkedAccount);
    }

    private void authenticateOfflineAccount(String localId, JSONObject user, String password,
                                            String identity, boolean loginAttempt, boolean linkedAccount) {
        JSONObject payload = new JSONObject();
        String path;
        try {
            if (loginAttempt) {
                path = "/api/v1/auth/login";
                payload.put("identity", identity);
                payload.put("password", password);
            } else if (linkedAccount) {
                path = "/api/v1/auth/login";
                payload.put("identity", user.optString("email"));
                payload.put("password", password);
                loginAttempt = true;
            } else {
                path = "/api/v1/auth/register";
                payload.put("full_name", user.optString("full_name"));
                payload.put("email", user.optString("email"));
                payload.put("username", user.optString("username"));
                payload.put("password", password);
                payload.put("confirm", password);
            }
        } catch (JSONException exception) {
            Log.e("CyberWise", "Could not prepare offline account sync.", exception);
            publishSyncResult(localId, "", "The saved account could not be prepared for sync.");
            return;
        }
        boolean usedLogin = loginAttempt;
        String usedIdentity = identity;
        ApiClient.request("POST", path, payload, null, (status, response, networkError) -> {
            if (networkError != null) {
                Log.w("CyberWise", "Offline account sync is waiting for a connection: " + networkError);
                publishSyncResult(localId, "",
                        "Could not connect. Your answers remain saved on this device.");
                return;
            }
            if (status == 409 && !usedLogin) {
                authenticateOfflineAccount(localId, user, password, user.optString("email"), true, false);
                return;
            }
            if (status == 401 && usedLogin && user.optString("username").length() > 0
                    && !user.optString("username").equalsIgnoreCase(usedIdentity)) {
                authenticateOfflineAccount(localId, user, password, user.optString("username"), true,
                        linkedAccount);
                return;
            }
            if (status < 200 || status >= 300) {
                String message = response.optString("error",
                        "Could not link this offline account. Sign in with the matching online account to sync.");
                publishSyncResult(localId, "", message);
                return;
            }
            JSONObject remoteUser = response.optJSONObject("user");
            String remoteToken = response.optString("token", "");
            if (remoteUser == null || remoteToken.isEmpty()) {
                publishSyncResult(localId, "", "The service returned an invalid account response.");
                return;
            }
            try {
                offlineStore.saveRemoteAccount(remoteUser, password);
                String linkedLocalId = offlineStore.activeLocalId();
                saveStoredToken(linkedLocalId, remoteToken);
                preferences.edit()
                        .putString(WEB_API_TOKEN_KEY, OfflineStore.encryptSecret(remoteToken))
                        .putString(WEB_API_USER_KEY, remoteUser.toString())
                        .apply();
                syncAttempts(linkedLocalId, remoteToken, false);
            } catch (GeneralSecurityException | JSONException | IllegalStateException exception) {
                Log.e("CyberWise", "Could not save the linked online account.", exception);
                publishSyncResult(localId, "", "The online account connected, but local account data could not be updated.");
            }
        });
    }

    private void syncAttempts(String localId, String accessToken, boolean retryAuthentication) {
        JSONArray pending;
        try {
            pending = offlineStore.pendingAttempts();
        } catch (JSONException exception) {
            Log.e("CyberWise", "Could not read saved quiz attempts.", exception);
            publishSyncResult(localId, "", "Saved quiz attempts could not be read.");
            return;
        }
        JSONObject payload = new JSONObject();
        try {
            payload.put("attempts", pending);
        } catch (JSONException exception) {
            Log.e("CyberWise", "Could not prepare saved quiz attempts.", exception);
            publishSyncResult(localId, "", "Saved quiz attempts could not be prepared.");
            return;
        }
        ApiClient.request("POST", "/api/v1/sync/attempts", payload, accessToken,
                (status, response, networkError) -> {
                    if (networkError != null) {
                        Log.w("CyberWise", "Quiz sync is waiting for a connection: " + networkError);
                        publishSyncResult(localId, "",
                                "Could not sync yet. Your answers remain saved on this device.");
                        return;
                    }
                    if (status == 401 && retryAuthentication) {
                        try {
                            JSONObject user = offlineStore.activeUser();
                            String password = offlineStore.activePassword();
                            if (user == null || password == null) {
                                publishSyncResult(localId, "", "Sign in again before syncing saved answers.");
                            } else {
                                authenticateOfflineAccount(localId, user, password, null, false,
                                        !localId.equals(user.optString("id")));
                            }
                        } catch (JSONException | GeneralSecurityException exception) {
                            Log.e("CyberWise", "Could not re-authenticate for quiz sync.", exception);
                            publishSyncResult(localId, "", "Sign in again before syncing saved answers.");
                        }
                        return;
                    }
                    if (status < 200 || status >= 300) {
                        publishSyncResult(localId, "",
                                response.optString("error", "The server could not accept saved quiz attempts."));
                        return;
                    }
                    JSONArray outcomes = response.optJSONArray("attempts");
                    if (outcomes == null) {
                        publishSyncResult(localId, "", "The service returned an invalid quiz sync response.");
                        return;
                    }
                    for (int index = 0; index < outcomes.length(); index++) {
                        JSONObject outcome = outcomes.optJSONObject(index);
                        if (outcome == null) {
                            continue;
                        }
                        String attemptId = outcome.optString("client_attempt_id", "");
                        String resultStatus = outcome.optString("status", "");
                        if (!attemptId.isEmpty()
                                && ("synced".equals(resultStatus) || "rejected".equals(resultStatus))) {
                            offlineStore.updateAttempt(attemptId, resultStatus,
                                    outcome.optString("message", ""));
                        }
                    }
                    publishSyncResult(localId, "Sync complete. Scores are verified by CyberWise.",
                            null);
                });
    }

    private String bridgeError(String message, Exception exception) {
        if (exception != null) {
            Log.e("CyberWise", message, exception);
        }
        JSONObject result = new JSONObject();
        try {
            result.put("error", exception == null ? message : message + " " + exception.getMessage());
        } catch (JSONException jsonException) {
            Log.e("CyberWise", "Could not prepare a local storage error.", jsonException);
            return "{\"error\":\"Local storage failed.\"}";
        }
        return result.toString();
    }

    private final class OfflineBridge {
        @JavascriptInterface
        public boolean speakWithDeviceVoice(String utteranceId, String text) {
            TextToSpeech speech = deviceSpeech;
            if (!deviceSpeechReady || speech == null || utteranceId == null || text == null
                    || text.trim().isEmpty() || text.length() > 3000) return false;
            return speech.speak(text, TextToSpeech.QUEUE_FLUSH, new Bundle(), utteranceId)
                    == TextToSpeech.SUCCESS;
        }

        @JavascriptInterface
        public void stopDeviceVoice() {
            TextToSpeech speech = deviceSpeech;
            if (speech != null) speech.stop();
        }

        @JavascriptInterface
        public void setQuizOrientation(boolean active) {
            MainActivity.this.setQuizOrientation(active);
        }

        @JavascriptInterface
        public String getActiveUser() {
            try {
                JSONObject user = offlineStore.activeUser();
                return user == null ? "null" : user.toString();
            } catch (JSONException | IllegalStateException exception) {
                return bridgeError("Could not read the saved account.", exception);
            }
        }

        @JavascriptInterface
        public String registerLocal(String fullName, String email, String username, String password) {
            String name = fullName == null ? "" : fullName.trim();
            String address = email == null ? "" : email.trim();
            String handle = username == null ? "" : username.trim();
            if (name.length() < 2 || name.length() > 80
                    || !address.matches("^\\S+@\\S+\\.\\S+$")
                    || !handle.matches("^[A-Za-z0-9_.-]{3,24}$")
                    || password == null || password.length() < 10) {
                return bridgeError("Enter valid account details and a password of at least 10 characters.", null);
            }
            try {
                return offlineStore.registerLocal(name, address, handle, password).toString();
            } catch (GeneralSecurityException | JSONException | IllegalArgumentException
                     | android.database.sqlite.SQLiteConstraintException | IllegalStateException exception) {
                return bridgeError("Could not save the account on this device.", exception);
            }
        }

        @JavascriptInterface
        public String loginLocal(String identity, String password, boolean allowLinkedAccount) {
            if (identity == null || identity.trim().isEmpty() || password == null) {
                return bridgeError("Enter your email or username and password.", null);
            }
            try {
                JSONObject user = offlineStore.loginLocal(identity, password);
                if (user == null) {
                    return bridgeError("No matching account and password are saved on this device.", null);
                }
                return user.toString();
            } catch (GeneralSecurityException | JSONException | IllegalStateException exception) {
                return bridgeError("Could not sign in to the saved account.", exception);
            }
        }

        @JavascriptInterface
        public String saveRemoteAccount(String userJson, String password) {
            try {
                JSONObject user = new JSONObject(userJson);
                return offlineStore.saveRemoteAccount(user, password).toString();
            } catch (GeneralSecurityException | JSONException
                     | android.database.sqlite.SQLiteConstraintException | IllegalStateException exception) {
                return bridgeError("Could not save the connected account on this device.", exception);
            }
        }

        @JavascriptInterface
        public String getToken() {
            try {
                JSONObject result = new JSONObject();
                result.put("token", readStoredToken(offlineStore.activeLocalId()));
                return result.toString();
            } catch (GeneralSecurityException | JSONException | IllegalStateException exception) {
                return bridgeError("Could not access the saved connection.", exception);
            }
        }

        @JavascriptInterface
        public String setToken(String value) {
            try {
                saveStoredToken(offlineStore.activeLocalId(), value);
                JSONObject result = new JSONObject();
                result.put("saved", true);
                return result.toString();
            } catch (GeneralSecurityException | JSONException | IllegalStateException exception) {
                return bridgeError("Could not securely save the connection.", exception);
            }
        }

        @JavascriptInterface
        public String cache(String path, String body) {
            if (path == null || !(path.equals("/api/v1/news") || path.equals("/api/v1/scams")
                    || path.equals("/api/v1/dashboard") || path.equals("/api/v1/courses")
                    || path.equals("/api/v1/progress") || path.equals("/api/v1/profile")
                    || path.matches("/api/v1/(news|scams)/[0-9]+")
                    || path.matches("/api/v1/quizzes/[0-9]+"))) {
                return bridgeError("This content cannot be cached.", null);
            }
            try {
                JSONObject content = new JSONObject(body);
                offlineStore.cache(path, content);
                JSONObject result = new JSONObject();
                result.put("saved", true);
                return result.toString();
            } catch (JSONException | IllegalStateException exception) {
                return bridgeError("Could not cache this content.", exception);
            }
        }

        @JavascriptInterface
        public String cached(String path) {
            try {
                JSONObject content = offlineStore.cached(path);
                return content == null ? "" : content.toString();
            } catch (JSONException | IllegalStateException exception) {
                return bridgeError("Could not read cached content.", exception);
            }
        }

        @JavascriptInterface
        public String saveAttempt(String attemptJson) {
            try {
                JSONObject attempt = new JSONObject(attemptJson);
                offlineStore.saveAttempt(attempt);
                JSONObject result = new JSONObject();
                result.put("saved", true);
                return result.toString();
            } catch (JSONException | IllegalArgumentException
                     | android.database.sqlite.SQLiteConstraintException | IllegalStateException exception) {
                return bridgeError("Could not save this quiz attempt.", exception);
            }
        }

        @JavascriptInterface
        public String pendingCount() {
            return Integer.toString(offlineStore.pendingCount());
        }

        @JavascriptInterface
        public String rejectedCount() {
            return Integer.toString(offlineStore.rejectedCount());
        }

        @JavascriptInterface
        public String clearActiveAccount() {
            String localId = offlineStore.activeLocalId();
            if (localId != null) {
                preferences.edit().remove(tokenPreferenceKey(localId)).apply();
            }
            offlineStore.clearActiveAccount();
            return "{\"cleared\":true}";
        }

        @JavascriptInterface
        public String updateActivePassword(String password) {
            if (password == null || password.length() < 10) {
                return bridgeError("Password must be at least 10 characters.", null);
            }
            try {
                offlineStore.updateActivePassword(password);
                JSONObject result = new JSONObject();
                result.put("saved", true);
                return result.toString();
            } catch (GeneralSecurityException | JSONException | IllegalStateException exception) {
                return bridgeError("Could not update the saved account password.", exception);
            }
        }

        @JavascriptInterface
        public void syncAccount() {
            synchronized (syncLock) {
                if (syncInProgress) {
                    return;
                }
                syncInProgress = true;
            }
            SYNC_EXECUTOR.execute(MainActivity.this::synchronizeOfflineAccount);
        }

        @JavascriptInterface
        public String openExternal(String address) {
            Uri uri = Uri.parse(address == null ? "" : address);
            if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null
                    || uri.getUserInfo() != null) {
                return bridgeError("Only secure HTTPS links can be opened.", null);
            }
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                } catch (android.content.ActivityNotFoundException exception) {
                    Log.w("CyberWise", "No browser can open the external link.", exception);
                    Toast.makeText(MainActivity.this, "No browser is available for this link.",
                            Toast.LENGTH_LONG).show();
                }
            });
            return "{\"opened\":true}";
        }
    }

    private int dp(float value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }

    private TextView label(String value, float size, int color, boolean bold) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, size);
        view.setTextColor(color);
        if (bold) {
            view.setTypeface(Typeface.DEFAULT, Typeface.BOLD);
        }
        view.setIncludeFontPadding(true);
        return view;
    }

    private LinearLayout column() {
        LinearLayout view = new LinearLayout(this);
        view.setOrientation(LinearLayout.VERTICAL);
        return view;
    }

    private GradientDrawable shape(int color, int radius, int strokeColor) {
        GradientDrawable drawable = new GradientDrawable();
        drawable.setColor(color);
        drawable.setCornerRadius(dp(radius));
        if (strokeColor != Color.TRANSPARENT) {
            drawable.setStroke(dp(1), strokeColor);
        }
        return drawable;
    }

    private LinearLayout startScreen(String title, int tab, boolean showNavigation) {
        currentTab = tab;
        root = column();
        root.setBackgroundColor(BACKGROUND);

        LinearLayout header = new LinearLayout(this);
        header.setGravity(Gravity.CENTER_VERTICAL);
        header.setPadding(dp(20), dp(12), dp(20), dp(12));
        header.setBackgroundColor(INK);
        TextView brand = label("CYBERWISE", 18, Color.WHITE, true);
        brand.setLetterSpacing(0.08f);
        header.addView(brand, new LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1));
        if (token != null && !token.isEmpty()) {
            TextView account = label("ACCOUNT", 11, Color.rgb(140, 230, 215), true);
            account.setGravity(Gravity.CENTER);
            account.setPadding(dp(10), dp(8), dp(10), dp(8));
            account.setOnClickListener(view -> showProfile());
            header.addView(account);
        }
        root.addView(header, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));

        TextView heading = label(title, 23, INK, true);
        heading.setPadding(dp(20), dp(18), dp(20), dp(8));
        root.addView(heading);

        ScrollView scroll = new ScrollView(this);
        scroll.setFillViewport(true);
        content = column();
        content.setPadding(dp(20), dp(6), dp(20), dp(22));
        scroll.addView(content, new ScrollView.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        root.addView(scroll, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, 0, 1));

        if (showNavigation && token != null && !token.isEmpty()) {
            addBottomNavigation();
        }
        setContentView(root);
        root.postDelayed(() -> translateNativeUi(root), 500);
        return content;
    }

    private void translateNativeUi(View view) {
        if (!"tl".equals(currentLanguage) || token == null || token.isEmpty() || view == null) return;
        List<TextView> labels = new ArrayList<>();
        List<String> source = new ArrayList<>();
        collectTranslatableViews(view, labels, source);
        if (source.isEmpty()) return;
        JSONObject payload = new JSONObject();
        JSONArray strings = new JSONArray();
        try {
            for (String value : source) strings.put(value);
            payload.put("texts", strings);
        } catch (JSONException exception) {
            return;
        }
        request("POST", "/api/v1/translations", payload, true, (status, result, error) -> {
            if (error != null) {
                showMessage("Tagalog translation is unavailable. Update the server and try again.");
                return;
            }
            JSONArray translated = result.optJSONArray("translations");
            if (translated == null || translated.length() != labels.size()) return;
            for (int i = 0; i < labels.size(); i++) {
                TextView label = labels.get(i);
                if (label.isAttachedToWindow()) label.setText(translated.optString(i, source.get(i)));
            }
        });
    }

    private void collectTranslatableViews(View view, List<TextView> labels, List<String> source) {
        if (view instanceof EditText) {
            EditText field = (EditText) view;
            if (field.getHint() != null && !field.getHint().toString().trim().isEmpty()) {
                labels.add(field);
                source.add(field.getHint().toString().trim());
            }
            return;
        }
        if (view instanceof TextView) {
            String value = ((TextView) view).getText().toString().trim();
            if (currentUser != null && (value.equals(currentUser.optString("full_name"))
                    || value.equals(currentUser.optString("email"))
                    || value.equals(currentUser.optString("username")))) return;
            if (!value.isEmpty()) {
                labels.add((TextView) view);
                source.add(value);
            }
        }
        if (view instanceof ViewGroup) {
            ViewGroup group = (ViewGroup) view;
            for (int i = 0; i < group.getChildCount(); i++) collectTranslatableViews(group.getChildAt(i), labels, source);
        }
    }

    private void addBottomNavigation() {
        String[] names = {"Challenge", "News", "Home", "Progress", "Profile"};
        int[] icons = {
                R.drawable.menu_icon_challenge, R.drawable.menu_icon_news, R.drawable.menu_icon_home,
                R.drawable.menu_icon_progress, R.drawable.menu_icon_profile
        };
        int[] tabs = {TAB_CHALLENGE, TAB_NEWS, TAB_HOME, TAB_PROGRESS, TAB_PROFILE};
        Runnable[] actions = {
                this::showPvp, this::showNews, this::loadHome,
                this::showProgress, this::showProfile
        };
        LinearLayout navigation = new LinearLayout(this);
        navigation.setGravity(Gravity.CENTER);
        navigation.setBackgroundColor(Color.WHITE);
        navigation.setPadding(dp(2), dp(5), dp(2), dp(5));
        for (int i = 0; i < names.length; i++) {
            final int index = i;
            ImageView item = new ImageView(this);
            item.setImageResource(icons[i]);
            item.setScaleType(ImageView.ScaleType.FIT_CENTER);
            item.setContentDescription(names[i]);
            item.setPadding(dp(5), dp(5), dp(5), dp(5));
            GradientDrawable background = new GradientDrawable();
            background.setShape(GradientDrawable.OVAL);
            background.setColor(currentTab == tabs[i] ? Color.rgb(234, 244, 223) : Color.TRANSPARENT);
            item.setBackground(background);
            item.setClipToOutline(true);
            item.setOnClickListener(view -> actions[index].run());
            navigation.addView(item, new LinearLayout.LayoutParams(0, dp(52), 1));
        }
        root.addView(navigation, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
    }

    private void addText(LinearLayout parent, String value, float size, int color, boolean bold) {
        TextView view = label(value, size, color, bold);
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = dp(8);
        parent.addView(view, params);
    }

    private void addSpace(LinearLayout parent, int height) {
        View space = new View(this);
        parent.addView(space, new LinearLayout.LayoutParams(1, dp(height)));
    }

    private LinearLayout addCard(LinearLayout parent) {
        LinearLayout card = column();
        card.setPadding(dp(16), dp(16), dp(16), dp(16));
        card.setBackground(shape(Color.WHITE, 18, BORDER));
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = dp(12);
        parent.addView(card, params);
        return card;
    }

    private EditText addField(LinearLayout parent, String hint, boolean password) {
        EditText field = new EditText(this);
        field.setSingleLine(true);
        field.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        field.setTextColor(INK);
        field.setHintTextColor(MUTED);
        field.setHint(hint);
        field.setPadding(dp(13), dp(10), dp(13), dp(10));
        field.setBackground(shape(Color.WHITE, 12, BORDER));
        if (password) {
            field.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_PASSWORD);
        } else {
            field.setInputType(InputType.TYPE_CLASS_TEXT);
        }
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = dp(10);
        parent.addView(field, params);
        return field;
    }

    private Button addButton(LinearLayout parent, String title, boolean primary, Runnable action) {
        Button button = new Button(this);
        button.setText(title);
        button.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        button.setTextColor(primary ? Color.WHITE : INK);
        button.setAllCaps(false);
        button.setMinHeight(dp(46));
        button.setBackground(shape(primary ? TEAL : Color.WHITE, 14, primary ? TEAL : BORDER));
        button.setOnClickListener(view -> action.run());
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = dp(10);
        parent.addView(button, params);
        return button;
    }

    private void addLink(LinearLayout parent, String title, Runnable action) {
        TextView link = label(title, 14, TEAL, true);
        link.setGravity(Gravity.CENTER);
        link.setPadding(dp(8), dp(10), dp(8), dp(10));
        link.setOnClickListener(view -> action.run());
        parent.addView(link);
    }

    private void showMessage(String message) {
        Toast.makeText(this, message, Toast.LENGTH_LONG).show();
    }

    private void request(String method, String path, JSONObject payload, boolean authenticated,
                         ApiClient.Callback callback) {
        ApiClient.request(method, path, payload, authenticated ? token : null, (status, body, error) ->
                runOnUiThread(() -> {
                    if (isFinishing()) {
                        return;
                    }
                    if (error != null) {
                        callback.onComplete(0, body, "Could not connect to CyberWise. Check your internet connection.");
                        return;
                    }
                    if (status == 401 && authenticated) {
                        clearSession();
                        showLogin("Your session expired. Please sign in again.");
                        return;
                    }
                    if (status < 200 || status >= 300) {
                        callback.onComplete(status, body, body.optString("error", "The request could not be completed."));
                        return;
                    }
                    callback.onComplete(status, body, null);
                }));
    }

    private interface ApiResult {
        void onComplete(int status, JSONObject body, String error);
    }

    private void clearSession() {
        token = null;
        currentUser = null;
        preferences.edit().remove(TOKEN_KEY).apply();
    }

    private void beginLoading(String title, int tab) {
        LinearLayout page = startScreen(title, tab, token != null);
        addText(page, "Loading your learning space…", 15, MUTED, false);
    }

    private void showLogin(String notice) {
        LinearLayout page = startScreen("Sign in", -1, false);
        addText(page, "Learn safer. Stay alert.", 27, INK, true);
        addText(page, "Sign in to continue your CyberWise learning journey.", 15, MUTED, false);
        LinearLayout card = addCard(page);
        EditText identity = addField(card, "Email or username", false);
        EditText password = addField(card, "Password", true);
        if (notice != null) {
            addText(card, notice, 13, TEAL, true);
        }
        addButton(card, "Sign in", true, () -> {
            JSONObject payload = new JSONObject();
            try {
                payload.put("identity", identity.getText().toString().trim());
                payload.put("password", password.getText().toString());
            } catch (JSONException exception) {
                showMessage("Could not prepare sign-in details.");
                return;
            }
            request("POST", "/api/v1/auth/login", payload, false, (status, response, error) -> {
                if (error != null) {
                    showMessage(error);
                    return;
                }
                acceptSession(response);
            });
        });
        addButton(card, "Create an account", false, this::showRegistration);
        addButton(card, "Try demo learner", false, this::startDemoSession);
        addText(page, "Your account is managed securely by the CyberWise service.", 12, MUTED, false);
    }

    private void showRegistration() {
        LinearLayout page = startScreen("Create account", -1, false);
        addText(page, "Start learning with CyberWise.", 25, INK, true);
        LinearLayout card = addCard(page);
        EditText fullName = addField(card, "Full name", false);
        EditText email = addField(card, "Email address", false);
        email.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS);
        EditText username = addField(card, "Username (3–24 letters, numbers, . _ -)", false);
        EditText password = addField(card, "Password (at least 10 characters)", true);
        EditText confirm = addField(card, "Confirm password", true);
        addButton(card, "Create account", true, () -> {
            JSONObject payload = new JSONObject();
            try {
                payload.put("full_name", fullName.getText().toString().trim());
                payload.put("email", email.getText().toString().trim());
                payload.put("username", username.getText().toString().trim());
                payload.put("password", password.getText().toString());
                payload.put("confirm", confirm.getText().toString());
            } catch (JSONException exception) {
                showMessage("Could not prepare account details.");
                return;
            }
            request("POST", "/api/v1/auth/register", payload, false, (status, response, error) -> {
                if (error != null) {
                    showMessage(error);
                    return;
                }
                acceptSession(response);
            });
        });
        addLink(page, "Already have an account? Sign in", () -> showLogin(null));
    }

    private void startDemoSession() {
        request("POST", "/api/v1/auth/demo", new JSONObject(), false, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                return;
            }
            acceptSession(response);
        });
    }

    private void acceptSession(JSONObject response) {
        token = response.optString("token", "");
        currentUser = response.optJSONObject("user");
        currentLanguage = currentUser == null ? "en" : currentUser.optString("language", "en");
        preferences.edit().putString(LANGUAGE_KEY, currentLanguage).apply();
        if (deviceSpeechReady && deviceSpeech != null) deviceSpeech.setLanguage(speechLocale());
        if (token.isEmpty() || currentUser == null) {
            clearSession();
            showMessage("The server returned an invalid sign-in response.");
            showLogin(null);
            return;
        }
        preferences.edit().putString(TOKEN_KEY, token).apply();
        loadHome();
    }

    private void loadHome() {
        beginLoading("Home", TAB_HOME);
        request("GET", "/api/v1/dashboard", null, true, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                return;
            }
            currentUser = response.optJSONObject("user");
            renderHome(response);
        });
    }

    private void renderHome(JSONObject response) {
        JSONObject progress = response.optJSONObject("progress");
        JSONObject course = response.optJSONObject("course");
        JSONObject counts = response.optJSONObject("counts");
        LinearLayout page = startScreen("Home", TAB_HOME, true);
        String name = currentUser == null ? "Learner" : currentUser.optString("full_name", "Learner").split("\\s+")[0];
        addText(page, "Welcome back, " + name, 25, INK, true);
        addText(page, "Build confidence with practical lessons on safer online choices.", 15, MUTED, false);

        LinearLayout stats = addCard(page);
        addText(stats, "YOUR LEARNING LEVEL", 11, TEAL, true);
        addText(stats, "Level " + progress.optInt("level", 1) + " · " + progress.optInt("xp", 0) + " XP", 22, INK, true);
        addText(stats, progress.optInt("attempts", 0) + " quizzes · " + progress.optInt("average", 0) + "% average", 14, MUTED, false);
        JSONArray completedLevels = course.optJSONArray("completedLevels");
        addText(stats, (completedLevels == null ? 0 : completedLevels.length()) + " of "
                + course.optInt("totalLevels", 11) + " course levels cleared", 13, MUTED, false);

        LinearLayout quick = addCard(page);
        addText(quick, "Choose your next step", 18, INK, true);
        addButton(quick, "Continue course · " + course.optInt("unlockedLevel", 1) + " unlocked", true, this::showCourses);
        addButton(quick, "Browse scam safety guides · " + counts.optInt("guides", 0), false, this::showScams);
        addButton(quick, "Read cybercrime news · " + counts.optInt("news", 0), false, this::showNews);
        addButton(quick, "View progress and achievements", false, this::showProgress);

        JSONObject last = response.optJSONObject("lastResult");
        if (last != null) {
            LinearLayout recent = addCard(page);
            addText(recent, "RECENT QUIZ", 11, TEAL, true);
            addText(recent, last.optString("title", "Quiz"), 17, INK, true);
            addText(recent, last.optInt("correct", 0) + "/" + last.optInt("total", 0)
                    + " correct · " + Math.round(last.optDouble("percentage", 0)) + "%", 14, MUTED, false);
        }

        LinearLayout challenge = addCard(page);
        addText(challenge, "Challenge arena", 18, INK, true);
        addText(challenge, "Solo quizzes are ready. Player-vs-player matches are still coming soon.", 14, MUTED, false);
        addButton(challenge, "View challenge status", false, this::showPvp);
    }

    private void showCourses() {
        beginLoading("Courses and quizzes", -1);
        request("GET", "/api/v1/courses", null, true, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                return;
            }
            LinearLayout page = startScreen("Courses and quizzes", -1, true);
            addText(page, "Cybercrime learning path", 22, INK, true);
            addText(page, "Score at least " + response.optInt("passPercentage", 80)
                    + "% to clear a level and unlock the next one.", 14, MUTED, false);
            JSONArray levels = response.optJSONArray("levels");
            if (levels != null) {
                for (int i = 0; i < levels.length(); i++) {
                    JSONObject level = levels.optJSONObject(i);
                    if (level == null) {
                        continue;
                    }
                    LinearLayout card = addCard(page);
                    int number = level.optInt("course_level", 1);
                    String title = level.optString("title", "Course level").replaceFirst("^Level \\d+:\\s*", "");
                    addText(card, String.format("LEVEL %02d · %s", number,
                            level.optBoolean("completed") ? "CLEARED" : level.optBoolean("unlocked") ? "READY" : "LOCKED"),
                            11, level.optBoolean("unlocked") ? TEAL : MUTED, true);
                    addText(card, title, 18, INK, true);
                    addText(card, level.optString("description", ""), 14, MUTED, false);
                    addText(card, level.optInt("question_count", 0) + " questions · "
                            + response.optInt("xpPerLevel", 100) + " XP for first pass", 12, MUTED, false);
                    if (level.optBoolean("unlocked")) {
                        final int quizId = level.optInt("id");
                        addButton(card, level.optBoolean("completed") ? "Replay level" : "Start level",
                                true, () -> showQuiz(quizId));
                    } else {
                        addText(card, "Clear Level " + (number - 1) + " first.", 13, MUTED, true);
                    }
                }
            }
            JSONArray practice = response.optJSONArray("practice");
            if (practice != null && practice.length() > 0) {
                addText(page, "Extra practice", 21, INK, true);
                for (int i = 0; i < practice.length(); i++) {
                    JSONObject quiz = practice.optJSONObject(i);
                    if (quiz == null) {
                        continue;
                    }
                    LinearLayout card = addCard(page);
                    addText(card, quiz.optString("title", "Practice quiz"), 18, INK, true);
                    addText(card, quiz.optString("description", ""), 14, MUTED, false);
                    addText(card, quiz.optInt("question_count", 0) + " questions", 12, MUTED, false);
                    final int quizId = quiz.optInt("id");
                    addButton(card, "Start practice", true, () -> showQuiz(quizId));
                }
            }
        });
    }

    private void showQuiz(int quizId) {
        beginLoading("Quiz", -1);
        request("GET", "/api/v1/quizzes/" + quizId, null, true, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                showCourses();
                return;
            }
            renderQuiz(quizId, response);
        });
    }

    private void renderQuiz(int quizId, JSONObject response) {
        JSONObject quiz = response.optJSONObject("quiz");
        JSONArray questions = response.optJSONArray("questions");
        LinearLayout page = startScreen("Knowledge check", -1, true);
        if (quiz == null || questions == null) {
            addText(page, "This quiz is unavailable right now.", 15, MUTED, false);
            return;
        }
        addText(page, quiz.optString("title", "Quiz"), 22, INK, true);
        addText(page, quiz.optString("description", ""), 14, MUTED, false);

        Map<Integer, RadioGroup> answerGroups = new HashMap<>();
        for (int i = 0; i < questions.length(); i++) {
            JSONObject question = questions.optJSONObject(i);
            if (question == null) {
                continue;
            }
            LinearLayout card = addCard(page);
            addText(card, (i + 1) + ". " + question.optString("question", ""), 17, INK, true);
            RadioGroup choices = new RadioGroup(this);
            choices.setOrientation(RadioGroup.VERTICAL);
            JSONObject options = question.optJSONObject("choices");
            for (String letter : new String[]{"A", "B", "C", "D"}) {
                RadioButton choice = new RadioButton(this);
                choice.setId(View.generateViewId());
                choice.setTag(letter);
                choice.setText(letter + ". " + (options == null ? "" : options.optString(letter, "")));
                choice.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
                choice.setTextColor(INK);
                choices.addView(choice);
            }
            card.addView(choices);
            answerGroups.put(question.optInt("id"), choices);
        }

        addButton(page, "Submit answers", true, () -> {
            JSONObject answers = new JSONObject();
            try {
                for (Map.Entry<Integer, RadioGroup> entry : answerGroups.entrySet()) {
                    RadioGroup group = entry.getValue();
                    int checkedId = group.getCheckedRadioButtonId();
                    if (checkedId == -1) {
                        showMessage("Answer every question before submitting.");
                        return;
                    }
                    RadioButton selected = group.findViewById(checkedId);
                    answers.put(String.valueOf(entry.getKey()), String.valueOf(selected.getTag()));
                }
            } catch (JSONException exception) {
                showMessage("Could not prepare your answers.");
                return;
            }
            JSONObject payload = new JSONObject();
            try {
                payload.put("answers", answers);
            } catch (JSONException exception) {
                showMessage("Could not prepare your answers.");
                return;
            }
            submitQuiz(quizId, payload);
        });
    }

    private void submitQuiz(int quizId, JSONObject payload) {
        request("POST", "/api/v1/quizzes/" + quizId + "/submit", payload, true, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                return;
            }
            renderQuizResult(response);
        });
    }

    private void renderQuizResult(JSONObject response) {
        JSONObject quiz = response.optJSONObject("quiz");
        LinearLayout page = startScreen("Quiz results", -1, true);
        addText(page, response.optInt("percentage", 0) + "%", 38, TEAL, true);
        addText(page, quiz == null ? "Quiz complete" : quiz.optString("title", "Quiz complete"), 20, INK, true);
        addText(page, response.optInt("correct", 0) + " of " + response.optInt("total", 0)
                + " answers correct · +" + response.optInt("xp_earned", 0) + " XP", 15, MUTED, false);
        int courseLevel = quiz == null ? 0 : quiz.optInt("course_level", 0);
        if (courseLevel > 0) {
            addText(page, response.optBoolean("level_cleared") ? "Level cleared!" : "Score "
                    + response.optInt("percentage", 0) + "% to clear this level.", 14, TEAL, true);
        }
        JSONArray review = response.optJSONArray("review");
        if (review != null) {
            for (int i = 0; i < review.length(); i++) {
                JSONObject answer = review.optJSONObject(i);
                if (answer == null) {
                    continue;
                }
                LinearLayout card = addCard(page);
                boolean correct = answer.optBoolean("is_correct");
                addText(card, correct ? "CORRECT" : "REVIEW", 11, correct ? TEAL : Color.rgb(174, 76, 63), true);
                addText(card, answer.optString("question", ""), 16, INK, true);
                addText(card, "Your answer: " + answer.optString("selected", "") + ". "
                        + answer.optString("selected_text", ""), 14, MUTED, false);
                if (!correct) {
                    addText(card, "Best answer: " + answer.optString("correct_answer", "") + ". "
                            + answer.optString("correct_text", ""), 14, TEAL, true);
                }
                addText(card, answer.optString("explanation", ""), 14, MUTED, false);
            }
        }
        addButton(page, "Continue learning", true, this::showCourses);
    }

    private void showScams() {
        beginLoading("Scam safety guides", -1);
        request("GET", "/api/v1/scams", null, false, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                return;
            }
            LinearLayout page = startScreen("Scam safety guides", -1, true);
            addText(page, "Recognize the pattern.", 22, INK, true);
            addText(page, "Explore common tactics and safer next steps.", 14, MUTED, false);
            JSONArray items = response.optJSONArray("items");
            if (items == null || items.length() == 0) {
                addText(page, "No guides have been published yet.", 14, MUTED, false);
                return;
            }
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.optJSONObject(i);
                if (item == null) {
                    continue;
                }
                LinearLayout card = addCard(page);
                addText(card, item.optString("category", "Guide").toUpperCase(), 11, TEAL, true);
                addText(card, item.optString("title", ""), 18, INK, true);
                addText(card, item.optString("description", ""), 14, MUTED, false);
                final int id = item.optInt("id");
                addButton(card, "Read guide", false, () -> showScamDetail(id));
            }
        });
    }

    private void showScamDetail(int id) {
        beginLoading("Scam guide", -1);
        request("GET", "/api/v1/scams/" + id, null, false, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                return;
            }
            JSONObject item = response.optJSONObject("item");
            LinearLayout page = startScreen("Scam guide", -1, true);
            if (item == null) {
                addText(page, "This guide is unavailable.", 14, MUTED, false);
                return;
            }
            addText(page, item.optString("category", "Guide").toUpperCase(), 11, TEAL, true);
            addText(page, item.optString("title", ""), 24, INK, true);
            addText(page, item.optString("description", ""), 16, MUTED, false);
            addSection(page, "Warning signs", item.optString("warning_signs", ""));
            addSection(page, "How to protect yourself", item.optString("prevention_tips", ""));
            addButton(page, "Back to guides", false, this::showScams);
        });
    }

    private void addSection(LinearLayout parent, String title, String body) {
        LinearLayout card = addCard(parent);
        addText(card, title, 18, INK, true);
        addText(card, body, 15, MUTED, false);
    }

    private void showNews() {
        beginLoading("Cybercrime news", TAB_NEWS);
        request("GET", "/api/v1/news", null, false, (status, response, error) -> {
            if (error != null || !hasTopicNews(response)) {
                JSONObject saved = savedNews();
                if (saved == null) {
                    showMessage(error == null ? "Cybercrime briefings are not available yet." : error);
                    return;
                }
                newsCatalog = saved;
                newsOffline = error != null;
                renderNews();
                return;
            }
            newsCatalog = response;
            newsOffline = false;
            preferences.edit().putString(NEWS_CACHE, response.toString()).apply();
            renderNews();
        });
    }

    private boolean hasTopicNews(JSONObject response) {
        JSONArray items = response == null ? null : response.optJSONArray("items");
        JSONObject first = items == null || items.length() == 0 ? null : items.optJSONObject(0);
        return first != null && !first.optString("slug").isEmpty();
    }

    private JSONObject savedNews() {
        String saved = preferences.getString(NEWS_CACHE, null);
        if (saved != null) {
            try {
                JSONObject catalog = new JSONObject(saved);
                if (hasTopicNews(catalog)) {
                    return catalog;
                }
            } catch (JSONException exception) {
                Log.w("CyberWise", "Saved news catalog could not be read.", exception);
            }
        }
        try (InputStream input = getAssets().open("news-briefings.json");
             ByteArrayOutputStream output = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int count;
            while ((count = input.read(buffer)) != -1) {
                output.write(buffer, 0, count);
            }
            return new JSONObject(output.toString(StandardCharsets.UTF_8));
        } catch (IOException | JSONException exception) {
            Log.w("CyberWise", "Bundled news catalog could not be read.", exception);
            return null;
        }
    }

    private void renderNews() {
        LinearLayout page = startScreen("Cybercrime news", TAB_NEWS, true);
        JSONArray items = newsCatalog == null ? null : newsCatalog.optJSONArray("items");
        List<JSONObject> visible = new ArrayList<>();
        int liveCount = 0;
        if (items != null) {
            for (int i = 0; i < items.length(); i++) {
                JSONObject item = items.optJSONObject(i);
                if (item == null || !newsTopic.isEmpty() && !newsTopic.equals(item.optString("topic"))) {
                    continue;
                }
                visible.add(item);
                if (item.optString("slug").startsWith("feed-")) {
                    liveCount++;
                }
            }
        }

        LinearLayout banner = addCard(page);
        banner.setBackground(shape(INK, 20, INK));
        addText(banner, "●  CYBERWISE THREAT BRIEFING", 11, Color.rgb(169, 231, 144), true);
        addText(banner, "Know what’s happening.\nStay one step ahead.", 24, Color.WHITE, true);
        addText(banner, newsOffline
                ? "Saved headlines are ready to read offline. Reconnect for the latest updates and videos."
                : "Fresh cybercrime headlines from trusted security newsrooms, refreshed throughout the day.",
                14, Color.rgb(205, 220, 210), false);
        addText(banner, (liveCount > 0 ? liveCount + " LATEST HEADLINES" : visible.size() + " NEWS STORIES"),
                11, Color.rgb(190, 235, 169), true);

        addNewsTopics(page);
        if (!visible.isEmpty()) {
            JSONObject latest = visible.get(0);
            LinearLayout topStory = addCard(page);
            addText(topStory, "✦  " + (latest.optString("slug").startsWith("feed-")
                    ? "LATEST HEADLINE" : "EDITOR’S PICK"), 11, TEAL, true);
            addText(topStory, latest.optString("topic", "Cybercrime").toUpperCase(Locale.ROOT)
                    + " · " + latest.optString("source_name", "Newsroom") + " · "
                    + latest.optString("publication_date", ""), 11, MUTED, true);
            addText(topStory, latest.optString("title", ""), 20, INK, true);
            addText(topStory, latest.optString("description", ""), 14, MUTED, false);
            String latestSlug = latest.optString("slug");
            addButton(topStory, "Read the story", true, () -> showNewsDetail(latestSlug));
        }
        if (visible.size() > 1) {
            addText(page, "MORE HEADLINES", 12, TEAL, true);
        }
        for (int i = 1; i < visible.size(); i++) {
            JSONObject item = visible.get(i);
            LinearLayout card = addCard(page);
            addText(card, item.optString("topic", "Cybercrime").toUpperCase(Locale.ROOT)
                    + " · " + item.optString("source_name", "Newsroom") + " · "
                    + item.optString("publication_date", ""), 10, TEAL, true);
            addText(card, item.optString("title", ""), 18, INK, true);
            addText(card, item.optString("description", ""), 14, MUTED, false);
            final String slug = item.optString("slug");
            addButton(card, "Read story", false, () -> showNewsDetail(slug));
        }
        if (visible.isEmpty()) {
            addText(page, "No briefings in this topic yet.", 14, MUTED, false);
        }
        List<JSONObject> relatedVideos = new ArrayList<>();
        List<String> relatedVideoIds = new ArrayList<>();
        for (JSONObject item : visible) {
            String videoUrl = item.optString("video_url");
            String relatedVideoUrl = item.optString("related_video_url");
            if (!youtubeVideoId(relatedVideoUrl).isEmpty() || videoUrl.isEmpty()) {
                videoUrl = relatedVideoUrl;
            }
            String videoId = youtubeVideoId(videoUrl);
            if (!videoId.isEmpty() && !relatedVideoIds.contains(videoId)
                    && !item.optString("slug").isEmpty()) {
                relatedVideoIds.add(videoId);
                relatedVideos.add(item);
            }
        }
        if (!relatedVideos.isEmpty()) {
            addText(page, "RELATED YOUTUBE VIDEOS", 12, TEAL, true);
            for (JSONObject item : relatedVideos) {
                LinearLayout card = addCard(page);
                addText(card, item.optString("topic", "Cybercrime").toUpperCase(Locale.ROOT)
                        + " · " + item.optString("source_name", "Newsroom"), 10, TEAL, true);
                addText(card, item.optString("related_video_title", item.optString("title", "")),
                        17, INK, true);
                String slug = item.optString("slug");
                addButton(card, "Watch related video", false, () -> showNewsDetail(slug));
            }
        }
    }

    private void addNewsTopics(LinearLayout page) {
        List<String> categories = new ArrayList<>();
        List<String> categoryLabels = new ArrayList<>();
        categories.add("");
        categoryLabels.add("All categories");
        JSONArray topics = newsCatalog == null ? null : newsCatalog.optJSONArray("topics");
        if (topics != null) {
            for (int i = 0; i < topics.length(); i++) {
                JSONObject topic = topics.optJSONObject(i);
                if (topic == null || topic.optString("topic").isEmpty()) {
                    continue;
                }
                String name = topic.optString("topic");
                categories.add(name);
                categoryLabels.add(name);
            }
        }

        addText(page, "Category", 14, INK, true);
        Spinner picker = new Spinner(this);
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this,
                android.R.layout.simple_spinner_item, categoryLabels);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        picker.setAdapter(adapter);
        int selectedCategory = categories.indexOf(newsTopic);
        picker.setSelection(selectedCategory < 0 ? 0 : selectedCategory);
        picker.setOnItemSelectedListener(new AdapterView.OnItemSelectedListener() {
            @Override
            public void onItemSelected(AdapterView<?> parent, View view, int position, long id) {
                String selected = categories.get(position);
                if (!selected.equals(newsTopic)) {
                    newsTopic = selected;
                    renderNews();
                }
            }

            @Override
            public void onNothingSelected(AdapterView<?> parent) {
            }
        });
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        params.bottomMargin = dp(8);
        page.addView(picker, params);
    }

    private void showNewsDetail(String slug) {
        JSONObject item = newsItem(slug);
        LinearLayout page = startScreen("News briefing", TAB_NEWS, true);
        if (item == null) {
            addText(page, "This briefing is unavailable.", 14, MUTED, false);
            addButton(page, "Back to news", false, this::showNews);
            return;
        }
        addText(page, item.optString("topic", "General").toUpperCase(Locale.ROOT) + " · "
                + item.optString("source_name", "CyberWise"), 11, TEAL, true);
        addText(page, item.optString("title", ""), 24, INK, true);
        addText(page, item.optString("description", ""), 16, MUTED, false);
        addText(page, item.optString("content", ""), 15, INK, false);
        String video = item.optString("video_url", "");
        String relatedVideo = item.optString("related_video_url", "");
        if (!youtubeVideoId(relatedVideo).isEmpty() || video.isEmpty()) {
            video = relatedVideo;
        }
        if (!video.isEmpty()) {
            addText(page, item.optString("related_video_title", "RELATED VIDEO"),
                    14, TEAL, true);
            if (newsOffline) {
                addText(page, "Videos need an internet connection. The article is saved on this device.",
                        13, MUTED, false);
            } else {
                addNewsVideo(page, video);
            }
        }
        addButton(page, "Open original source", false, () -> openExternal(item.optString("source_url", "")));
        addButton(page, "Back to news", false, this::showNews);
    }

    private void addNewsVideo(LinearLayout parent, String videoUrl) {
        String videoId = youtubeVideoId(videoUrl);
        if (!videoId.isEmpty()) {
            WebView player = new WebView(this);
            player.setBackgroundColor(Color.BLACK);
            player.setOverScrollMode(View.OVER_SCROLL_NEVER);
            player.getSettings().setJavaScriptEnabled(true);
            player.getSettings().setDomStorageEnabled(true);
            player.getSettings().setMediaPlaybackRequiresUserGesture(true);
            player.setWebChromeClient(new WebChromeClient());
            player.setWebViewClient(new WebViewClient());
            String html = "<!doctype html><html><head><meta name=\"viewport\" "
                    + "content=\"width=device-width,initial-scale=1\"></head>"
                    + "<body style=\"margin:0;background:#000\"><iframe "
                    + "src=\"https://www.youtube-nocookie.com/embed/" + videoId + "?playsinline=1\" "
                    + "title=\"CyberWise news video\" style=\"width:100%;height:100%;border:0\" "
                    + "allow=\"accelerometer; encrypted-media; gyroscope; picture-in-picture\" "
                    + "allowfullscreen></iframe></body></html>";
            player.loadDataWithBaseURL("https://www.youtube-nocookie.com", html,
                    "text/html", StandardCharsets.UTF_8.name(), null);
            addNewsPlayerView(parent, player);
            return;
        }

        Uri videoUri = Uri.parse(videoUrl);
        String path = videoUri.getPath();
        if ("https".equalsIgnoreCase(videoUri.getScheme()) && path != null
                && (path.toLowerCase(Locale.ROOT).endsWith(".mp4")
                || path.toLowerCase(Locale.ROOT).endsWith(".webm"))) {
            VideoView player = new VideoView(this);
            MediaController controls = new MediaController(this);
            controls.setAnchorView(player);
            player.setMediaController(controls);
            player.setOnErrorListener((mediaPlayer, what, extra) -> {
                showMessage("This video could not be played. Check your connection and try again.");
                return true;
            });
            player.setVideoURI(videoUri);
            addNewsPlayerView(parent, player);
            return;
        }

        addText(parent, "This video source cannot be played inside the app.", 13, MUTED, false);
    }

    private void addNewsPlayerView(LinearLayout parent, View player) {
        LinearLayout.LayoutParams params = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, dp(220));
        params.bottomMargin = dp(12);
        parent.addView(player, params);
    }

    private String youtubeVideoId(String videoUrl) {
        Uri uri = Uri.parse(videoUrl);
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            return "";
        }
        String host = uri.getHost();
        if (host == null) {
            return "";
        }
        host = host.toLowerCase(Locale.ROOT);
        String id = "";
        if ("youtu.be".equals(host)) {
            List<String> segments = uri.getPathSegments();
            if (!segments.isEmpty()) {
                id = segments.get(0);
            }
        } else if ("youtube.com".equals(host) || "www.youtube.com".equals(host)
                || "youtube-nocookie.com".equals(host) || "www.youtube-nocookie.com".equals(host)) {
            if ("/watch".equals(uri.getPath())) {
                id = uri.getQueryParameter("v");
            } else if (uri.getPath() != null && uri.getPath().startsWith("/embed/")) {
                id = uri.getLastPathSegment();
            }
        }
        return id != null && id.matches("[A-Za-z0-9_-]{11}") ? id : "";
    }

    private JSONObject newsItem(String slug) {
        JSONArray items = newsCatalog == null ? null : newsCatalog.optJSONArray("items");
        if (items == null) {
            return null;
        }
        for (int i = 0; i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item != null && slug.equals(item.optString("slug"))) {
                return item;
            }
        }
        return null;
    }

    private void openExternal(String value) {
        Uri uri = Uri.parse(value);
        if (!"https".equalsIgnoreCase(uri.getScheme())) {
            showMessage("This source link is not secure.");
            return;
        }
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, uri));
        } catch (android.content.ActivityNotFoundException exception) {
            showMessage("No browser can open this source link.");
        }
    }

    private void showProgress() {
        beginLoading("Learning progress", TAB_PROGRESS);
        request("GET", "/api/v1/progress", null, true, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                return;
            }
            JSONObject summary = response.optJSONObject("summary");
            JSONObject course = response.optJSONObject("course");
            LinearLayout page = startScreen("Learning progress", TAB_PROGRESS, true);
            addText(page, "Your learning journey", 22, INK, true);
            addText(page, "Level " + summary.optInt("level", 1) + " · " + summary.optString("rank", "Digital Rookie"),
                    18, TEAL, true);
            addText(page, summary.optInt("xp", 0) + " XP · " + summary.optInt("levelXp", 0)
                    + " / " + Math.max(1, summary.optInt("nextLevelXp", 100) + summary.optInt("levelXp", 0))
                    + " XP to next level", 14, MUTED, false);
            addText(page, summary.optInt("attempts", 0) + " quizzes · " + summary.optInt("average", 0)
                    + "% average · " + summary.optInt("uniqueQuizzes", 0) + " different quizzes", 14, MUTED, false);
            JSONArray completedLevels = course.optJSONArray("completedLevels");
            addText(page, (completedLevels == null ? 0 : completedLevels.length()) + " / " + course.optInt("totalLevels", 11)
                    + " course levels cleared", 14, MUTED, false);

            addText(page, "Recent quiz history", 20, INK, true);
            JSONArray recent = response.optJSONArray("recent");
            if (recent == null || recent.length() == 0) {
                addText(page, "Complete a quiz to begin building your history.", 14, MUTED, false);
            } else {
                for (int i = 0; i < recent.length(); i++) {
                    JSONObject item = recent.optJSONObject(i);
                    if (item == null) {
                        continue;
                    }
                    LinearLayout card = addCard(page);
                    addText(card, item.optString("title", "Quiz"), 16, INK, true);
                    addText(card, item.optInt("correct", 0) + "/" + item.optInt("total", 0)
                            + " correct · " + Math.round(item.optDouble("percentage", 0)) + "%", 13, MUTED, false);
                    addText(card, item.optString("completed_at", ""), 11, MUTED, false);
                }
            }

            addText(page, "Achievements", 20, INK, true);
            JSONArray achievements = response.optJSONArray("achievements");
            if (achievements != null) {
                for (int i = 0; i < achievements.length(); i++) {
                    JSONObject item = achievements.optJSONObject(i);
                    if (item == null) {
                        continue;
                    }
                    LinearLayout card = addCard(page);
                    addText(card, (item.optBoolean("earned") ? "✓ EARNED · " : "LOCKED · ")
                            + item.optString("title", ""), 15, item.optBoolean("earned") ? TEAL : MUTED, true);
                    addText(card, item.optString("description", ""), 13, MUTED, false);
                }
            }
        });
    }

    private void showProfile() {
        beginLoading("Profile", TAB_PROFILE);
        request("GET", "/api/v1/profile", null, true, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                return;
            }
            renderProfile(response);
        });
    }

    private void renderProfile(JSONObject response) {
        JSONObject user = response.optJSONObject("user");
        if (user == null) {
            showMessage("Could not load your profile.");
            return;
        }
        currentUser = user;
        currentLanguage = "tl".equals(user.optString("language", "en")) ? "tl" : "en";
        preferences.edit().putString(LANGUAGE_KEY, currentLanguage).apply();
        if (deviceSpeechReady && deviceSpeech != null) deviceSpeech.setLanguage(speechLocale());
        LinearLayout page = startScreen("Profile", TAB_PROFILE, true);
        addText(page, "Make it yours", 22, INK, true);
        addText(page, "Your account details are shared with your CyberWise admin team.", 14, MUTED, false);

        LinearLayout languageCard = addCard(page);
        addText(languageCard, "App language", 18, INK, true);
        addText(languageCard, "Choose English or Tagalog for your CyberWise experience.", 14, MUTED, false);
        Spinner languagePicker = new Spinner(this);
        ArrayAdapter<String> languageAdapter = new ArrayAdapter<>(this,
                android.R.layout.simple_spinner_item, new String[]{"English", "Tagalog"});
        languageAdapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        languagePicker.setAdapter(languageAdapter);
        languagePicker.setSelection("tl".equals(currentLanguage) ? 1 : 0);
        languageCard.addView(languagePicker);
        addButton(languageCard, "Save language", false, () -> {
            JSONObject payload = new JSONObject();
            try {
                payload.put("language", languagePicker.getSelectedItemPosition() == 1 ? "tl" : "en");
            } catch (JSONException exception) {
                showMessage("Could not prepare language selection.");
                return;
            }
            request("PATCH", "/api/v1/profile/language", payload, true, (status, result, error) -> {
                if (error != null) {
                    showMessage(error);
                    return;
                }
                currentUser = result.optJSONObject("user");
                currentLanguage = currentUser == null ? "en" : currentUser.optString("language", "en");
                preferences.edit().putString(LANGUAGE_KEY, currentLanguage).apply();
                if (deviceSpeechReady && deviceSpeech != null) deviceSpeech.setLanguage(speechLocale());
                showProfile();
            });
        });

        JSONArray avatars = response.optJSONArray("avatars");
        Spinner avatarPicker = new Spinner(this);
        List<String> avatarNames = new ArrayList<>();
        List<String> avatarIds = new ArrayList<>();
        int selectedAvatar = 0;
        if (avatars != null) {
            for (int i = 0; i < avatars.length(); i++) {
                JSONObject avatar = avatars.optJSONObject(i);
                if (avatar == null || !avatar.optBoolean("unlocked")) {
                    continue;
                }
                avatarIds.add(avatar.optString("id"));
                avatarNames.add(avatar.optString("name"));
                if (avatar.optString("id").equals(user.optString("avatar_id"))) {
                    selectedAvatar = avatarNames.size() - 1;
                }
            }
        }
        if (avatarNames.isEmpty()) {
            avatarIds.add("civilian");
            avatarNames.add("Regular Civilian");
        }
        ArrayAdapter<String> adapter = new ArrayAdapter<>(this,
                android.R.layout.simple_spinner_item, avatarNames);
        adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item);
        avatarPicker.setAdapter(adapter);
        avatarPicker.setSelection(selectedAvatar);
        LinearLayout avatarCard = addCard(page);
        addText(avatarCard, "Current avatar", 16, INK, true);
        ImageView avatarImage = new ImageView(this);
        avatarImage.setAdjustViewBounds(true);
        avatarImage.setScaleType(ImageView.ScaleType.FIT_CENTER);
        avatarImage.setLayoutParams(new LinearLayout.LayoutParams(dp(112), dp(112)));
        avatarCard.addView(avatarImage);
        int avatarIndex = avatarIndex(avatarIds.get(selectedAvatar));
        loadImage(avatarImage, "/avatar-" + String.format(Locale.ROOT, "%02d", avatarIndex) + ".png");
        avatarCard.addView(avatarPicker);
        addButton(avatarCard, "Save avatar", false, () -> {
            JSONObject payload = new JSONObject();
            try {
                payload.put("avatar_id", avatarIds.get(avatarPicker.getSelectedItemPosition()));
            } catch (JSONException exception) {
                showMessage("Could not prepare avatar selection.");
                return;
            }
            request("POST", "/api/v1/profile/avatar", payload, true, (status, result, error) -> {
                if (error != null) {
                    showMessage(error);
                } else {
                    showMessage("Avatar saved.");
                    renderProfile(result);
                }
            });
        });

        LinearLayout details = addCard(page);
        EditText fullName = addField(details, "Full name", false);
        fullName.setText(user.optString("full_name", ""));
        EditText username = addField(details, "Username", false);
        username.setText(user.optString("username", ""));
        EditText email = addField(details, "Email address", false);
        email.setText(user.optString("email", ""));
        email.setEnabled(false);
        addButton(details, "Save profile details", true, () -> {
            JSONObject payload = new JSONObject();
            try {
                payload.put("full_name", fullName.getText().toString().trim());
                payload.put("username", username.getText().toString().trim());
            } catch (JSONException exception) {
                showMessage("Could not prepare profile details.");
                return;
            }
            request("PATCH", "/api/v1/profile", payload, true, (status, result, error) -> {
                if (error != null) {
                    showMessage(error);
                    return;
                }
                currentUser = result.optJSONObject("user");
                showMessage("Profile saved.");
                showProfile();
            });
        });

        LinearLayout passwordCard = addCard(page);
        addText(passwordCard, "Change password", 18, INK, true);
        EditText currentPassword = addField(passwordCard, "Current password", true);
        EditText newPassword = addField(passwordCard, "New password (at least 10 characters)", true);
        EditText confirmPassword = addField(passwordCard, "Confirm new password", true);
        addButton(passwordCard, "Update password", false, () -> {
            JSONObject payload = new JSONObject();
            try {
                payload.put("current_password", currentPassword.getText().toString());
                payload.put("new_password", newPassword.getText().toString());
                payload.put("confirm_password", confirmPassword.getText().toString());
            } catch (JSONException exception) {
                showMessage("Could not prepare password update.");
                return;
            }
            request("POST", "/api/v1/profile/password", payload, true, (status, result, error) -> {
                if (error != null) {
                    showMessage(error);
                    return;
                }
                clearSession();
                showLogin("Password changed. Sign in with your new password.");
            });
        });

        addButton(page, "Log out", false, () -> new AlertDialog.Builder(this)
                .setTitle("Log out?")
                .setMessage("Your learning progress will remain saved.")
                .setNegativeButton("Cancel", null)
                .setPositiveButton("Log out", (dialog, which) -> logout())
                .show());
    }

    private int avatarIndex(String avatarId) {
        String[] ids = {"pnp", "bfp", "bjmp", "security", "nbi", "traffic",
                "coastguard", "tanod", "detective", "cybercrime", "responder", "civilian"};
        for (int i = 0; i < ids.length; i++) {
            if (ids[i].equals(avatarId)) {
                return i + 1;
            }
        }
        return ids.length;
    }

    private void loadImage(ImageView view, String path) {
        IMAGE_EXECUTOR.execute(() -> {
            HttpURLConnection connection = null;
            try {
                connection = (HttpURLConnection) new URL(ApiClient.BASE_URL + path).openConnection();
                connection.setConnectTimeout(15000);
                connection.setReadTimeout(30000);
                try (InputStream input = connection.getInputStream()) {
                    android.graphics.Bitmap bitmap = BitmapFactory.decodeStream(input);
                    if (bitmap != null) {
                        runOnUiThread(() -> view.setImageBitmap(bitmap));
                    } else {
                        runOnUiThread(() -> view.setImageResource(android.R.drawable.ic_menu_report_image));
                    }
                }
            } catch (IOException exception) {
                Log.w("CyberWise", "Could not load profile avatar.", exception);
                runOnUiThread(() -> view.setImageResource(android.R.drawable.ic_menu_report_image));
            } finally {
                if (connection != null) {
                    connection.disconnect();
                }
            }
        });
    }

    private void showPvp() {
        beginLoading("Challenge", TAB_CHALLENGE);
        request("GET", "/api/v1/pvp", null, true, (status, response, error) -> {
            if (error != null) {
                showMessage(error);
                return;
            }
            LinearLayout page = startScreen("Challenge", TAB_CHALLENGE, true);
            addText(page, "CYBERWISE · MISSION CONTROL", 11, TEAL, true);
            addText(page, "Choose your next challenge", 22, INK, true);
            addText(page, "Sharpen your instincts solo or face another learner in the arena.", 14, MUTED, false);

            LinearLayout modes = new LinearLayout(this);
            modes.setOrientation(LinearLayout.HORIZONTAL);
            LinearLayout.LayoutParams modesParams = new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            modesParams.bottomMargin = dp(12);
            page.addView(modes, modesParams);

            LinearLayout quizCard = column();
            quizCard.setPadding(dp(12), dp(12), dp(12), dp(12));
            quizCard.setBackground(shape(Color.WHITE, 16, BORDER));
            modes.addView(quizCard, new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1));
            addText(quizCard, "🧠  QUIZ", 17, INK, true);
            addText(quizCard, response.optInt("quiz_count", 0) + " quizzes available", 12, MUTED, false);
            addButton(quizCard, "Play quiz", true, this::showCourses);

            LinearLayout pvpCard = column();
            pvpCard.setPadding(dp(12), dp(12), dp(12), dp(12));
            pvpCard.setBackground(shape(Color.rgb(247, 239, 255), 16, Color.rgb(218, 188, 235)));
            LinearLayout.LayoutParams pvpCardParams = new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1);
            pvpCardParams.leftMargin = dp(8);
            modes.addView(pvpCard, pvpCardParams);
            addText(pvpCard, "⚔  PvP MATCH", 17, INK, true);
            addText(pvpCard, "Challenge another learner", 12, MUTED, false);
            Button pvpButton = addButton(pvpCard, "Open PvP arena", true,
                    () -> openOnlineWebsite(token, "/pvp"));
            pvpButton.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
            pvpButton.setEnabled(response.optBoolean("available"));
            if (!response.optBoolean("available")) {
                pvpButton.setText("Arena unavailable");
            }

            LinearLayout leaderboard = addCard(page);
            leaderboard.setBackground(shape(Color.rgb(76, 25, 126), 22, Color.rgb(229, 169, 47)));
            LinearLayout leaderboardHeading = new LinearLayout(this);
            leaderboardHeading.setGravity(Gravity.CENTER_VERTICAL);
            ImageView trophy = new ImageView(this);
            trophy.setContentDescription("Leaderboard trophy");
            trophy.setScaleType(ImageView.ScaleType.CENTER_CROP);
            trophy.setBackground(shape(Color.rgb(16, 33, 58), 14, Color.rgb(255, 214, 109)));
            trophy.setClipToOutline(true);
            try (InputStream input = getAssets().open("leaderboard-trophy.jpeg")) {
                trophy.setImageBitmap(BitmapFactory.decodeStream(input));
            } catch (IOException exception) {
                Log.w("CyberWise", "Could not load the leaderboard trophy image.", exception);
            }
            leaderboardHeading.addView(trophy, new LinearLayout.LayoutParams(dp(66), dp(66)));
            LinearLayout leaderboardTitle = column();
            TextView title = label("LEADERBOARD", 19, Color.rgb(255, 238, 174), true);
            leaderboardTitle.addView(title);
            TextView subtitle = label("CYBERWISE ARENA", 10, Color.rgb(235, 213, 250), true);
            leaderboardTitle.addView(subtitle);
            LinearLayout.LayoutParams titleParams = new LinearLayout.LayoutParams(0,
                    ViewGroup.LayoutParams.WRAP_CONTENT, 1);
            titleParams.leftMargin = dp(10);
            leaderboardHeading.addView(leaderboardTitle, titleParams);
            leaderboard.addView(leaderboardHeading, new LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT));
            addText(leaderboard, "Ranked by PvP XP · wins", 12, Color.rgb(235, 213, 250), false);
            JSONArray players = response.optJSONArray("leaderboard");
            if (players == null || players.length() == 0) {
                addText(leaderboard, "The leaderboard starts with the first match.", 14,
                        Color.WHITE, false);
            } else {
                int visibleCount = Math.min(8, players.length());
                for (int i = 0; i < visibleCount; i++) {
                    JSONObject player = players.optJSONObject(i);
                    if (player != null) {
                        addPvpLeaderboardRow(leaderboard, player, i + 1, false);
                    }
                }
                int myRank = response.optInt("my_rank", 0);
                if (myRank > visibleCount) {
                    addText(leaderboard, "YOUR POSITION", 11, Color.rgb(255, 238, 174), true);
                    JSONObject player = new JSONObject();
                    try {
                        player.put("rank", myRank);
                        player.put("username", currentUser == null
                                ? "You" : currentUser.optString("username", "You"));
                        player.put("xp", response.optInt("my_xp", 0));
                        player.put("wins", response.optInt("my_wins", 0));
                    } catch (JSONException exception) {
                        showMessage("Could not display your leaderboard position.");
                    }
                    addPvpLeaderboardRow(leaderboard, player, myRank, true);
                }
            }
        });
    }

    private void addPvpLeaderboardRow(LinearLayout parent, JSONObject player, int fallbackRank,
                                      boolean pinned) {
        int rank = player.optInt("rank", fallbackRank);
        String username = player.optString("username", "Learner");
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER_VERTICAL);
        row.setPadding(dp(7), dp(7), dp(7), dp(7));
        row.setBackground(shape(pinned ? Color.rgb(77, 201, 231) : Color.rgb(255, 242, 207),
                14, pinned ? Color.rgb(137, 239, 255) : Color.rgb(239, 190, 69)));
        LinearLayout.LayoutParams rowParams = new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        rowParams.topMargin = dp(6);
        parent.addView(row, rowParams);

        TextView position = label(rank > 999 ? "1K+" : String.valueOf(rank), 12,
                Color.rgb(116, 55, 17), true);
        position.setGravity(Gravity.CENTER);
        position.setBackground(shape(Color.rgb(255, 196, 70), 50, Color.WHITE));
        row.addView(position, new LinearLayout.LayoutParams(dp(34), dp(34)));

        TextView avatar = label(username.trim().isEmpty() ? "?" :
                username.trim().substring(0, 1).toUpperCase(), 15, Color.WHITE, true);
        avatar.setGravity(Gravity.CENTER);
        avatar.setBackground(shape(Color.rgb(117, 83, 196), 50, Color.WHITE));
        LinearLayout.LayoutParams avatarParams = new LinearLayout.LayoutParams(dp(38), dp(38));
        avatarParams.leftMargin = dp(7);
        row.addView(avatar, avatarParams);

        LinearLayout identity = column();
        TextView name = label(username, 13, pinned
                ? Color.rgb(15, 54, 113) : Color.rgb(76, 36, 95), true);
        name.setMaxLines(1);
        name.setEllipsize(android.text.TextUtils.TruncateAt.END);
        identity.addView(name);
        addText(identity, pinned ? "YOUR RANK" : player.optInt("wins", 0) + " wins",
                10, pinned ? Color.rgb(15, 54, 113) : Color.rgb(139, 66, 31), true);
        LinearLayout.LayoutParams identityParams = new LinearLayout.LayoutParams(0,
                ViewGroup.LayoutParams.WRAP_CONTENT, 1);
        identityParams.leftMargin = dp(8);
        row.addView(identity, identityParams);

        TextView points = label("✦ " + player.optInt("xp", 0) + " XP", 12, Color.WHITE, true);
        points.setGravity(Gravity.CENTER);
        points.setPadding(dp(8), dp(7), dp(8), dp(7));
        points.setBackground(shape(pinned ? Color.rgb(27, 105, 198) : Color.rgb(171, 82, 29),
                50, Color.rgb(255, 201, 74)));
        row.addView(points);
    }

    private void logout() {
        request("POST", "/api/v1/auth/logout", new JSONObject(), true, (status, response, error) -> {
            if (error != null) {
                showLogin("Signed out on this device.");
            }
        });
        clearSession();
        showLogin(null);
    }

}
