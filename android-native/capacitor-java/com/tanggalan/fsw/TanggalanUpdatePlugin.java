package com.tanggalan.fsw;

import android.content.Intent;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.content.pm.Signature;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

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

/**
 * Pembaruan otomatis Tanggalan: unduh APK rilis, verifikasi ukuran +
 * SHA-256 + package + tanda tangan, lalu buka installer Android.
 * Tidak ada tombol download/install di UI; alur dipicu otomatis dari web
 * saat aplikasi dibuka. Konfirmasi install tetap milik Android.
 *
 * Izin manifest yang dibutuhkan: android.permission.REQUEST_INSTALL_PACKAGES
 * (ditanam workflow CI ke AndroidManifest hasil generate Capacitor).
 * FileProvider memakai provider bawaan Capacitor
 * (authority "<package>.fileprovider", cache-path ".").
 */
@CapacitorPlugin(name = "TanggalanUpdate")
public class TanggalanUpdatePlugin extends Plugin {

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
     * gelap agar terbaca, tema gelap memakai ikon terang. Plugin StatusBar
     * Capacitor tidak terpasang, jadi diatur dari plugin ini.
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

    /** Simpan opasitas latar widget (0..100) lalu segarkan kedua widget home/lock screen. */
    @PluginMethod
    public void setWidgetOpacity(PluginCall call) {
        int opacity = call.getInt("opacity", WidgetPrefs.DEFAULT_OPACITY);
        WidgetPrefs.setOpacity(getContext(), opacity);
        JSObject result = new JSObject();
        result.put("opacity", WidgetPrefs.getOpacity(getContext()));
        call.resolve(result);
    }

    /** Sinkron data tema, tanggal Hijriah, Weton, libur/acara terdekat ke widget native. */
    @PluginMethod
    public void syncWidgetData(PluginCall call) {
        String themePrimary = call.getString("themePrimary", null);
        String nextHolidayTitle = call.getString("nextHolidayTitle", null);
        String nextHolidayDate = call.getString("nextHolidayDate", null);
        String nextEventTitle = call.getString("nextEventTitle", null);
        String nextEventDate = call.getString("nextEventDate", null);
        String hijriText = call.getString("hijriText", null);
        String wetonText = call.getString("wetonText", null);
        Boolean isDark = call.hasOption("isDark") ? call.getBoolean("isDark", false) : null;
        WidgetPrefs.saveSyncData(
                getContext(),
                themePrimary,
                nextHolidayTitle,
                nextHolidayDate,
                nextEventTitle,
                nextEventDate,
                hijriText,
                wetonText,
                isDark
        );
        call.resolve();
    }

    /** Aktifkan mode ikon palet (.LauncherIcon00..13) dan simpan pilihan agar tidak tertimpa. */
    @PluginMethod
    public void setLauncherIconPalette(PluginCall call) {
        String code = call.getString("code", "00");
        DynamicDateIconManager.setPaletteMode(getContext(), code);
        JSObject result = new JSObject();
        result.put("mode", DynamicDateIconManager.MODE_PALETTE);
        result.put("palette", DynamicDateIconManager.normalizePaletteCode(code));
        call.resolve(result);
    }

    /** Aktifkan mode ikon tanggal otomatis harian (.DayIcon01..31). */
    @PluginMethod
    public void setLauncherIconDaily(PluginCall call) {
        DynamicDateIconManager.setDailyMode(getContext());
        JSObject result = new JSObject();
        result.put("mode", DynamicDateIconManager.MODE_DAILY);
        result.put("day", Calendar.getInstance().get(Calendar.DAY_OF_MONTH));
        call.resolve(result);
    }

    /** Baca mode ikon launcher yang sedang aktif di perangkat. */
    @PluginMethod
    public void getLauncherIconState(PluginCall call) {
        JSObject result = new JSObject();
        result.put("mode", DynamicDateIconManager.getIconMode(getContext()));
        result.put("palette", DynamicDateIconManager.getIconPalette(getContext()));
        result.put("day", Calendar.getInstance().get(Calendar.DAY_OF_MONTH));
        call.resolve(result);
    }

    @PluginMethod
    public void downloadAndInstall(PluginCall call) {
        String url = call.getString("url");
        String fileName = call.getString("fileName", "Tanggalan-update.apk");
        String expectedSha256 = call.getString("sha256");
        long expectedSize = call.getLong("size", 0L);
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
            try {
                File apk = downloadApk(url, fileName, expectedSha256, expectedSize);
                verifyApk(apk);
                openInstaller(apk);
                JSObject result = new JSObject();
                result.put("status", "installer-opened");
                call.resolve(result);
            } catch (UpdateException e) {
                call.reject(e.getMessage(), e.code);
            } catch (Exception e) {
                call.reject("Update gagal: " + e.getMessage(), "UPDATE_FAILED");
            }
        }).start();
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

    private File downloadApk(String url, String fileName, String expectedSha256, long expectedSize)
            throws Exception {
        File dir = new File(getContext().getCacheDir(), "updates");
        if (!dir.exists() && !dir.mkdirs()) {
            throw new UpdateException("Folder update tidak bisa dibuat", "DOWNLOAD_FAILED");
        }
        String safeName = fileName.replaceAll("[^A-Za-z0-9._-]", "_");
        File target = new File(dir, safeName);
        // Pakai ulang unduhan sebelumnya bila ukuran + hash cocok (mis. installer
        // ditunda sesi lalu, pembukaan berikutnya tidak unduh ulang).
        if (target.isFile() && isValidDownload(target, expectedSha256, expectedSize)) {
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

    private void openInstaller(File apk) {
        Uri uri = FileProvider.getUriForFile(
                getContext(),
                getContext().getPackageName() + ".fileprovider",
                apk);
        Intent intent = new Intent(Intent.ACTION_VIEW);
        intent.setDataAndType(uri, "application/vnd.android.package-archive");
        intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION
                | Intent.FLAG_ACTIVITY_NEW_TASK);
        getContext().startActivity(intent);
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
