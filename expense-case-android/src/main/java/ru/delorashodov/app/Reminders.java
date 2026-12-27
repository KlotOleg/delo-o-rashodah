package ru.delorashodov.app;

import android.Manifest;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.os.Build;
import android.webkit.JavascriptInterface;
import java.util.Calendar;
import java.util.TimeZone;
import java.text.NumberFormat;
import java.util.Locale;
import java.util.HashSet;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public final class Reminders extends BroadcastReceiver {
    static final String CHANNEL="detective-reminders";
    static void schedule(Context context) {
        android.content.SharedPreferences prefs=context.getSharedPreferences("reminders",0);
        AlarmManager alarms=(AlarmManager)context.getSystemService(Context.ALARM_SERVICE);
        String[] frequencies={"daily","weekly","monthly"};
        JSONObject reports=readReports(prefs.getString("digestData","{}"));
        for(int i=0;i<6;i++){
            Intent intent=new Intent(context,Reminders.class).putExtra("kind",i);
            PendingIntent pending=PendingIntent.getBroadcast(context,i,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
            alarms.cancel(pending);
            JSONObject report=i>=3?reports.optJSONObject(frequencies[i-3]):null;
            if(i>=3&&(report==null||!report.optBoolean("enabled",false)||report.optJSONArray("items")==null||report.optJSONArray("items").length()==0))continue;
            if(i<3&&!prefs.getBoolean("enabled"+i,false))continue;
            Calendar now=Calendar.getInstance(),next=Calendar.getInstance();
            String reportTime=i>=3?report.optString("time","18:00"):"";
            int hour=i==0?12:i==1?prefs.getInt("hour",21):i==2?18:Integer.parseInt(reportTime.substring(0,2));
            int minute=i==1?prefs.getInt("minute",0):i>=3?Integer.parseInt(reportTime.substring(3,5)):0;
            next.set(Calendar.HOUR_OF_DAY,hour);next.set(Calendar.MINUTE,minute);next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0);
            if(i==2)while(next.get(Calendar.DAY_OF_WEEK)!=Calendar.SUNDAY)next.add(Calendar.DATE,1);
            if(i==4){int day=report.optInt("day",6),target=day==6?Calendar.SUNDAY:day+Calendar.MONDAY;while(next.get(Calendar.DAY_OF_WEEK)!=target)next.add(Calendar.DATE,1);}
            if(i==5){setMonthDay(next,report.optString("day","last"));}
            if(!next.after(now)){
                if(i==4)next.add(Calendar.DATE,7);
                else if(i==5){next.set(Calendar.DAY_OF_MONTH,1);next.add(Calendar.MONTH,1);setMonthDay(next,report.optString("day","last"));}
                else next.add(Calendar.DATE,i==2?7:1);
            }
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next.getTimeInMillis(),pending);
        }
        String payload=prefs.getString("digestData","{}");JSONArray debtReminders;
        try{debtReminders=new JSONObject(payload).optJSONArray("debtReminders");}catch(Exception error){debtReminders=null;}
        int count=debtReminders==null?0:debtReminders.length(),previous=prefs.getInt("debtReminderCount",0);
        for(int i=0;i<Math.max(count,previous);i++){
            int kind=100+i,requestCode=1000+i;Intent intent=new Intent(context,Reminders.class).putExtra("kind",kind);
            PendingIntent pending=PendingIntent.getBroadcast(context,requestCode,intent,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);alarms.cancel(pending);
            if(debtReminders==null||i>=count)continue;
            JSONObject reminder=debtReminders.optJSONObject(i);
            if(reminder==null||!reminder.optBoolean("enabled",false)||reminder.optDouble("remaining",0)<=0)continue;
            String time=reminder.optString("time","18:00");if(time.length()!=5)continue;
            int hour=Integer.parseInt(time.substring(0,2)),minute=Integer.parseInt(time.substring(3,5));
            Calendar next=Calendar.getInstance();next.set(Calendar.HOUR_OF_DAY,hour);next.set(Calendar.MINUTE,minute);next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0);
            if("credit".equals(reminder.optString("type"))){setMonthDay(next,reminder.optString("day","last"));if(!next.after(Calendar.getInstance())){next.set(Calendar.DAY_OF_MONTH,1);next.add(Calendar.MONTH,1);setMonthDay(next,reminder.optString("day","last"));}}
            else{String[] date=reminder.optString("date","").split("-");if(date.length!=3)continue;try{next.set(Integer.parseInt(date[0]),Integer.parseInt(date[1])-1,Integer.parseInt(date[2]));}catch(NumberFormatException error){continue;}next.set(Calendar.HOUR_OF_DAY,hour);next.set(Calendar.MINUTE,minute);next.set(Calendar.SECOND,0);next.set(Calendar.MILLISECOND,0);if(!next.after(Calendar.getInstance()))continue;}
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,next.getTimeInMillis(),pending);
        }
        prefs.edit().putInt("debtReminderCount",count).apply();
    }
    static String formatMoney(double value){NumberFormat format=NumberFormat.getNumberInstance(new Locale("ru","RU"));format.setMaximumFractionDigits(2);return format.format(value)+" ₽";}
    static JSONObject readReports(String payload){try{JSONObject reports=new JSONObject(payload).optJSONObject("reports");return reports==null?new JSONObject():reports;}catch(Exception error){return new JSONObject();}}
    static void setMonthDay(Calendar calendar,String day){if("last".equals(day))calendar.set(Calendar.DAY_OF_MONTH,calendar.getActualMaximum(Calendar.DAY_OF_MONTH));else calendar.set(Calendar.DAY_OF_MONTH,Math.min(28,Math.max(1,Integer.parseInt(day))));}
    static String digestText(String payload,int kind){
        try{
            JSONObject data=new JSONObject(payload),daily=data.optJSONObject("daily"),reports=data.optJSONObject("reports");String frequency=kind==3?"daily":kind==4?"weekly":"monthly";JSONObject report=reports==null?null:reports.optJSONObject(frequency);JSONArray items=report==null?null:report.optJSONArray("items");
            Calendar today=Calendar.getInstance(TimeZone.getTimeZone("Europe/Moscow"));java.text.SimpleDateFormat dateFormat=new java.text.SimpleDateFormat("yyyy-MM-dd",Locale.ROOT);dateFormat.setTimeZone(TimeZone.getTimeZone("Europe/Moscow"));
            String date=dateFormat.format(today.getTime()),month=date.substring(0,7);double spentToday=daily==null?0:daily.optDouble(date,0),spentMonth=0;
            if(daily!=null){java.util.Iterator<String> keys=daily.keys();while(keys.hasNext()){String key=keys.next();if(key.startsWith(month))spentMonth+=daily.optDouble(key,0);}}
            java.util.ArrayList<String> lines=new java.util.ArrayList<>();
            if(items!=null)for(int i=0;i<items.length();i++){String item=items.optString(i);if("balance".equals(item)){double balance=0;JSONArray balances=data.optJSONArray("accountBalances"),selected=report==null?null:report.optJSONArray("accounts");Set<Integer> ids=new HashSet<>();if(selected!=null)for(int j=0;j<selected.length();j++)ids.add(selected.optInt(j));if(balances!=null)for(int j=0;j<balances.length();j++){JSONObject account=balances.optJSONObject(j);if(account!=null&&(selected==null||ids.contains(account.optInt("index"))))balance+=account.optDouble("balance",0);}lines.add("Общий баланс: "+formatMoney(balance));}else if("daily".equals(item))lines.add("Потрачено за день: "+formatMoney(spentToday));else if("monthly".equals(item))lines.add("Потрачено за месяц: "+formatMoney(spentMonth));}
            return lines.isEmpty()?"Детектив, пора проверить бюджет.":"Детектив, финансовая сводка: "+String.join(" · ",lines);
        }catch(Exception error){return "Детектив, пора проверить бюджет.";}
    }
    static String debtReminderText(String payload,int index){
        try{JSONArray debts=new JSONObject(payload).optJSONArray("debtReminders");if(debts==null||index<0||index>=debts.length())return "Детектив, проверь срок по долгу.";JSONObject debt=debts.optJSONObject(index);if(debt==null)return "Детектив, проверь срок по долгу.";String name=debt.optString("name","долг");if("recurring".equals(debt.optString("type")))return "Предстоит платёж «"+name+"» на "+formatMoney(debt.optDouble("remaining",0));String title="credit".equals(debt.optString("type"))?"Ежемесячный платёж по кредиту «"+name+"».":"Сегодня срок по долгу «"+name+"».";return "Детектив, "+title+" Остаток: "+formatMoney(debt.optDouble("remaining",0));}catch(Exception error){return "Детектив, проверь срок по долгу.";}
    }
    static void notifyNow(Context context,int kind){
        NotificationManager manager=(NotificationManager)context.getSystemService(Context.NOTIFICATION_SERVICE);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL,"Напоминания детективу",NotificationManager.IMPORTANCE_DEFAULT));
        if(Build.VERSION.SDK_INT>=33 && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)return;
        android.content.SharedPreferences prefs=context.getSharedPreferences("reminders",0);
        String text=kind>=100?debtReminderText(prefs.getString("digestData","{}"),kind-100):kind==2?"Детектив, неделя расследования подходит к концу. Скоро пора решить — закрыть дело или продолжить расследование.":kind>=3&&kind<=5?digestText(prefs.getString("digestData","{}"),kind):kind==6?"Детектив, тестовое уведомление получено.":"Детектив, появились новые улики? Запишите расходы за день.";
        PendingIntent open=PendingIntent.getActivity(context,kind,new Intent(context,MainActivity.class),PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
        manager.notify(200+kind,new Notification.Builder(context,CHANNEL).setSmallIcon(ru.delorashodov.app.R.drawable.ic_case).setContentTitle(kind>=100?"Напоминание о долге":kind>=3&&kind<=5?"Финансовая сводка":"Дело о расходах").setContentText(text).setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(open).setAutoCancel(true).build());
    }
    @Override public void onReceive(Context context,Intent intent){
        if(!Intent.ACTION_BOOT_COMPLETED.equals(intent.getAction()) && !Intent.ACTION_MY_PACKAGE_REPLACED.equals(intent.getAction()))notifyNow(context,intent.getIntExtra("kind",0));
        schedule(context);
    }
    public static final class Bridge{
        final Activity activity;
        public Bridge(Activity activity){this.activity=activity;}
        @JavascriptInterface public void configure(boolean noon,boolean evening,boolean sunday,int hour,int minute,String digestData){
            if(hour<0||hour>23||minute<0||minute>59)return;
            activity.getSharedPreferences("reminders",0).edit().putBoolean("enabled0",noon).putBoolean("enabled1",evening).putBoolean("enabled2",sunday).putInt("hour",hour).putInt("minute",minute).putString("digestData",digestData).apply();
            activity.runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=33 && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED)activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},40);
                schedule(activity);
            });
        }
        @JavascriptInterface public void setDigest(String digestData){
            if(digestData==null)return;
            activity.getSharedPreferences("reminders",0).edit().putString("digestData",digestData).apply();
            activity.runOnUiThread(()->schedule(activity));
        }
        @JavascriptInterface public void test(){
            activity.runOnUiThread(()->{
                if(Build.VERSION.SDK_INT>=33 && activity.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)!=PackageManager.PERMISSION_GRANTED){
                    activity.getPreferences(0).edit().putBoolean("testPending",true).apply();
                    activity.requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS},40);
                }else notifyNow(activity,6);
            });
        }
    }
}
