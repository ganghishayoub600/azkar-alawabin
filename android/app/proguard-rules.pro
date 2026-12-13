# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in android/app/build.gradle.

# Keep Capacitor plugins and JavascriptInterface methods intact
-keep public class * extends com.getcapacitor.Plugin
-keepclassmembers class * extends com.getcapacitor.Plugin {
    @com.getcapacitor.PluginMethod <methods>;
    @com.getcapacitor.annotation.PermissionCallback <methods>;
    @com.getcapacitor.annotation.ActivityCallback <methods>;
}
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod

# Keep WorkManager Workers and native notification classes & receivers
-keep public class * extends androidx.work.ListenableWorker {
    public <init>(android.content.Context, androidx.work.WorkerParameters);
}
-keep public class com.azkar.alawabin.notifications.** { *; }
