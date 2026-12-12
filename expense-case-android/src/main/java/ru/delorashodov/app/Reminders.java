package ru.delorashodov.app;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;
import java.util.Calendar;

public final class Reminders extends BroadcastReceiver {
    static final String CHANNEL="detective-reminders";
    static void schedule(Context context) {
        android.content.SharedPreferences prefs=context.getSharedPreferences("reminders",0);
        AlarmManager alarms=(AlarmManager)context.getSystemService(Context.ALARM_SERVICE);
        for(int i=0;i<3;i++){
            Intent intent=new Intent(context,Reminders.class).putExtra("kind",i);
            PendingIntent pending=PendingIntent.getBroadcast(context,i,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
            alarms.cancel(pending);
            if(!prefs.getBoolean("enabled"+i,false))continue;
            Calendar now=Calendar.getInstance(),next=Calendar.getInstance();
            int hour=i==0?12:i==1?prefs.getInt("hour",21):18;
            int minute=i==1?prefs.getInt("minute",0):0;
            next.set(Calendar.HOUR_OF_DAY,hour);next.set(Calendar.MINUTE,minute);next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0);
            if(i==2)while(next.get(Calendar.DAY_OF_WEEK)!=Calendar.SUNDAY)next.add(Calendar.DATE,1);
            if(!next.after(now))next.add(Calendar.DATE,i==2?7:1);
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next.getTimeInMillis(),pending);
        }
    }
    static void notifyNow(Context context,int kind){
        NotificationManager manager=(NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Напоминания детективу",NotificationManager.IMPORTANCE_DEFAULT));
        if(Build.VERSION.SDK_INT>=33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
        String text=kind==2?"Детектив, неделя расследования подходит к концу. Скоро пора решить — закрыть дело или продолжить расследование.":kind==3?"Детектив, тестовое уведомление получено.":"Детектив, появились новые улики? Запишите расходы за день.";
        PendingIntent open=PendingIntent.getActivity(context,kind,new Intent(context,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        manager.notify(200+kind,new Notification.Builder(context,CHANNEL).setSmallIcon(ru.delorashodov.app.R.drawable.ic_case).setContentTitle("Дело о расходах").setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true).build());
    }
    @Override public void onReceive(Context context,Intent intent){
        if(!Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction()) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction()))notifyNow(context,intent.getIntExtra("kind",0));
        schedule(context);
    }
    public static final class Bridge{
        final Activity activity;
        public Bridge(Activity activity){this.activity=activity;}
        @JavascriptInterface public void configure(boolean noon,boolean evening,boolean sunday,int hour,int minute){
            if(hour<0||hour>23||minute<0||minute>59)return;
            activity.getSharedPreferences("reminders",0).edit().putBoolean("enabled0",noon).putBoolean("enabled1",evening).putBoolean("enabled2",sunday).putInt("hour",hour).putInt("minute",minute).apply();
            activity.runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=33 && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},40);
                schedule(activity);
            });
        }
        @JavascriptInterface public void test(){
            activity.runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=33 && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
                    activity.getPreferences(0).edit().putBoolean("testPending",true).apply();
                    activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},40);
                }else notifyNow(activity,3);
            });
        }
    }
}
