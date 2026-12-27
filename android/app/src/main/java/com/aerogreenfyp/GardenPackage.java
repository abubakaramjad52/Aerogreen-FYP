package com.aerogreenfyp;

import com.facebook.react.ReactPackage;
import com.facebook.react.bridge.*;
import com.facebook.react.uimanager.ViewManager;
import java.util.Collections;
import java.util.List;

public final class GardenPackage implements ReactPackage {
  @Override public List<NativeModule> createNativeModules(ReactApplicationContext context) {
    return Collections.singletonList(new ReminderModule(context));
  }
  @Override public List<ViewManager> createViewManagers(ReactApplicationContext context) {
    return Collections.emptyList();
  }

  public static final class ReminderModule extends ReactContextBaseJavaModule {
    public ReminderModule(ReactApplicationContext context) { super(context); }
    @Override public String getName() { return "GardenReminders"; }

    @ReactMethod public void schedule(int hour, String dates, Promise promise) {
      try {
        promise.resolve(GardenAlarm.set(getReactApplicationContext(),hour,dates));
      } catch(Exception e) { promise.reject("REMINDER",e); }
    }
    @ReactMethod public void test(Promise promise) {
      try { promise.resolve(GardenAlarm.post(getReactApplicationContext(),true)); }
      catch(Exception e) { promise.reject("REMINDER",e); }
    }
  }
}
