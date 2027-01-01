package com.tanggalan.fsw;

import android.Manifest;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract;
import android.provider.Settings;

import androidx.core.content.ContextCompat;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

import org.json.JSONObject;

import java.util.HashSet;
import java.util.Set;
import java.util.TimeZone;

/**
 * Sinkron kalender perangkat (poin 2): baca/tulis CalendarContract Android
 * lewat izin runtime READ_CALENDAR + WRITE_CALENDAR.
 *
 * Izin manifest yang dibutuhkan (ditanam workflow CI/AI Studio ke
 * AndroidManifest hasil generate Capacitor, sama seperti
 * REQUEST_INSTALL_PACKAGES):
 *   android.permission.READ_CALENDAR
 *   android.permission.WRITE_CALENDAR
 * Tanpa dua baris itu izin tidak akan pernah diberikan Android dan plugin
 * ini jujur menolak dengan kode PERMISSION_DENIED.
 *
 * Semua keputusan dedupe/konflik ada di sisi web (src/lib/deviceSync.ts)
 * memakai uid/source/externalId dari fondasi data; plugin ini hanya
 * jembatan baca/tulis. Kalender hanya-baca (access level di bawah
 * CONTRIBUTOR) tidak pernah ditulis/dihapus dari sini.
 */
@CapacitorPlugin(
        name = "TanggalanCalendar",
        permissions = {
                @Permission(
                        strings = {
                                Manifest.permission.READ_CALENDAR,
                                Manifest.permission.WRITE_CALENDAR
                        },
                        alias = "calendar"
                )
        }
)
public class TanggalanCalendarPlugin extends Plugin {

    /** CAL_ACCESS_CONTRIBUTOR: di bawah ini kalender hanya bisa dibaca. */
    private static final int ACCESS_CONTRIBUTOR = 500;
    private static final int MAX_EVENTS = 5000;

    private boolean hasCalendarPermission() {
        return ContextCompat.checkSelfPermission(getContext(), Manifest.permission.READ_CALENDAR)
                == PackageManager.PERMISSION_GRANTED
                && ContextCompat.checkSelfPermission(getContext(), Manifest.permission.WRITE_CALENDAR)
                == PackageManager.PERMISSION_GRANTED;
    }

    private boolean rejectIfNoPermission(PluginCall call) {
        if (hasCalendarPermission()) return false;
        call.reject(
                "Izin kalender belum diberikan. Izinkan akses kalender untuk Tanggalan di pengaturan Android.",
                "PERMISSION_DENIED"
        );
        return true;
    }

