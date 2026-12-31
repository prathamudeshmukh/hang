package expo.modules.sharesheet

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Lets a share sheet close its own activity. `BackHandler.exitApp()` can't: ShareActivity and MainActivity share one
 * React host, so it reaches whichever is in front (#143).
 */
class ShareSheetModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("HangShareSheet")

    Function("finish") { openedAt: Double ->
      OpenShareSheets.finish(openedAt)
    }
  }
}
