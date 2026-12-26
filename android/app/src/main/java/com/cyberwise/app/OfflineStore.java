package com.cyberwise.app;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.UUID;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.SecretKeyFactory;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.PBEKeySpec;

final class OfflineStore extends SQLiteOpenHelper {
    private static final String DATABASE = "cyberwise-offline.db";
    private static final String KEY_ALIAS = "cyberwise-offline-v1";
    private static final int ITERATIONS = 120000;
    private static final int KEY_LENGTH = 256;

    OfflineStore(Context context) {
        super(context, DATABASE, null, 1);
    }

    @Override
    public void onCreate(SQLiteDatabase database) {
        database.execSQL("CREATE TABLE accounts (local_id TEXT PRIMARY KEY, remote_id TEXT, email TEXT NOT NULL, username TEXT NOT NULL, full_name TEXT NOT NULL, salt BLOB, verifier BLOB, password_cipher TEXT, active INTEGER NOT NULL DEFAULT 0)");
        database.execSQL("CREATE UNIQUE INDEX account_email ON accounts(email COLLATE NOCASE)");
        database.execSQL("CREATE UNIQUE INDEX account_username ON accounts(username COLLATE NOCASE)");
        database.execSQL("CREATE TABLE attempts (local_id TEXT NOT NULL, client_attempt_id TEXT NOT NULL, course_level INTEGER NOT NULL, payload TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', message TEXT, PRIMARY KEY(local_id,client_attempt_id))");
        database.execSQL("CREATE TABLE cache (local_id TEXT NOT NULL, path TEXT NOT NULL, body TEXT NOT NULL, saved_at INTEGER NOT NULL, PRIMARY KEY(local_id,path))");
    }

    @Override
    public void onUpgrade(SQLiteDatabase database, int oldVersion, int newVersion) {
        throw new IllegalStateException("Unsupported offline database upgrade.");
    }

    synchronized JSONObject registerLocal(String fullName, String email, String username, String password)
            throws GeneralSecurityException, JSONException {
        String normalizedEmail = email.trim().toLowerCase(java.util.Locale.ROOT);
        String normalizedUsername = username.trim().toLowerCase(java.util.Locale.ROOT);
        try (Cursor cursor = findAccount(normalizedEmail, normalizedUsername)) {
            if (cursor.moveToFirst()) {
                throw new IllegalArgumentException("That email or username is already saved on this device.");
            }
        }
        byte[] salt = new byte[16];
        new SecureRandom().nextBytes(salt);
        byte[] verifier = derive(password, salt);
        String localId = UUID.randomUUID().toString();
        ContentValues values = new ContentValues();
        values.put("local_id", localId);
        values.put("email", email.trim());
        values.put("username", username.trim());
        values.put("full_name", fullName.trim());
        values.put("salt", salt);
        values.put("verifier", verifier);
        values.put("password_cipher", encryptSecret(password));
        values.put("active", 1);
        SQLiteDatabase database = getWritableDatabase();
        database.beginTransaction();
        try {
            database.execSQL("UPDATE accounts SET active=0");
            database.insertOrThrow("accounts", null, values);
            database.setTransactionSuccessful();
        } finally {
            database.endTransaction();
        }
        return publicUser(localId, fullName.trim(), email.trim(), username.trim(), null);
    }

