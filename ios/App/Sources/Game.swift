import UIKit

/// What is particular to Ash & Laurel; the rest of the shell is the same for every bundled web game.
enum Game {
    /// The game's folder in the bundle, copied from the Android app's assets.
    static let folder = "www"
    /// Behind the page until it paints, and around it.
    static let background = UIColor(red: 0x14 / 255.0, green: 0x13 / 255.0, blue: 0x1A / 255.0, alpha: 1)
    /// The page fills the screen and keeps clear of the notch itself.
    static let fullBleed = true
    static let pause = "window.AshLaurel && AshLaurel.pause()"
    static let resume = "window.AshLaurel && AshLaurel.resume()"
    /// The methods of AndroidBridge.java. There is no exit(): iOS apps are left with the home gesture.
    static let bridge = """
    window.AndroidBridge = {
      load, save,
      haptic: kind => post('haptic', kind),
      keepScreenOn: on => post('awake', on),
      version: () => app.version,
    };
    """
}
