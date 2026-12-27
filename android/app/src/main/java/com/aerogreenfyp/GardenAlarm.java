package com.aerogreenfyp;

import android.app.*;
import android.content.*;
import android.os.Build;
import java.util.Calendar;
import java.util.Locale;
import java.text.SimpleDateFormat;
import org.json.*;

public final class GardenAlarm extends BroadcastReceiver {
  private static final String CHANNEL="garden_checks_v1", FIRE="com.aerogreenfyp.GARDEN_CHECK";
  private static final int ID=7504;
  private static SharedPreferences prefs(Context c) {
    return c.getSharedPreferences("garden_checks_v1",Context.MODE_PRIVATE);
  }
  private static String date() {
    return new SimpleDateFormat("yyyy-MM-dd",Locale.US).format(Calendar.getInstance().getTime());
  }
  private static boolean allowed(Context c) {
    NotificationManager nm=c.getSystemService(NotificationManager.class);
    if(Build.VERSION.SDK_INT>=26){
      nm.createNotificationChannel(new NotificationChannel(CHANNEL,"Garden checks",NotificationManager.IMPORTANCE_DEFAULT));
      if(nm.getNotificationChannel(CHANNEL).getImportance()==NotificationManager.IMPORTANCE_NONE) return false;
    }
    return nm.areNotificationsEnabled();
  }
  private static void arm(Context c){
    AlarmManager am=c.getSystemService(AlarmManager.class);
    PendingIntent pi=PendingIntent.getBroadcast(c,ID,new Intent(c,GardenAlarm.class).setAction(FIRE),
      PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    am.cancel(pi);
    int hour=prefs(c).getInt("hour",-1);
    if(hour<0)return;
    Calendar when=Calendar.getInstance();
    when.set(Calendar.HOUR_OF_DAY,hour);
    when.set(Calendar.MINUTE,0);
    when.set(Calendar.SECOND,0);
    when.set(Calendar.MILLISECOND,0);
    if(when.getTimeInMillis()<=System.currentTimeMillis()||date().equals(prefs(c).getString("last","")))
      when.add(Calendar.DAY_OF_YEAR,1);
    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,when.getTimeInMillis(),pi);
  }
  static synchronized boolean set(Context c,int hour,String data) throws JSONException {
    if(hour < 0 || new JSONArray(data).length()==0) {
      prefs(c).edit().clear().apply();
      c.getSystemService(NotificationManager.class).cancel(ID);
      c.getSystemService(NotificationManager.class).cancel(ID+1);
      arm(c);
      return true;
    }
    if(hour>23)throw new IllegalArgumentException("Invalid time");
    prefs(c).edit().putInt("hour",hour).putString("dates",data).apply();
    arm(c);
    return allowed(c);
  }
  static boolean post(Context c,boolean test) throws JSONException {
    if(!allowed(c))return false;
    String today=date();
    boolean harvest=false, journal=false, soil=false;
    java.util.Set<String> warnings=new java.util.LinkedHashSet<>();
    JSONArray rows=new JSONArray(prefs(c).getString("dates","[]"));
    for(int i=0;i<rows.length();i++){
      JSONObject r=rows.getJSONObject(i);
      if(!today.equals(r.optString("watered")))soil=true;
      JSONObject risks=r.optJSONObject("alerts");
      if(risks!=null&&risks.has(today))warnings.add(risks.optString(today));
      if(today.compareTo(r.getString("next_check"))>=0)journal=true;
      if(!r.isNull("earliest") && today.compareTo(r.getString("earliest"))>=0 &&
         today.compareTo(r.getString("latest"))<=0)harvest=true;
    }
    if(!test&&!soil&&!journal&&!harvest&&warnings.isEmpty())return false;
    String title=test?"Garden reminders are ready":!warnings.isEmpty()?"Garden weather alert":harvest?"Check harvest readiness":journal?"Growth check due":"Garden check";
    String message=test?"This is a test reminder.":android.text.TextUtils.join(" ",warnings)
      +(soil?" Check soil moisture before watering.":"")
      +(journal?" Add a growth update.":"")+(harvest?" Check your plants for ripeness.":"");
    Intent launch=c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
    if(launch==null)return false;
    launch.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP|Intent.FLAG_ACTIVITY_SINGLE_TOP);
    PendingIntent tap=PendingIntent.getActivity(c,ID,launch,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    Notification.Builder b=Build.VERSION.SDK_INT>=26?new Notification.Builder(c,CHANNEL):new Notification.Builder(c);
    b.setContentTitle(title).setContentText(message).setStyle(new Notification.BigTextStyle().bigText(message))
      .setAutoCancel(true).setSmallIcon(R.drawable.ic_garden_notice).setColor(0xff19603e)
      .setVisibility(Notification.VISIBILITY_PRIVATE).setContentIntent(tap);
    c.getSystemService(NotificationManager.class).notify(test?ID+1:ID,b.build());
    return true;
  }
  @Override public void onReceive(Context c,Intent intent){
    synchronized(GardenAlarm.class){
      if(prefs(c).getInt("hour",-1)<0)return;
      try{
        if(FIRE.equals(intent.getAction()) && !date().equals(prefs(c).getString("last","")) && post(c,false))
          prefs(c).edit().putString("last",date()).apply();
      }catch(JSONException | SecurityException ignored){ /* re-sync on app open */ }
      arm(c);
    }
  }
}