    synchronized JSONObject loginLocal(String identity, String password)
            throws GeneralSecurityException, JSONException {
        String normalized = identity.trim().toLowerCase(java.util.Locale.ROOT);
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT local_id,remote_id,email,username,full_name,salt,verifier FROM accounts WHERE email=? COLLATE NOCASE OR username=? COLLATE NOCASE LIMIT 1",
                new String[]{normalized, normalized})) {
            if (!cursor.moveToFirst() || cursor.isNull(5) || cursor.isNull(6)) {
                return null;
            }
            byte[] expected = cursor.getBlob(6);
            if (!MessageDigest.isEqual(expected, derive(password, cursor.getBlob(5)))) {
                return null;
            }
            String localId = cursor.getString(0);
            activate(localId);
            return publicUser(localId, cursor.getString(4), cursor.getString(2),
                    cursor.getString(3), cursor.isNull(1) ? null : cursor.getString(1));
        }
    }

    synchronized JSONObject saveRemoteAccount(JSONObject user, String password)
            throws GeneralSecurityException, JSONException {
        String email = user.optString("email", "").trim();
        String username = user.optString("username", "").trim();
        String fullName = user.optString("full_name", "Learner").trim();
        String remoteId = user.optString("id", "");
        String localId = null;
        byte[] existingSalt = null;
        byte[] existingVerifier = null;
        String existingCipher = null;
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT local_id,salt,verifier,password_cipher FROM accounts WHERE remote_id=? OR email=? COLLATE NOCASE LIMIT 1",
                new String[]{remoteId, email})) {
            if (cursor.moveToFirst()) {
                localId = cursor.getString(0);
                existingSalt = cursor.isNull(1) ? null : cursor.getBlob(1);
                existingVerifier = cursor.isNull(2) ? null : cursor.getBlob(2);
                existingCipher = cursor.isNull(3) ? null : cursor.getString(3);
            }
        }
        if (localId == null) {
            localId = UUID.randomUUID().toString();
        }
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT 1 FROM accounts WHERE (email=? COLLATE NOCASE OR username=? COLLATE NOCASE) AND local_id<>? LIMIT 1",
                new String[]{email, username, localId})) {
            if (cursor.moveToFirst()) {
                throw new IllegalArgumentException(
                        "A different saved account already uses this email or username.");
            }
        }
        ContentValues values = new ContentValues();
        values.put("local_id", localId);
        values.put("remote_id", remoteId);
        values.put("email", email);
        values.put("username", username);
        values.put("full_name", fullName);
        values.put("active", 1);
        if (password != null && !password.isEmpty()) {
            byte[] salt = new byte[16];
            new SecureRandom().nextBytes(salt);
            values.put("salt", salt);
            values.put("verifier", derive(password, salt));
            values.put("password_cipher", encryptSecret(password));
        } else {
            values.put("salt", existingSalt);
            values.put("verifier", existingVerifier);
            values.put("password_cipher", existingCipher);
        }
        SQLiteDatabase database = getWritableDatabase();
        database.beginTransaction();
        try {
            database.execSQL("UPDATE accounts SET active=0");
            database.insertWithOnConflict("accounts", null, values, SQLiteDatabase.CONFLICT_REPLACE);
            database.setTransactionSuccessful();
        } finally {
            database.endTransaction();
        }
        return publicUser(localId, fullName, email, username, remoteId);
    }

    synchronized void updateActivePassword(String password) throws GeneralSecurityException {
        String localId = activeLocalId();
        if (localId == null) {
            throw new IllegalStateException("No active learner account is available.");
        }
        byte[] salt = new byte[16];
        new SecureRandom().nextBytes(salt);
        ContentValues values = new ContentValues();
        values.put("salt", salt);
        values.put("verifier", derive(password, salt));
        values.put("password_cipher", encryptSecret(password));
        getWritableDatabase().update("accounts", values, "local_id=?", new String[]{localId});
    }

    synchronized JSONObject activeUser() throws JSONException {
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT local_id,remote_id,email,username,full_name FROM accounts WHERE active=1 LIMIT 1", null)) {
            if (!cursor.moveToFirst()) {
                return null;
            }
            return publicUser(cursor.getString(0), cursor.getString(4), cursor.getString(2),
                    cursor.getString(3), cursor.isNull(1) ? null : cursor.getString(1));
        }
    }

    synchronized String activePassword() throws GeneralSecurityException {
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT password_cipher FROM accounts WHERE active=1 LIMIT 1", null)) {
            return cursor.moveToFirst() && !cursor.isNull(0) ? decryptSecret(cursor.getString(0)) : null;
        }
    }

    synchronized boolean hasActiveAccount() {
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT 1 FROM accounts WHERE active=1 LIMIT 1", null)) {
            return cursor.moveToFirst();
        }
    }

    synchronized void clearActiveAccount() {
        getWritableDatabase().execSQL("UPDATE accounts SET active=0");
    }

    synchronized void cache(String path, JSONObject body) {
        String localId = activeLocalId();
        if (localId == null) {
            return;
        }
        ContentValues values = new ContentValues();
        values.put("local_id", localId);
        values.put("path", path);
        values.put("body", body.toString());
        values.put("saved_at", System.currentTimeMillis());
        getWritableDatabase().insertWithOnConflict("cache", null, values, SQLiteDatabase.CONFLICT_REPLACE);
    }

    synchronized JSONObject cached(String path) throws JSONException {
        String localId = activeLocalId();
        if (localId == null) {
            return null;
        }
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT body FROM cache WHERE local_id=? AND path=?", new String[]{localId, path})) {
            return cursor.moveToFirst() ? new JSONObject(cursor.getString(0)) : null;
        }
    }

    synchronized void saveAttempt(JSONObject attempt) throws JSONException {
        String localId = activeLocalId();
        if (localId == null) {
            throw new IllegalStateException("Sign in before saving a quiz attempt.");
        }
        ContentValues values = new ContentValues();
        values.put("local_id", localId);
        values.put("client_attempt_id", attempt.getString("client_attempt_id"));
        values.put("course_level", attempt.getInt("course_level"));
        values.put("payload", attempt.toString());
        values.put("status", "pending");
        getWritableDatabase().insertOrThrow("attempts", null, values);
    }

    synchronized JSONArray pendingAttempts() throws JSONException {
        JSONArray attempts = new JSONArray();
        String localId = activeLocalId();
        if (localId == null) {
            return attempts;
        }
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT payload FROM attempts WHERE local_id=? AND status='pending' ORDER BY rowid LIMIT 50",
                new String[]{localId})) {
            while (cursor.moveToNext()) {
                attempts.put(new JSONObject(cursor.getString(0)));
            }
        }
        return attempts;
    }

    synchronized void updateAttempt(String attemptId, String status, String message) {
        String localId = activeLocalId();
        if (localId == null) {
            return;
        }
        ContentValues values = new ContentValues();
        values.put("status", status);
        values.put("message", message);
        getWritableDatabase().update("attempts", values, "local_id=? AND client_attempt_id=?",
                new String[]{localId, attemptId});
    }

    synchronized int pendingCount() {
        String localId = activeLocalId();
        if (localId == null) {
            return 0;
        }
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT count(*) FROM attempts WHERE local_id=? AND status='pending'", new String[]{localId})) {
            return cursor.moveToFirst() ? cursor.getInt(0) : 0;
        }
    }

    synchronized int rejectedCount() {
        String localId = activeLocalId();
        if (localId == null) {
            return 0;
        }
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT count(*) FROM attempts WHERE local_id=? AND status='rejected'", new String[]{localId})) {
            return cursor.moveToFirst() ? cursor.getInt(0) : 0;
        }
    }

    synchronized String activeLocalId() {
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT local_id FROM accounts WHERE active=1 LIMIT 1", null)) {
            return cursor.moveToFirst() ? cursor.getString(0) : null;
        }
    }

    synchronized String activeRemoteId() {
        try (Cursor cursor = getReadableDatabase().rawQuery(
                "SELECT remote_id FROM accounts WHERE active=1 LIMIT 1", null)) {
            return cursor.moveToFirst() && !cursor.isNull(0) ? cursor.getString(0) : null;
        }
    }

    private Cursor findAccount(String email, String username) {
        return getReadableDatabase().rawQuery(
                "SELECT local_id FROM accounts WHERE email=? COLLATE NOCASE OR username=? COLLATE NOCASE LIMIT 1",
                new String[]{email, username});
    }

    private void activate(String localId) {
        SQLiteDatabase database = getWritableDatabase();
        database.beginTransaction();
        try {
            database.execSQL("UPDATE accounts SET active=0");
            database.execSQL("UPDATE accounts SET active=1 WHERE local_id=?", new Object[]{localId});
            database.setTransactionSuccessful();
        } finally {
            database.endTransaction();
        }
    }

    private JSONObject publicUser(String localId, String fullName, String email, String username, String remoteId)
            throws JSONException {
        JSONObject user = new JSONObject();
        user.put("id", remoteId == null ? localId : remoteId);
        user.put("local_id", localId);
        user.put("full_name", fullName);
        user.put("email", email);
        user.put("username", username);
        return user;
    }

    private static byte[] derive(String password, byte[] salt) throws GeneralSecurityException {
        PBEKeySpec spec = new PBEKeySpec(password.toCharArray(), salt, ITERATIONS, KEY_LENGTH);
        try {
            return SecretKeyFactory.getInstance("PBKDF2WithHmacSHA256").generateSecret(spec).getEncoded();
        } finally {
            spec.clearPassword();
        }
    }

    static String encryptSecret(String value) throws GeneralSecurityException {
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, keystoreKey());
        byte[] encrypted = cipher.doFinal(value.getBytes(StandardCharsets.UTF_8));
        byte[] iv = cipher.getIV();
        byte[] combined = new byte[iv.length + encrypted.length];
        System.arraycopy(iv, 0, combined, 0, iv.length);
        System.arraycopy(encrypted, 0, combined, iv.length, encrypted.length);
        return Base64.encodeToString(combined, Base64.NO_WRAP);
    }

    static String decryptSecret(String value) throws GeneralSecurityException {
        byte[] combined = Base64.decode(value, Base64.NO_WRAP);
        int ivLength = 12;
        byte[] iv = new byte[ivLength];
        byte[] encrypted = new byte[combined.length - ivLength];
        System.arraycopy(combined, 0, iv, 0, ivLength);
        System.arraycopy(combined, ivLength, encrypted, 0, encrypted.length);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, keystoreKey(), new GCMParameterSpec(128, iv));
        return new String(cipher.doFinal(encrypted), StandardCharsets.UTF_8);
    }

    private static SecretKey keystoreKey() throws GeneralSecurityException {
        try {
            KeyStore keyStore = KeyStore.getInstance("AndroidKeyStore");
            keyStore.load(null);
            if (keyStore.containsAlias(KEY_ALIAS)) {
                return (SecretKey) keyStore.getKey(KEY_ALIAS, null);
            }
            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
            generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setRandomizedEncryptionRequired(true)
                    .build());
            return generator.generateKey();
        } catch (java.io.IOException | java.security.cert.CertificateException | java.security.UnrecoverableKeyException exception) {
            throw new GeneralSecurityException("Could not access encrypted offline storage.", exception);
        }
    }
}
