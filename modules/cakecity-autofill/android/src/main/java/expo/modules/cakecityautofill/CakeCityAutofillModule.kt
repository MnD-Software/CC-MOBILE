package expo.modules.cakecityautofill

import android.os.Build
import android.view.autofill.AutofillManager
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class CakeCityAutofillModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("CakeCityAutofill")

    // Navigation swaps React screens within one Activity. End its autofill
    // session on success without copying any credentials across the bridge.
    AsyncFunction("commit") {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        val manager = appContext.currentActivity?.getSystemService(AutofillManager::class.java)
        if (manager?.isEnabled == true) manager.commit()
      }
      Unit
    }.runOnQueue(Queues.MAIN)
  }
}