    /** Buka halaman info aplikasi di pengaturan Android (untuk izin yang ditolak permanen). */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS);
            intent.setData(Uri.parse("package:" + getContext().getPackageName()));
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            call.reject("Tidak bisa membuka pengaturan aplikasi.", "SETTINGS_FAILED", e);
        }
    }

    /** Daftar kalender perangkat: nama, akun, warna, utama, bisa-ditulis. */
    @PluginMethod
    public void listCalendars(PluginCall call) {
        if (rejectIfNoPermission(call)) return;
        String[] projection = {
                CalendarContract.Calendars._ID,
                CalendarContract.Calendars.CALENDAR_DISPLAY_NAME,
                CalendarContract.Calendars.ACCOUNT_NAME,
                CalendarContract.Calendars.ACCOUNT_TYPE,
                CalendarContract.Calendars.CALENDAR_COLOR,
                CalendarContract.Calendars.IS_PRIMARY,
                CalendarContract.Calendars.VISIBLE,
                CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL,
                CalendarContract.Calendars.SYNC_EVENTS
        };
        JSArray calendars = new JSArray();
        try (Cursor cursor = getContext().getContentResolver().query(
                CalendarContract.Calendars.CONTENT_URI, projection, null, null,
                CalendarContract.Calendars.IS_PRIMARY + " DESC, "
                        + CalendarContract.Calendars.CALENDAR_DISPLAY_NAME + " ASC")) {
            if (cursor != null) {
                while (cursor.moveToNext()) {
                    JSObject cal = new JSObject();
                    long id = cursor.getLong(0);
                    int access = cursor.isNull(7) ? 0 : cursor.getInt(7);
                    cal.put("id", String.valueOf(id));
                    cal.put("name", nullToEmpty(cursor.getString(1)));
                    cal.put("accountName", nullToEmpty(cursor.getString(2)));
                    cal.put("accountType", nullToEmpty(cursor.getString(3)));
                    cal.put("color", cursor.isNull(4) ? 0 : cursor.getInt(4));
                    cal.put("primary", !cursor.isNull(5) && cursor.getInt(5) == 1);
                    cal.put("visible", cursor.isNull(6) || cursor.getInt(6) == 1);
                    cal.put("accessLevel", access);
                    cal.put("writable", access >= ACCESS_CONTRIBUTOR);
                    cal.put("syncEvents", cursor.isNull(8) || cursor.getInt(8) == 1);
                    calendars.put(cal);
                }
            }
        } catch (SecurityException e) {
            call.reject("Izin kalender ditolak Android.", "PERMISSION_DENIED", e);
            return;
        } catch (Exception e) {
            call.reject("Gagal membaca daftar kalender perangkat.", "LIST_CALENDARS_FAILED", e);
            return;
        }
        JSObject result = new JSObject();
        result.put("calendars", calendars);
        call.resolve(result);
    }

    /**
     * Acara dari kalender terpilih (maks {@link #MAX_EVENTS}). Acara berulang
     * dikembalikan sebagai satu baris induk + RRULE/EXDATE, bukan hasil
     * ekspansi, supaya dedupe di web stabil.
     */
    @PluginMethod
    public void listEvents(PluginCall call) {
        if (rejectIfNoPermission(call)) return;
        JSArray idsArray = call.getArray("calendarIds");
        Set<String> wanted = new HashSet<>();
        if (idsArray != null) {
            try {
                for (Object item : idsArray.toList()) {
                    if (item != null) wanted.add(String.valueOf(item));
                }
            } catch (Exception ignored) {
                // Daftar tidak terbaca = tidak ada kalender dipilih.
            }
        }
        JSArray events = new JSArray();
        if (wanted.isEmpty()) {
            JSObject empty = new JSObject();
            empty.put("events", events);
            call.resolve(empty);
            return;
        }
        String[] projection = {
                CalendarContract.Events._ID,
                CalendarContract.Events.CALENDAR_ID,
                CalendarContract.Events.TITLE,
                CalendarContract.Events.DESCRIPTION,
                CalendarContract.Events.EVENT_LOCATION,
                CalendarContract.Events.DTSTART,
                CalendarContract.Events.DTEND,
                CalendarContract.Events.ALL_DAY,
                CalendarContract.Events.EVENT_TIMEZONE,
                CalendarContract.Events.RRULE,
                CalendarContract.Events.EXDATE,
                CalendarContract.Events.UID_2445,
                CalendarContract.Events.DELETED
        };
        StringBuilder selection = new StringBuilder(CalendarContract.Events.CALENDAR_ID + " IN (");
        String[] args = new String[wanted.size()];
        int i = 0;
        for (String id : wanted) {
            if (i > 0) selection.append(',');
            selection.append('?');
            args[i++] = id;
        }
        selection.append(')');
        try (Cursor cursor = getContext().getContentResolver().query(
                CalendarContract.Events.CONTENT_URI, projection, selection.toString(), args,
                CalendarContract.Events.DTSTART + " ASC")) {
            if (cursor != null) {
                while (cursor.moveToNext() && events.length() < MAX_EVENTS) {
                    JSObject ev = new JSObject();
                    ev.put("deviceEventId", String.valueOf(cursor.getLong(0)));
                    ev.put("calendarId", String.valueOf(cursor.getLong(1)));
                    ev.put("title", nullToEmpty(cursor.getString(2)));
                    ev.put("description", nullToEmpty(cursor.getString(3)));
                    ev.put("location", nullToEmpty(cursor.getString(4)));
                    ev.put("beginMs", cursor.isNull(5) ? 0 : cursor.getLong(5));
                    ev.put("endMs", cursor.isNull(6) ? 0 : cursor.getLong(6));
                    ev.put("allDay", !cursor.isNull(7) && cursor.getInt(7) == 1);
                    ev.put("timezone", nullToEmpty(cursor.getString(8)));
                    ev.put("rrule", nullToEmpty(cursor.getString(9)));
                    ev.put("exdate", nullToEmpty(cursor.getString(10)));
                    ev.put("uid2445", nullToEmpty(cursor.getString(11)));
                    ev.put("deleted", !cursor.isNull(12) && cursor.getInt(12) == 1);
                    events.put(ev);
                }
            }
        } catch (SecurityException e) {
            call.reject("Izin kalender ditolak Android.", "PERMISSION_DENIED", e);
            return;
        } catch (Exception e) {
            call.reject("Gagal membaca acara kalender perangkat.", "LIST_EVENTS_FAILED", e);
            return;
        }
        JSObject result = new JSObject();
        result.put("events", events);
        call.resolve(result);
    }

    /**
     * Tulis/perbarui acara ke kalender perangkat. Hasil per acara supaya
     * satu kegagalan tidak menggagalkan semuanya. Kalender hanya-baca
     * ditolak per acara dengan kode READ_ONLY.
     */
    @PluginMethod
    public void upsertEvents(PluginCall call) {
        if (rejectIfNoPermission(call)) return;
        JSArray input = call.getArray("events");
        JSArray results = new JSArray();
        ContentResolver resolver = getContext().getContentResolver();
        if (input != null) {
            for (int idx = 0; idx < input.length(); idx++) {
                JSONObject item = input.optJSONObject(idx);
                JSObject out = new JSObject();
                if (item == null) {
                    out.put("ok", false);
                    out.put("error", "Data acara tidak terbaca.");
                    results.put(out);
                    continue;
                }
                String uid = item.optString("uid", "");
                String calendarId = item.optString("calendarId", "");
                String deviceEventId = item.optString("deviceEventId", "");
                out.put("uid", uid);
                out.put("calendarId", calendarId);
                try {
                    long calId = Long.parseLong(calendarId);
                    if (!isWritableCalendar(resolver, calId)) {
                        out.put("ok", false);
                        out.put("error", "Kalender tujuan hanya bisa dibaca.");
                        out.put("code", "READ_ONLY");
                        results.put(out);
                        continue;
                    }
                    ContentValues values = eventValues(item, calId, uid, true);
                    long savedId;
                    if (deviceEventId.isEmpty()) {
                        savedId = insertEvent(resolver, values, item, calId, uid);
                    } else {
                        savedId = Long.parseLong(deviceEventId);
                        Uri uri = ContentUris.withAppendedId(
                                CalendarContract.Events.CONTENT_URI, savedId);
                        int updated;
                        try {
                            updated = resolver.update(uri, values, null, null);
                        } catch (Exception uidRejected) {
                            // Sebagian penyedia menolak UID_2445 dari aplikasi
                            // non-sync-adapter: ulangi tanpa kolom itu, dedupe
                            // tetap jalan lewat externalId yang disimpan web.
                            updated = resolver.update(
                                    uri, eventValues(item, calId, uid, false), null, null);
                        }
                        if (updated == 0) {
                            // Acara perangkat sudah hilang: buat ulang.
                            savedId = insertEvent(resolver, values, item, calId, uid);
                        }
                    }
                    out.put("ok", true);
                    out.put("deviceEventId", String.valueOf(savedId));
                } catch (SecurityException e) {
                    out.put("ok", false);
                    out.put("error", "Izin kalender ditolak Android.");
                    out.put("code", "PERMISSION_DENIED");
                } catch (Exception e) {
                    out.put("ok", false);
                    out.put("error", e.getMessage() != null ? e.getMessage() : "Gagal menulis acara.");
                }
                results.put(out);
            }
        }
        JSObject result = new JSObject();
        result.put("results", results);
        call.resolve(result);
    }

    /** Hapus acara perangkat (dari Sampah Tanggalan). Hanya kalender bisa-ditulis. */
    @PluginMethod
    public void deleteEvents(PluginCall call) {
        if (rejectIfNoPermission(call)) return;
        JSArray input = call.getArray("events");
        int deleted = 0;
        int failed = 0;
        ContentResolver resolver = getContext().getContentResolver();
        if (input != null) {
            for (int idx = 0; idx < input.length(); idx++) {
                JSONObject item = input.optJSONObject(idx);
                if (item == null) {
                    failed++;
                    continue;
                }
                try {
                    long calId = Long.parseLong(item.optString("calendarId", ""));
                    long eventId = Long.parseLong(item.optString("deviceEventId", ""));
                    if (!isWritableCalendar(resolver, calId)) {
                        failed++;
                        continue;
                    }
                    Uri uri = ContentUris.withAppendedId(
                            CalendarContract.Events.CONTENT_URI, eventId);
                    // Sudah hilang di perangkat juga dihitung selesai.
                    resolver.delete(uri, null, null);
                    deleted++;
                } catch (Exception e) {
                    failed++;
                }
            }
        }
        JSObject result = new JSObject();
        result.put("deleted", deleted);
        result.put("failed", failed);
        call.resolve(result);
    }

    private long insertEvent(ContentResolver resolver, ContentValues values,
                             JSONObject item, long calId, String uid) {
        Uri inserted;
        try {
            inserted = resolver.insert(CalendarContract.Events.CONTENT_URI, values);
        } catch (Exception uidRejected) {
            inserted = resolver.insert(
                    CalendarContract.Events.CONTENT_URI,
                    eventValues(item, calId, uid, false));
        }
        if (inserted == null) {
            throw new IllegalStateException("Android tidak mengembalikan ID acara baru.");
        }
        return ContentUris.parseId(inserted);
    }

    private ContentValues eventValues(JSONObject item, long calId, String uid, boolean withUid) {
        boolean allDay = item.optBoolean("allDay", false);
        long beginMs = item.optLong("beginMs", 0);
        long endMs = item.optLong("endMs", 0);
        if (endMs <= beginMs) endMs = beginMs + (allDay ? 86400000L : 3600000L);
        ContentValues values = new ContentValues();
        values.put(CalendarContract.Events.CALENDAR_ID, calId);
        values.put(CalendarContract.Events.TITLE, item.optString("title", ""));
        values.put(CalendarContract.Events.DESCRIPTION, item.optString("description", ""));
        values.put(CalendarContract.Events.EVENT_LOCATION, item.optString("location", ""));
        values.put(CalendarContract.Events.DTSTART, beginMs);
        values.put(CalendarContract.Events.DTEND, endMs);
        values.put(CalendarContract.Events.ALL_DAY, allDay ? 1 : 0);
        String tz = item.optString("timezone", "");
        values.put(CalendarContract.Events.EVENT_TIMEZONE,
                allDay ? "UTC" : (tz.isEmpty() ? TimeZone.getDefault().getID() : tz));
        String rrule = item.optString("rrule", "");
        if (rrule.isEmpty()) values.putNull(CalendarContract.Events.RRULE);
        else values.put(CalendarContract.Events.RRULE, rrule);
        String exdate = item.optString("exdate", "");
        if (exdate.isEmpty()) values.putNull(CalendarContract.Events.EXDATE);
        else values.put(CalendarContract.Events.EXDATE, exdate);
        if (withUid && !uid.isEmpty()) {
            values.put(CalendarContract.Events.UID_2445, uid);
        }
        return values;
    }

    private boolean isWritableCalendar(ContentResolver resolver, long calId) {
        try (Cursor cursor = resolver.query(
                ContentUris.withAppendedId(CalendarContract.Calendars.CONTENT_URI, calId),
                new String[]{CalendarContract.Calendars.CALENDAR_ACCESS_LEVEL},
                null, null, null)) {
            return cursor != null && cursor.moveToFirst()
                    && !cursor.isNull(0) && cursor.getInt(0) >= ACCESS_CONTRIBUTOR;
        } catch (Exception e) {
            return false;
        }
    }

    private static String nullToEmpty(String value) {
        return value != null ? value : "";
    }
}
