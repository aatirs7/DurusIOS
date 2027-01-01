import ExpoModulesCore

/*
  A plain pipe to the Apple Watch app: JSON text in, JSON text out. It knows
  nothing of what the text says, because this code only changes with an App
  Store build while the JavaScript on either side of it can change any day.
  What is said is in src/watch/.
*/
public final class DurusWatchModule: Module {
  public func definition() -> ModuleDefinition {
    Name("DurusWatch")

    Events("onMessage")

    Function("isSupported") { () -> Bool in
      WatchLink.shared.supported
    }

    /* paired and installed are only true to life once activated is true. */
    Function("getState") { () -> [String: Bool] in
      WatchLink.shared.state()
    }

    /* The newest state for the watch. Only the last one counts. True if it was handed over, false if it waits here. */
    Function("updateContext") { (json: String) -> Bool in
      WatchLink.shared.updateContext(json)
    }

    /* One message, kept by the system until it is delivered. False if it could not be taken. */
    Function("send") { (json: String) -> Bool in
      WatchLink.shared.send(json)
    }

    OnStartObserving("onMessage") { [weak self] in
      guard let self else { return }
      WatchLink.shared.listen(ObjectIdentifier(self)) { [weak self] json in
        self?.sendEvent("onMessage", ["json": json])
      }
    }

    OnStopObserving("onMessage") { [weak self] in
      guard let self else { return }
      WatchLink.shared.unlisten(ObjectIdentifier(self))
    }

    OnDestroy { [weak self] in
      guard let self else { return }
      WatchLink.shared.unlisten(ObjectIdentifier(self))
    }
  }
}

/* Starts the link as the app starts, also when iOS wakes it in the background for a message. */
public final class DurusWatchAppDelegate: ExpoAppDelegateSubscriber {
  public func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
    WatchLink.shared.start()
    return true
  }
}
