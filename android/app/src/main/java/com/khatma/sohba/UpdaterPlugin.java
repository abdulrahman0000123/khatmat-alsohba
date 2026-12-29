package com.khatma.sohba;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.activity.result.ActivityResult;
import androidx.core.content.ContextCompat;
import androidx.core.content.IntentCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/** بينزّل النسخة الجديدة ويسلّمها لأندرويد يثبّتها. أندرويد بيرفض أي ملف مش متوقّع بنفس مفتاح التطبيق. */
@CapacitorPlugin(name = "Updater")
public class UpdaterPlugin extends Plugin {

    private static final String ACTION = "com.khatma.sohba.INSTALL_STATUS";
    private volatile boolean busy, cancelled;
    private PluginCall waiting;

    private final BroadcastReceiver status = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            int code = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            if (code == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent confirm = IntentCompat.getParcelableExtra(intent, Intent.EXTRA_INTENT, Intent.class);
                if (confirm != null) getActivity().startActivity(confirm);
                return;
            }
            // النجاح بيقفل التطبيق، فاللي بيوصل هنا فشل أو رفض
            if (waiting == null) return;
            if (code == PackageInstaller.STATUS_SUCCESS) waiting.resolve();
            else waiting.reject(
                String.valueOf(intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)),
                code == PackageInstaller.STATUS_FAILURE_ABORTED ? "ABORTED" : code == PackageInstaller.STATUS_FAILURE_STORAGE ? "STORAGE" : "INSTALL"
            );
            waiting = null;
        }
    };

    @Override
    public void load() {
        ContextCompat.registerReceiver(getContext(), status, new IntentFilter(ACTION), ContextCompat.RECEIVER_NOT_EXPORTED);
    }

    @Override
    protected void handleOnDestroy() {
        cancelled = true;
        getContext().unregisterReceiver(status);
    }

    @PluginMethod
    public void install(PluginCall call) {
        if (getContext().getPackageManager().canRequestPackageInstalls()) download(call);
        else startActivityForResult(
            call,
            new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName())),
            "allowed"
        );
    }

    @ActivityCallback
    private void allowed(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (getContext().getPackageManager().canRequestPackageInstalls()) download(call);
        else call.reject("not allowed", "DENIED");
    }

    @PluginMethod
    public void cancel(PluginCall call) {
        cancelled = true;
        call.resolve();
    }

    private void download(PluginCall call) {
        if (busy) {
            call.reject("busy", "BUSY");
            return;
        }
        busy = true;
        cancelled = false;
        new Thread(() -> {
            PackageInstaller installer = getContext().getPackageManager().getPackageInstaller();
            int id = -1;
            try {
                PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(getContext().getPackageName());
                // من أندرويد 12 التطبيق يقدر يحدّث نفسه من غير سؤال تاني
                if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
                id = installer.createSession(params);
                try (PackageInstaller.Session session = installer.openSession(id)) {
                    fetch(call.getString("url"), session);
                    if (cancelled) {
                        session.abandon();
                        call.reject("cancelled", "ABORTED");
                        return;
                    }
                    waiting = call;
                    int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
                    Intent done = new Intent(ACTION).setPackage(getContext().getPackageName());
                    session.commit(PendingIntent.getBroadcast(getContext(), id, done, flags).getIntentSender());
                }
            } catch (IOException | RuntimeException e) {
                waiting = null;
                try {
                    if (id != -1) installer.abandonSession(id);
                } catch (RuntimeException ignored) {
                    // الجلسة اتقفلت خلاص
                }
                call.reject(String.valueOf(e.getMessage()), "DOWNLOAD", e);
            } finally {
                busy = false;
            }
        }).start();
    }

    private void fetch(String url, PackageInstaller.Session session) throws IOException {
        HttpURLConnection http = (HttpURLConnection) new URL(url).openConnection();
        http.setConnectTimeout(15000);
        http.setReadTimeout(30000);
        try {
            if (http.getResponseCode() != 200) throw new IOException("HTTP " + http.getResponseCode());
            long size = http.getContentLengthLong(), got = 0;
            int shown = -1;
            try (InputStream in = http.getInputStream(); OutputStream out = session.openWrite("app", 0, size)) {
                byte[] buffer = new byte[65536];
                for (int n; !cancelled && (n = in.read(buffer)) != -1; ) {
                    out.write(buffer, 0, n);
                    got += n;
                    int percent = size > 0 ? (int) (got * 100 / size) : 0;
                    if (percent != shown) notifyListeners("progress", new JSObject().put("percent", shown = percent));
                }
                if (!cancelled) session.fsync(out);
            }
            if (!cancelled && size > 0 && got != size) throw new IOException("incomplete");
        } finally {
            http.disconnect();
        }
    }
}
