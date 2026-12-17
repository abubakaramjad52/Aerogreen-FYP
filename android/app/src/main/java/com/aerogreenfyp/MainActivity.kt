package com.aerogreenfyp

import android.os.Bundle
import com.facebook.react.ReactActivity
import com.facebook.react.ReactActivityDelegate
import com.facebook.react.defaults.DefaultReactActivityDelegate

class MainActivity : ReactActivity() {

  override fun onCreate(savedInstanceState: Bundle?) {
    // Passing null prevents react-native-screens fragment state mismatch on Android activity recreation.
    super.onCreate(null)
  }

  override fun getMainComponentName(): String = "AeroGreenfyp"

  override fun createReactActivityDelegate(): ReactActivityDelegate =
      DefaultReactActivityDelegate(this, mainComponentName)
}
