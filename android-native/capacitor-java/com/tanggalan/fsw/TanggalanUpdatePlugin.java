package com.tanggalan.fsw;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.os.SystemClock;
import android.provider.Settings;

import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.FileProvider;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.tanggalan.fsw.widgets.WidgetPrefs;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Calendar;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Pembaruan otomatis Tanggalan: unduh APK rilis, verifikasi ukuran +
 * SHA-256 + package + tanda tangan, lalu buka installer Android.
 * TGL-052: Progres unduhan tampil di bilah notifikasi Android (IMPORTANCE_LOW,
 * senyap, di-throttle) dan tidak menutup layar di dalam aplikasi.
 *
 * Izin manifest yang dibutuhkan: android.permission.REQUEST_INSTALL_PACKAGES
 * dan android.permission.POST_NOTIFICATIONS (ditanam workflow CI).
 */
@CapacitorPlugin(name = "TanggalanUpdate")
public class TanggalanUpdatePlugin extends Plugin {

    private static final String UPDATE_CHANNEL_ID = "tanggalan_updates";
    private static final int UPDATE_NOTIF_ID = 41002;
    private static final long NOTIF_THROTTLE_MS = 350L;
    private static final Pattern VERSION_FROM_FILE_PATTERN =
            Pattern.compile("Tanggalan-([0-9]+\\.[0-9]+\\.[0-9]+(?:-[A-Za-z]+)?)\\.apk");

    private volatile int lastNotifPercent = -10;
    private volatile long lastNotifTimeMs = 0L;

    @PluginMethod
    public void getAppInfo(PluginCall call) {
        JSObject result = new JSObject();
        try {
            PackageInfo info = getContext().getPackageManager()
                    .getPackageInfo(getContext().getPackageName(), 0);
            result.put("versionName", info.versionName != null ? info.versionName : "");
            long code = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    ? info.getLongVersionCode()
                    : info.versionCode;
            result.put("versionCode", code);
        } catch (Exception e) {
            result.put("versionName", "");
            result.put("versionCode", 0);
        }
        result.put("canInstall", canInstallPackages());
        call.resolve(result);
    }

    /**
     * Kontras ikon status bar mengikuti tema web: tema terang memakai ikon
     * gelap agar terbaca, tema gelap memakai ikon terang.
     */
    @PluginMethod
    public void setStatusBarStyle(PluginCall call) {
        boolean darkIcons = Boolean.TRUE.equals(call.getBoolean("darkIcons", true));
        getActivity().runOnUiThread(() -> {
            WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(
                    getActivity().getWindow(), getActivity().getWindow().getDecorView());
            controller.setAppearanceLightStatusBars(darkIcons);
            controller.setAppearanceLightNavigationBars(darkIcons);
        });
        call.resolve();
    }

    /** Simpan opasitas latar widget (0..100) lalu segarkan semua widget home/lock screen. */
    @PluginMethod
    public void setWidgetOpacity(PluginCall call) {
        int opacity = call.getInt("opacity", WidgetPrefs.DEFAULT_OPACITY);
        WidgetPrefs.setOpacity(getContext(), opacity);
        JSObject result = new JSObject();
        result.put("opacity", WidgetPrefs.getOpacity(getContext()));
        call.resolve(result);
    }

