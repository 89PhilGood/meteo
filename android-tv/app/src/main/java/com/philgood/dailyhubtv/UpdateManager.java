package com.philgood.dailyhubtv;

import android.app.Activity;
import android.annotation.SuppressLint;
import android.app.AlertDialog;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.database.Cursor;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class UpdateManager {
    private static final String RELEASE_API =
            "https://api.github.com/repos/89PhilGood/meteo/releases/latest";
    private static final String RELEASE_ASSET_PREFIX =
            "https://github.com/89PhilGood/meteo/releases/download/";
    private static final String APK_ASSET_NAME = "DailyHub-Android.apk";
    private static final String APK_MIME = "application/vnd.android.package-archive";
    private static final long CHECK_INTERVAL_MS = 6L * 60L * 60L * 1000L;
    private static final String LAST_CHECK_KEY = "last_successful_check_v2";

    private final Activity activity;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private final ExecutorService networkExecutor = Executors.newSingleThreadExecutor();
    private final DownloadManager downloadManager;
    private final android.content.SharedPreferences preferences;
    private long downloadId = -1L;
    private Uri pendingInstallUri;
    private boolean receiverRegistered;
    private boolean destroyed;
    private boolean verificationInProgress;
    private boolean waitingForInstallPermission;
    private Uri verifyingUri;
    private String pendingDigest = "";

    private final Runnable dailyCheck = new Runnable() {
        @Override public void run() {
            if (destroyed) return;
            checkForUpdates();
            mainHandler.postDelayed(this, CHECK_INTERVAL_MS);
        }
    };

    private final BroadcastReceiver downloadReceiver = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            long completedId = intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1L);
            if (completedId != downloadId || downloadManager == null) return;

            DownloadManager.Query query = new DownloadManager.Query().setFilterById(completedId);
            try (Cursor cursor = downloadManager.query(query)) {
                if (cursor == null || !cursor.moveToFirst()) {
                    showToast("Не удалось проверить загруженное обновление");
                    return;
                }
                int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                if (status == DownloadManager.STATUS_SUCCESSFUL) {
                    Uri downloaded = downloadManager.getUriForDownloadedFile(completedId);
                    if (downloaded != null) verifyDownloadedUpdate(downloaded, true);
                    else showToast("Файл обновления не найден");
                } else {
                    int reason = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_REASON));
                    showToast("Не удалось загрузить обновление. Код: " + reason);
                }
            } catch (Exception error) {
                showToast("Ошибка загрузки обновления");
            }
        }
    };

    public UpdateManager(Activity activity) {
        this.activity = activity;
        this.downloadManager = (DownloadManager) activity.getSystemService(Context.DOWNLOAD_SERVICE);
        this.preferences = activity.getSharedPreferences("dailyhub_updates", Context.MODE_PRIVATE);
        this.downloadId = preferences.getLong("download_id", -1L);
        this.pendingDigest = preferences.getString("download_sha256", "");
    }

    @SuppressLint("UnspecifiedRegisterReceiverFlag")
    public void start() {
        if (destroyed) return;
        IntentFilter filter = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
        if (Build.VERSION.SDK_INT >= 33) {
            activity.registerReceiver(downloadReceiver, filter, Context.RECEIVER_EXPORTED);
        } else {
            activity.registerReceiver(downloadReceiver, filter);
        }
        receiverRegistered = true;
        checkForUpdates();
        mainHandler.postDelayed(dailyCheck, CHECK_INTERVAL_MS);
    }

    public void onResume() {
        if (destroyed) return;
        if (pendingInstallUri == null && downloadId >= 0L && downloadManager != null) {
            DownloadManager.Query query = new DownloadManager.Query().setFilterById(downloadId);
            try (Cursor cursor = downloadManager.query(query)) {
                if (cursor != null && cursor.moveToFirst()) {
                    int status = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                    if (status == DownloadManager.STATUS_SUCCESSFUL) {
                        Uri downloaded = downloadManager.getUriForDownloadedFile(downloadId);
                        if (downloaded != null) verifyDownloadedUpdate(downloaded, false);
                    } else if (status == DownloadManager.STATUS_FAILED) {
                        downloadId = -1L;
                        preferences.edit().remove("download_id").remove("download_sha256").apply();
                        pendingDigest = "";
                        showToast("Не удалось загрузить обновление");
                    }
                }
            } catch (Exception ignored) {
                // A transient DownloadManager query failure must not interrupt the dashboard.
            }
        }
        if (pendingInstallUri != null) {
            if (waitingForInstallPermission) {
                waitingForInstallPermission = false;
                if (Build.VERSION.SDK_INT < 26 || activity.getPackageManager().canRequestPackageInstalls()) {
                    installPendingUpdate(false);
                } else {
                    promptForInstallPermission();
                }
            } else {
                installPendingUpdate(false);
            }
        }
    }

    private void checkForUpdates() {
        if (destroyed) return;
        long lastCheck = preferences.getLong(LAST_CHECK_KEY, 0L);
        long now = System.currentTimeMillis();
        if (!UpdateCheckPolicy.shouldCheckNow(lastCheck, now, CHECK_INTERVAL_MS)) return;
        networkExecutor.execute(() -> {
            HttpURLConnection connection = null;
            try {
                long previousCheck = preferences.getLong(LAST_CHECK_KEY, 0L);
                long checkNow = System.currentTimeMillis();
                if (!UpdateCheckPolicy.shouldCheckNow(previousCheck, checkNow, CHECK_INTERVAL_MS)) return;
                connection = (HttpURLConnection) new URL(RELEASE_API).openConnection();
                connection.setRequestMethod("GET");
                connection.setConnectTimeout(8000);
                connection.setReadTimeout(8000);
                connection.setRequestProperty("Accept", "application/vnd.github+json");
                connection.setRequestProperty("User-Agent", "DailyHub-Android");
                connection.setRequestProperty("Cache-Control", "no-cache");
                if (connection.getResponseCode() != HttpURLConnection.HTTP_OK) return;

                StringBuilder response = new StringBuilder();
                try (InputStream stream = connection.getInputStream();
                     BufferedReader reader = new BufferedReader(new InputStreamReader(stream, "UTF-8"))) {
                    String line;
                    while ((line = reader.readLine()) != null) response.append(line);
                }

                JSONObject release = new JSONObject(response.toString());
                String tag = release.optString("tag_name", "");
                String currentVersion = activity.getPackageManager()
                        .getPackageInfo(activity.getPackageName(), 0).versionName;
                JSONObject apkAsset = findApkAsset(release.optJSONArray("assets"));
                String assetUrl = apkAsset == null ? "" : apkAsset.optString("browser_download_url", "");
                String digest = apkAsset == null ? "" : apkAsset.optString("digest", "");

                // Only throttle after GitHub returned a complete, usable release record.
                // A malformed/partial response must be retried on the next app launch.
                if (tag.isEmpty() || !assetUrl.startsWith(RELEASE_ASSET_PREFIX)
                        || !ApkIntegrity.isValidSha256Digest(digest)) return;

                preferences.edit().putLong(LAST_CHECK_KEY, System.currentTimeMillis()).apply();

                if (compareVersions(tag, currentVersion) > 0) {
                    String version = tag.replaceFirst("^[vV]", "");
                    mainHandler.post(() -> offerUpdate(version, assetUrl, digest));
                }
            } catch (Exception ignored) {
                // Update checks are optional and must never interrupt dashboard startup.
            } finally {
                if (connection != null) connection.disconnect();
            }
        });
    }

    private JSONObject findApkAsset(JSONArray assets) {
        if (assets == null) return null;
        for (int i = 0; i < assets.length(); i++) {
            JSONObject asset = assets.optJSONObject(i);
            if (asset != null && APK_ASSET_NAME.equals(asset.optString("name"))) return asset;
        }
        return null;
    }

    private static int compareVersions(String remote, String local) {
        String[] a = remote.replaceFirst("^[vV]", "").split("\\.");
        String[] b = (local == null ? "0" : local).replaceFirst("^[vV]", "").split("\\.");
        int count = Math.max(a.length, b.length);
        for (int i = 0; i < count; i++) {
            int av = i < a.length ? versionPart(a[i]) : 0;
            int bv = i < b.length ? versionPart(b[i]) : 0;
            if (av != bv) return Integer.compare(av, bv);
        }
        return 0;
    }

    private static int versionPart(String value) {
        String digits = value.replaceAll("[^0-9].*$", "");
        try { return Integer.parseInt(digits); }
        catch (Exception ignored) { return 0; }
    }

    private void offerUpdate(String version, String url, String digest) {
        if (destroyed || activity.isFinishing() || activity.isDestroyed()) return;
        new AlertDialog.Builder(activity)
                .setTitle("Доступна новая версия DailyHub")
                .setMessage("Версия " + version + ". Скачать и установить обновление?")
                .setNegativeButton("Позже", (dialog, which) -> dialog.dismiss())
                .setPositiveButton("Обновить", (dialog, which) -> downloadUpdate(version, url, digest))
                .show();
    }

    private void downloadUpdate(String version, String url, String digest) {
        try {
            if (downloadManager == null) throw new IllegalStateException("Download service unavailable");
            DownloadManager.Request request = new DownloadManager.Request(Uri.parse(url));
            request.setTitle("DailyHub " + version);
            request.setDescription("Загрузка обновления приложения");
            request.setMimeType(APK_MIME);
            request.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            request.setDestinationInExternalFilesDir(activity, Environment.DIRECTORY_DOWNLOADS,
                    "dailyhub-update-" + version + ".apk");
            if (!ApkIntegrity.isValidSha256Digest(digest)) {
                throw new IllegalArgumentException("Missing or invalid APK SHA-256 digest");
            }
            downloadId = downloadManager.enqueue(request);
            pendingDigest = digest;
            preferences.edit().putLong("download_id", downloadId)
                    .putString("download_sha256", digest).apply();
            showToast("Обновление загружается");
        } catch (Exception error) {
            showToast("Не удалось начать загрузку обновления");
        }
    }

    private void verifyDownloadedUpdate(Uri uri, boolean openSettingsIfNeeded) {
        if (uri == null || destroyed || verificationInProgress || uri.equals(verifyingUri)) return;
        if (!ApkIntegrity.isValidSha256Digest(pendingDigest)) {
            showToast("Обновление отклонено: отсутствует контрольная сумма");
            clearPendingDownload();
            return;
        }
        verificationInProgress = true;
        verifyingUri = uri;
        String expected = pendingDigest;
        networkExecutor.execute(() -> {
            boolean valid = false;
            try (InputStream stream = activity.getContentResolver().openInputStream(uri)) {
                valid = ApkIntegrity.matchesSha256(stream, expected);
            } catch (Exception ignored) {
                // A missing or unreadable APK must never be passed to the package installer.
            }
            final boolean verified = valid;
            mainHandler.post(() -> {
                verificationInProgress = false;
                verifyingUri = null;
                if (destroyed) return;
                if (!verified) {
                    clearPendingDownload();
                    showToast("Обновление повреждено или не прошло проверку SHA-256");
                    return;
                }
                pendingInstallUri = uri;
                installPendingUpdate(openSettingsIfNeeded);
            });
        });
    }

    private void clearPendingDownload() {
        pendingInstallUri = null;
        pendingDigest = "";
        downloadId = -1L;
        preferences.edit().remove("download_id").remove("download_sha256").apply();
    }

    private void installPendingUpdate(boolean openSettingsIfNeeded) {
        if (pendingInstallUri == null || destroyed) return;
        if (Build.VERSION.SDK_INT >= 26 && !activity.getPackageManager().canRequestPackageInstalls()) {
            Intent settingsIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:" + activity.getPackageName()));
            if (openSettingsIfNeeded) {
                try {
                    waitingForInstallPermission = true;
                    activity.startActivity(settingsIntent);
                } catch (Exception error) {
                    waitingForInstallPermission = false;
                    showToast("Откройте настройки установки неизвестных приложений");
                }
            } else {
                promptForInstallPermission();
            }
            return;
        }

        try {
            Intent installIntent = new Intent(Intent.ACTION_VIEW);
            installIntent.setDataAndType(pendingInstallUri, APK_MIME);
            installIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            activity.startActivity(installIntent);
            clearPendingDownload();
        } catch (Exception error) {
            showToast("Не удалось открыть установщик Android");
        }
    }

    private void promptForInstallPermission() {
        if (destroyed || activity.isFinishing() || activity.isDestroyed()) return;
        Intent settingsIntent = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + activity.getPackageName()));
        new AlertDialog.Builder(activity)
                .setTitle("Нужно разрешить установку")
                .setMessage("Разрешите DailyHub устанавливать обновления в настройках Android.")
                .setNegativeButton("Позже", (dialog, which) -> dialog.dismiss())
                .setPositiveButton("Настройки", (dialog, which) -> {
                    try {
                        waitingForInstallPermission = true;
                        activity.startActivity(settingsIntent);
                    } catch (Exception error) {
                        waitingForInstallPermission = false;
                        showToast("Не удалось открыть настройки установки");
                    }
                })
                .show();
    }

    private void showToast(String message) {
        mainHandler.post(() -> {
            if (!destroyed && !activity.isFinishing()) {
                Toast.makeText(activity, message, Toast.LENGTH_LONG).show();
            }
        });
    }

    public void destroy() {
        destroyed = true;
        mainHandler.removeCallbacks(dailyCheck);
        networkExecutor.shutdownNow();
        if (receiverRegistered) {
            try { activity.unregisterReceiver(downloadReceiver); }
            catch (Exception ignored) { }
            receiverRegistered = false;
        }
    }
}
