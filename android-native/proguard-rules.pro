# Keep Capacitor WebView bridge & native plugins safe under R8
-keep class com.getcapacitor.** { *; }
-keep class androidx.work.** { *; }
-keep class androidx.startup.Initializer { *; }
-keep class androidx.glance.** { *; }
-keep class com.tanggalan.fsw.** { *; }
-keepattributes JavascriptInterface
-keepclassmembers class * {
    @android.webkit.JavascriptInterface <methods>;
}