    /** Sinkron data tema, warna palet ikon 1x1, Hijriah, Weton, libur/cuti/acara & penanda bulan ke widget native. */
    @PluginMethod
    public void syncWidgetData(PluginCall call) {
        String themePrimary = call.getString("themePrimary", null);
        String nextHolidayTitle = call.getString("nextHolidayTitle", null);
        String nextHolidayDate = call.getString("nextHolidayDate", null);
        String nextCutiTitle = call.getString("nextCutiTitle", null);
        String nextCutiDate = call.getString("nextCutiDate", null);
        String nextEventTitle = call.getString("nextEventTitle", null);
        String nextEventDate = call.getString("nextEventDate", null);
        String nextEventTime = call.getString("nextEventTime", null);
        String nextEventLocation = call.getString("nextEventLocation", null);
        String islamicNoteText = call.getString("islamicNoteText", null);
        String hijriText = call.getString("hijriText", null);
        String wetonText = call.getString("wetonText", null);
        Integer hijriOffset = call.getInt("hijriOffset");
        Boolean isDark = call.getBoolean("isDark");
        String iconPaletteCode = call.getString("iconPaletteCode", null);
        String surface = call.getString("surface", null);
        String primary = call.getString("primary", null);
        String primaryContainer = call.getString("primaryContainer", null);
        String dot1 = call.getString("dot1", null);
        String dot2 = call.getString("dot2", null);
        String dot3 = call.getString("dot3", null);
        String monthHolidaysCsv = call.getString("monthHolidaysCsv", null);
        String monthCutiCsv = call.getString("monthCutiCsv", null);
        String monthEventsCsv = call.getString("monthEventsCsv", null);
        String weekStart = call.getString("weekStart", null);
        String textScale = call.getString("textScale", null);
        String followingHolidayTitle = call.getString("followingHolidayTitle", null);
        String followingHolidayDate = call.getString("followingHolidayDate", null);
        String region = call.getString("region", null);
        WidgetPrefs.saveSyncDataExtended(
                getContext(),
                themePrimary,
                nextHolidayTitle,
                nextHolidayDate,
                nextCutiTitle,
                nextCutiDate,
                nextEventTitle,
                nextEventDate,
                nextEventTime,
                nextEventLocation,
                islamicNoteText,
                hijriText,
                wetonText,
                hijriOffset,
                isDark,
                iconPaletteCode,
                surface,
                primary,
                primaryContainer,
                dot1,
                dot2,
                dot3,
                monthHolidaysCsv,
                monthCutiCsv,
                monthEventsCsv,
                weekStart,
                textScale
        );
        if (followingHolidayTitle != null || followingHolidayDate != null || region != null) {
            WidgetPrefs.saveFollowingHoliday(getContext(), followingHolidayTitle, followingHolidayDate, region);
        }
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> DynamicDateIconManager.applyTaskDescription(getActivity()));
        }
        call.resolve();
    }

    /** Ambil aksi deep-link widget tertunda (open_today, open_date, open_editor) jika aplikasi dibuka dari widget. */
    @PluginMethod
    public void consumePendingWidgetAction(PluginCall call) {
        JSObject result = new JSObject();
        if (getActivity() instanceof MainActivity) {
            MainActivity act = (MainActivity) getActivity();
            String[] pending = act.consumePendingWidgetAction();
            if (pending != null) {
                result.put("action", pending[0]);
                result.put("date", pending[1]);
            }
        }
        call.resolve(result);
    }

    /**
     * TGL-054: Aktifkan alias gabungan .DayIcon_{code}_{today} dengan auto_monthly = false,
     * serta segarkan Widget Ikon 1x1.
     */
    @PluginMethod
    public void setLauncherIconPalette(PluginCall call) {
        String code = call.getString("code", "00");
        DynamicDateIconManager.setPaletteMode(getContext(), code);
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> DynamicDateIconManager.applyTaskDescription(getActivity()));
        }
        JSObject result = new JSObject();
        result.put("mode", DynamicDateIconManager.MODE_PALETTE);
        result.put("palette", DynamicDateIconManager.getEffectivePaletteCode(getContext()));
        result.put("autoMonthly", false);
        result.put("day", Calendar.getInstance().get(Calendar.DAY_OF_MONTH));
        call.resolve(result);
    }

    /** Aktifkan mode Nusantara otomatis bulanan (.DayIcon_{monthPalette}_{today}). */
    @PluginMethod
    public void setLauncherIconAutoMonthly(PluginCall call) {
        DynamicDateIconManager.setAutoMonthlyMode(getContext());
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> DynamicDateIconManager.applyTaskDescription(getActivity()));
        }
        JSObject result = new JSObject();
        result.put("mode", DynamicDateIconManager.MODE_AUTO);
        result.put("palette", DynamicDateIconManager.getEffectivePaletteCode(getContext()));
        result.put("autoMonthly", true);
        result.put("day", Calendar.getInstance().get(Calendar.DAY_OF_MONTH));
        call.resolve(result);
    }

    /** Alias kompatibilitas: aktifkan mode Nusantara otomatis bulanan + tanggal harian. */
    @PluginMethod
    public void setLauncherIconDaily(PluginCall call) {
        DynamicDateIconManager.setAutoMonthlyMode(getContext());
        if (getActivity() != null) {
            getActivity().runOnUiThread(() -> DynamicDateIconManager.applyTaskDescription(getActivity()));
        }
        JSObject result = new JSObject();
        result.put("mode", DynamicDateIconManager.MODE_AUTO);
        result.put("palette", DynamicDateIconManager.getEffectivePaletteCode(getContext()));
        result.put("autoMonthly", true);
        result.put("day", Calendar.getInstance().get(Calendar.DAY_OF_MONTH));
        call.resolve(result);
    }

    /** Baca mode ikon launcher dan palet yang sedang aktif di perangkat. */
    @PluginMethod
    public void getLauncherIconState(PluginCall call) {
        JSObject result = new JSObject();
        result.put("mode", DynamicDateIconManager.getIconMode(getContext()));
        result.put("palette", DynamicDateIconManager.getEffectivePaletteCode(getContext()));
        result.put("autoMonthly", DynamicDateIconManager.isAutoMonthly(getContext()));
        result.put("day", Calendar.getInstance().get(Calendar.DAY_OF_MONTH));
        call.resolve(result);
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url");
        String fileName = call.getString("fileName", "Tanggalan-update.apk");
        String expectedSha256 = call.getString("sha256");
        long expectedSize = call.getLong("size", 0L);
        String explicitVersion = call.getString("versionName", null);
        String displayVersion = resolveDisplayVersion(explicitVersion, fileName);

        if (url == null || url.isEmpty()) {
            call.reject("URL update kosong", "INVALID_URL");
            return;
        }
        if (!canInstallPackages()) {
            openInstallPermissionSettings();
            call.reject("Izin install belum diberikan", "INSTALL_PERMISSION");
            return;
        }
        new Thread(() -> {
            ensureUpdateChannel();
            lastNotifPercent = -10;
            lastNotifTimeMs = 0L;
            showProgressNotification(displayVersion, 0, true);
            try {
                File apk = downloadApk(url, fileName, expectedSha256, expectedSize, displayVersion);
                verifyApk(apk);
                showReadyNotification(displayVersion, apk);
                openInstaller(apk);
                JSObject result = new JSObject();
                result.put("status", "installer-opened");
                call.resolve(result);
            } catch (UpdateException e) {
                showFailedNotification(displayVersion);
                call.reject(e.getMessage(), e.code);
            } catch (Exception e) {
                showFailedNotification(displayVersion);
                call.reject("Update gagal: " + e.getMessage(), "UPDATE_FAILED");
            }
        }).start();
    }

    private String resolveDisplayVersion(String explicitVersion, String fileName) {
        if (explicitVersion != null && !explicitVersion.trim().isEmpty()) {
            return explicitVersion.trim().replaceFirst("^v", "");
        }
        if (fileName != null) {
            Matcher m = VERSION_FROM_FILE_PATTERN.matcher(fileName);
            if (m.find()) return m.group(1);
        }
        return "terbaru";
    }

    private boolean canPostNotifications() {
        Context ctx = getContext();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ActivityCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS)
                    != PackageManager.PERMISSION_GRANTED) {
                return false;
            }
        }
        return NotificationManagerCompat.from(ctx).areNotificationsEnabled();
    }

    private void ensureUpdateChannel() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = (NotificationManager) getContext()
                .getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        NotificationChannel existing = nm.getNotificationChannel(UPDATE_CHANNEL_ID);
        if (existing != null) return;
        NotificationChannel channel = new NotificationChannel(
                UPDATE_CHANNEL_ID,
                "Pembaruan Aplikasi",
                NotificationManager.IMPORTANCE_LOW
        );
        channel.setDescription("Progres unduhan pembaruan Tanggalan");
        channel.enableVibration(false);
        channel.enableLights(false);
        channel.setSound(null, null);
        channel.setShowBadge(false);
        nm.createNotificationChannel(channel);
    }

    private void showProgressNotification(String versionName, int percent, boolean force) {
        if (!canPostNotifications()) return;
        int clamped = Math.max(0, Math.min(100, percent));
        long now = SystemClock.elapsedRealtime();
        boolean enoughDelta = clamped >= lastNotifPercent + 2 || clamped == 0 || clamped == 100;
        boolean enoughTime = (now - lastNotifTimeMs) >= NOTIF_THROTTLE_MS;
        if (!force && !enoughDelta && !enoughTime) return;
        if (!force && clamped == lastNotifPercent) return;

        lastNotifPercent = clamped;
        lastNotifTimeMs = now;

        NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), UPDATE_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_download)
                .setContentTitle("Tanggalan v" + versionName)
                .setContentText("Mengunduh · " + clamped + "%")
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setProgress(100, clamped, false);

        try {
            NotificationManagerCompat.from(getContext()).notify(UPDATE_NOTIF_ID, builder.build());
        } catch (SecurityException ignored) {
            // Permission revoked mid-download; continue silently.
        }
    }

    private void showReadyNotification(String versionName, File apk) {
        if (!canPostNotifications()) return;
        Intent installIntent = buildInstallIntent(apk);
        PendingIntent pendingIntent = PendingIntent.getActivity(
                getContext(),
                UPDATE_NOTIF_ID,
                installIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), UPDATE_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_sys_download_done)
                .setContentTitle("Tanggalan v" + versionName)
                .setContentText("Siap dipasang · Ketuk untuk instal")
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(false)
                .setAutoCancel(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setProgress(0, 0, false)
                .setContentIntent(pendingIntent);

        try {
            NotificationManagerCompat.from(getContext()).notify(UPDATE_NOTIF_ID, builder.build());
        } catch (SecurityException ignored) {
            // Installer still opens automatically.
        }
    }

    private void showFailedNotification(String versionName) {
        if (!canPostNotifications()) return;
        NotificationCompat.Builder builder = new NotificationCompat.Builder(getContext(), UPDATE_CHANNEL_ID)
                .setSmallIcon(android.R.drawable.stat_notify_error)
                .setContentTitle("Tanggalan v" + versionName)
                .setContentText("Unduhan gagal · Coba lagi")
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(false)
                .setAutoCancel(true)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setProgress(0, 0, false);

        try {
            NotificationManagerCompat.from(getContext()).notify(UPDATE_NOTIF_ID, builder.build());
        } catch (SecurityException ignored) {
            // Safe no-op.
        }
    }

    private boolean canInstallPackages() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    private void openInstallPermissionSettings() {
        Intent intent = new Intent(
                Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                Uri.parse("package:" + getContext().getPackageName()));
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
    }

    private File downloadApk(
            String url,
            String fileName,
            String expectedSha256,
            long expectedSize,
            String displayVersion
    ) throws Exception {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.exists() && !dir.mkdirs()) {
            throw new UpdateException("Folder update tidak bisa dibuat", "DOWNLOAD_FAILED");
        }
        String safeName = fileName.replaceAll("[^A-Za-z0-9._-]", "_");
        File target = new File(dir, safeName);
        if (target.isFile() && isValidDownload(target, expectedSha256, expectedSize)) {
            showProgressNotification(displayVersion, 100, true);
            notifyProgress(100);
            return target;
        }

        File tmp = new File(dir, safeName + ".part");
        HttpURLConnection conn = (HttpURLConnection) new URL(url).openConnection();
        conn.setInstanceFollowRedirects(true);
        conn.setConnectTimeout(30000);
        conn.setReadTimeout(60000);
        conn.setRequestProperty("User-Agent", "Tanggalan-Updater");
        int status = conn.getResponseCode();
        if (status < 200 || status >= 300) {
            throw new UpdateException("Unduhan gagal (HTTP " + status + ")", "DOWNLOAD_FAILED");
        }
        long total = conn.getContentLengthLong();
        if (total <= 0) total = expectedSize;
        long downloaded = 0;
        int lastProgress = -1;
        try (InputStream in = conn.getInputStream();
             FileOutputStream out = new FileOutputStream(tmp)) {
            byte[] buffer = new byte[64 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) {
                out.write(buffer, 0, read);
                downloaded += read;
                if (total > 0) {
                    int progress = (int) Math.min(99, downloaded * 100 / total);
                    if (progress != lastProgress) {
                        lastProgress = progress;
                        showProgressNotification(displayVersion, progress, false);
                        notifyProgress(progress);
                    }
                }
            }
        } finally {
            conn.disconnect();
        }
        if (!isValidDownload(tmp, expectedSha256, expectedSize)) {
            //noinspection ResultOfMethodCallIgnored
            tmp.delete();
            throw new UpdateException("Berkas update tidak valid (ukuran/hash tidak cocok)", "INVALID_APK");
        }
        if (target.exists() && !target.delete()) {
            throw new UpdateException("Berkas update lama tidak bisa diganti", "DOWNLOAD_FAILED");
        }
        if (!tmp.renameTo(target)) {
            throw new UpdateException("Berkas update tidak bisa disiapkan", "DOWNLOAD_FAILED");
        }
        showProgressNotification(displayVersion, 100, true);
        notifyProgress(100);
        return target;
    }

    private boolean isValidDownload(File file, String expectedSha256, long expectedSize) {
        if (!file.isFile() || file.length() <= 0) return false;
        if (expectedSize > 0 && file.length() != expectedSize) return false;
        if (expectedSha256 != null && !expectedSha256.isEmpty()) {
            try {
                return expectedSha256.equalsIgnoreCase(sha256Hex(file));
            } catch (Exception e) {
                return false;
            }
        }
        return true;
    }

    private String sha256Hex(File file) throws Exception {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[64 * 1024];
            int read;
            while ((read = in.read(buffer)) != -1) {
                digest.update(buffer, 0, read);
            }
        }
        StringBuilder sb = new StringBuilder();
        for (byte b : digest.digest()) {
            sb.append(String.format("%02x", b));
        }
        return sb.toString();
    }

    private void verifyApk(File apk) throws Exception {
        PackageManager pm = getContext().getPackageManager();
        int flags = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? PackageManager.GET_SIGNING_CERTIFICATES
                : PackageManager.GET_SIGNATURES;
        PackageInfo archive = pm.getPackageArchiveInfo(apk.getAbsolutePath(), flags);
        if (archive == null) {
            throw new UpdateException("APK update tidak bisa dibaca Android", "INVALID_APK");
        }
        if (!getContext().getPackageName().equals(archive.packageName)) {
            throw new UpdateException("APK update bukan paket Tanggalan", "INVALID_APK");
        }
        PackageInfo installed = pm.getPackageInfo(getContext().getPackageName(), flags);
        long installedCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? installed.getLongVersionCode() : installed.versionCode;
        long archiveCode = Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                ? archive.getLongVersionCode() : archive.versionCode;
        if (archiveCode <= installedCode) {
            throw new UpdateException("APK update bukan versi lebih baru", "INVALID_APK");
        }
        byte[] installedCert = firstCert(installed);
        byte[] archiveCert = firstCert(archive);
        if (installedCert != null && archiveCert != null
                && !Arrays.equals(installedCert, archiveCert)) {
            throw new UpdateException(
                    "Tanda tangan APK update berbeda dari versi terpasang",
                    "SIGNATURE_MISMATCH");
        }
    }

    private byte[] firstCert(PackageInfo info) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P
                    && info.signingInfo != null
                    && info.signingInfo.getApkContentsSigners().length > 0) {
                return info.signingInfo.getApkContentsSigners()[0].toByteArray();
            }
            if (info.signatures != null && info.signatures.length > 0) {
                Signature sig = info.signatures[0];
                return sig.toByteArray();
            }
        } catch (Exception ignored) {
            // Bila sertifikat tidak terbaca, installer Android tetap penjaga terakhir.
        }
        return null;
    }

    private Intent buildInstallIntent(File apk) {
        Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apk);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_ACTIVITY_NEW_TASK);
        return intent;
    }

    private void openInstaller(File apk) {
        getContext().startActivity(buildInstallIntent(apk));
    }

    private void notifyProgress(int progress) {
        JSObject data = new JSObject();
        data.put("progress", progress);
        notifyListeners("downloadProgress", data);
    }

    private static class UpdateException extends Exception {
        final String code;

        UpdateException(String message, String code) {
            super(message);
            this.code = code;
        }
    }
}
