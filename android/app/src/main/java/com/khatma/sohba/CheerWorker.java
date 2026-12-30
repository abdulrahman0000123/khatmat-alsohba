package com.khatma.sohba;

import android.Manifest;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import androidx.core.content.ContextCompat;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.Scanner;
import java.util.concurrent.TimeUnit;
import org.json.JSONException;
import org.json.JSONObject;

/** بيسأل السيرفر كل نص ساعة تقريبًا: حد شجّعني النهارده وأنا لسه ماقرأتش؟ */
public class CheerWorker extends Worker {

    private static final int NOTIFICATION_ID = 7;

    public CheerWorker(@NonNull Context context, @NonNull WorkerParameters params) {
        super(context, params);
    }

    static void start(Context context) {
        PeriodicWorkRequest work = new PeriodicWorkRequest.Builder(CheerWorker.class, 30, TimeUnit.MINUTES)
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build();
        WorkManager.getInstance(context).enqueueUniquePeriodicWork("cheer", ExistingPeriodicWorkPolicy.KEEP, work);
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();
        // نفس الملف اللي بيكتب فيه Preferences (src/native.js)
        SharedPreferences prefs = context.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
        // مفتاح لكل جروب بينهم فاصلة. "token" لوحده من نسخة 1.3 لحد ما التطبيق يتفتح أول مرة بعد التحديث
        String tokens = prefs.getString("tokens", prefs.getString("token", null));
        String api = prefs.getString("api", null);
        if (tokens == null || api == null) return Result.success();
        for (String token : tokens.split(",")) {
            try {
                JSONObject res = get(api + "/api/cheer", token);
                if (res == null || !res.getBoolean("cheer")) continue;
                String day = String.valueOf(res.getInt("day"));
                if (day.equals(prefs.getString("cheerSeen", null))) break; // إشعار واحد في اليوم مهما كان عدد الجروبات
                if (show(context)) prefs.edit().putString("cheerSeen", day).apply();
                break;
            } catch (IOException | JSONException e) {
                // المحاولة الجاية بعد نص ساعة
            }
        }
        return Result.success();
    }

    private static JSONObject get(String url, String token) throws IOException, JSONException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        try {
            c.setConnectTimeout(15000);
            c.setReadTimeout(15000);
            c.setRequestProperty("Authorization", "Bearer " + token);
            if (c.getResponseCode() != 200) return null;
            try (InputStream in = c.getInputStream(); Scanner s = new Scanner(in, StandardCharsets.UTF_8.name()).useDelimiter("\\A")) {
                return new JSONObject(s.hasNext() ? s.next() : "{}");
            }
        } finally {
            c.disconnect();
        }
    }

    private static boolean show(Context context) {
        if (
            android.os.Build.VERSION.SDK_INT >= 33 &&
            ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return false;
        PendingIntent open = PendingIntent.getActivity(
            context,
            0,
            new Intent(context, MainActivity.class),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );
        NotificationManagerCompat.from(context).notify(
            NOTIFICATION_ID,
            new NotificationCompat.Builder(context, "wird")
                .setSmallIcon(R.drawable.ic_stat_wird)
                .setColor(0xFF0F7A68)
                .setContentTitle(context.getString(R.string.cheer_title))
                .setContentText(context.getString(R.string.cheer_body))
                .setContentIntent(open)
                .setAutoCancel(true)
                .build()
        );
        return true;
    }
}
