package com.cyberwise.app;

import org.json.JSONObject;
import org.json.JSONException;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

final class ApiClient {
    static final String BASE_URL = "https://cyber-wct1.onrender.com";

    interface Callback {
        void onComplete(int status, JSONObject body, String networkError);
    }

    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    private ApiClient() {}

    static void request(String method, String path, JSONObject payload, String token, Callback callback) {
        EXECUTOR.execute(() -> {
            HttpURLConnection connection = null;
            int status = 0;
            JSONObject response = new JSONObject();
            String networkError = null;
            try {
                connection = (HttpURLConnection) new URL(BASE_URL + path).openConnection();
                connection.setRequestMethod(method);
                boolean authenticationRequest = "/api/v1/auth/login".equals(path)
                        || "/api/v1/auth/register".equals(path);
                connection.setConnectTimeout(authenticationRequest ? 180000 : 75000);
                connection.setReadTimeout(authenticationRequest ? 180000
                        : "/api/v1/quiz/speech".equals(path) ? 210000 : 90000);
                connection.setRequestProperty("Accept", "application/json");
                if (token != null && !token.isEmpty()) {
                    connection.setRequestProperty("Authorization", "Bearer " + token);
                }
                if (payload != null) {
                    connection.setDoOutput(true);
                    connection.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                    byte[] bytes = payload.toString().getBytes(StandardCharsets.UTF_8);
                    try (OutputStream output = connection.getOutputStream()) {
                        output.write(bytes);
                    }
                }

                status = connection.getResponseCode();
                InputStream stream = status >= 400 ? connection.getErrorStream() : connection.getInputStream();
                if (stream != null) {
                    try (InputStream input = stream; ByteArrayOutputStream output = new ByteArrayOutputStream()) {
                        byte[] buffer = new byte[4096];
                        int count;
                        while ((count = input.read(buffer)) != -1) {
                            output.write(buffer, 0, count);
                        }
                        String json = output.toString(StandardCharsets.UTF_8.name());
                        if (!json.isEmpty()) {
                            response = new JSONObject(json);
                        }
                    }
                }
            } catch (IOException | JSONException exception) {
                networkError = exception.getMessage() == null ? "Network request failed." : exception.getMessage();
            } finally {
                if (connection != null) {
                    connection.disconnect();
                }
            }

            int resultStatus = status;
            JSONObject resultBody = response;
            String resultError = networkError;
            callback.onComplete(resultStatus, resultBody, resultError);
        });
    }
}
