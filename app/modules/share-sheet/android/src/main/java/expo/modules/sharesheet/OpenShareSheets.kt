package expo.modules.sharesheet

import android.app.Activity
import java.lang.ref.WeakReference
import java.util.concurrent.ConcurrentHashMap

/** The share sheets on screen, by the `openedAt` each one gives its JS as a prop. */
object OpenShareSheets {
  private val sheets = ConcurrentHashMap<Double, WeakReference<Activity>>()

  fun add(openedAt: Double, activity: Activity) {
    sheets[openedAt] = WeakReference(activity)
  }

  fun remove(openedAt: Double) {
    sheets.remove(openedAt)
  }

  fun finish(openedAt: Double) {
    val activity = sheets[openedAt]?.get() ?: return
    activity.runOnUiThread { activity.finish() }
  }
}
