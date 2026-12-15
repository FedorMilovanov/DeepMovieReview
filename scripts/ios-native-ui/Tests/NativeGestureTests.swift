import CoreGraphics
import Foundation
import XCTest

private final class BarrierStatus: @unchecked Sendable {
    private let lock = NSLock()
    private var value = 0
    func set(_ code: Int) { lock.lock(); value = code; lock.unlock() }
    func get() -> Int { lock.lock(); defer { lock.unlock() }; return value }
}

// Safari is opened on the home page by simctl before the test. This UI-test
// runner has no test host and drives the real MobileSafari app, not a WebView
// fixture or the isolated SafariDriver automation window. The independent,
// passive page probe must still prove every touch and resulting UI state.
final class NativeGestureTests: XCTestCase {
    @MainActor
    func testNativeScrollAndRail() {
        continueAfterFailure = false
        let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
        // The host already launched the genuine Safari app on this simulator.
        // XCUIApplication.activate() can attempt a second OS launch that times
        // out while the first-launch Safari onboarding coachmark is showing.
        // Observe the real foreground state first, without a competing relaunch.
        XCTAssertTrue(safari.wait(for: .runningForeground, timeout: 60),
            "Host-launched Mobile Safari never reached the foreground")
        // The iOS 26 first-launch toolbar tutorial is a native Safari overlay,
        // not a site UI element. Real simulator screenshots and XCTest recording
        // showed it covering the page for the entire failed run. Close only
        // this exact native onboarding tip with a real XCTest tap; never remove
        // or fake a website action, and fail if the tip cannot be dismissed.
        let safariOnboarding = safari.staticTexts.matching(
            NSPredicate(format: "label CONTAINS[c] %@", "View Bookmarks, Share Menu, and Open Tabs")
        ).firstMatch
        if safariOnboarding.exists {
            let closeSafariOnboarding = safari.buttons["Close"].firstMatch
            XCTAssertTrue(closeSafariOnboarding.waitForExistence(timeout: 10),
                "Safari native onboarding is visible but its Close button is unavailable")
            XCTAssertTrue(closeSafariOnboarding.isHittable,
                "Safari native onboarding Close button is not hittable")
            closeSafariOnboarding.tap()
            // A real tap is asynchronous with respect to the app's own dismissal
            // animation and hit-testing. Asserting `.exists` immediately after
            // `tap()` measures Swift's next statement, not Safari's state, and it
            // failed exactly that way: measured on run 48305716252, job Native iOS
            // Safari, the test aborted here at t = 20 s with
            //   NativeGestureTests.swift:42 XCTAssertFalse failed -
            //   "Safari native onboarding remained visible after a real Close tap"
            // while the onboarding *was* dismissed moments later. Because
            // `continueAfterFailure = false`, that one race ended the whole run
            // before any evidence existed: menuNavigations [], events [].
            //
            // The real assertion is "it goes away", so give the dismissal a
            // bounded window and still fail closed if it never happens. A native
            // dismissal that genuinely did not happen takes longer than 10 s or
            // not at all, so this cannot turn a broken dismiss into a pass.
            let dismissed = NSPredicate(format: "exists == false")
            let gone = XCTNSPredicateExpectation(predicate: dismissed, object: safariOnboarding)
            XCTAssertEqual(XCTWaiter().wait(for: [gone], timeout: 10), .completed,
                "Safari native onboarding remained visible 10 s after a real Close tap")
        }
        // One native open and close on each distinct page. The Node harness
        // navigates to the next route only after the passive observer validates
        // the previous page's ordered trusted touchstart/end/click and real
        // expanded/navigation state. No gesture is replayed or synthesized.
        waitForBarrier("menu-home")
        verifyMenu(in: safari, screenshot: "DMR-menu-home-open")
        waitForPageMarker("Индекс предпросмотра", in: safari, name: "films index")
        waitForBarrier("menu-films")
        verifyMenu(in: safari, screenshot: "DMR-menu-films-open")
        // The rail's accessible name begins with the visible word and current
        // section number; the number can change after the real native scroll.
        let readingRailName = NSPredicate(format: "label MATCHES %@", "Разделы [0-9]{2,} — оглавление статьи")
        let articleRail = safari.buttons.matching(readingRailName).firstMatch
        XCTAssertTrue(articleRail.waitForExistence(timeout: 90), "The FULL article did not arrive for its menu test")
        waitForBarrier("menu-article")
        verifyMenu(in: safari, screenshot: "DMR-menu-article-open")
        waitForPageMarker("поиск режиссёра и город", in: safari, name: "making article")
        waitForBarrier("menu-making")
        verifyMenu(in: safari, screenshot: "DMR-menu-making-open")

        // Safari can briefly expose the earlier article's AX tree while the
        // new document is loading. Wait for the passive observer to see the
        // distinct FULL document after the fourth close before issuing input.
        waitForBarrier("gesture")
        let rail = safari.buttons.matching(readingRailName).firstMatch
        XCTAssertTrue(rail.waitForExistence(timeout: 90), "The fresh article's reading rail is not in Mobile Safari's accessibility tree")
        XCTAssertTrue(rail.isHittable, "The reading rail is not visible before the native drag")
        capture("DMR-before-native-scroll")

        // Use the middle of the actual application surface, away from the OS
        // edges and the fixed rail. No JS scrolling or synthetic DOM event is
        // used. A completed XCUITest command alone never satisfies the gate.
        let start = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.74))
        let end = safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.38))
        start.press(forDuration: 0.08, thenDragTo: end)
        // Allow momentum and Safari's browser chrome to settle. The Node side
        // independently requires a measured scroll and never retries the drag.
        Thread.sleep(forTimeInterval: 1)
        capture("DMR-after-native-scroll")
        XCTAssertTrue(rail.isHittable, "The reading rail is not visible after the native drag")
        rail.tap()
        Thread.sleep(forTimeInterval: 1)
        capture("DMR-after-native-rail-tap")

        // The harness then opens the safe scene URL in the same normal Safari.
        // It only navigates: all interactions below are native XCUITest input,
        // and the independent page observer must see the trusted events/state.
        // XCTest can append native state to a web label. Require the complete
        // expected scene-specific name, but do not require it to be the entire
        // AX label. The independent observer still validates the exact touched
        // summary and its trusted input, so a broader container cannot pass.
        let description = "Опоры · 6 — сцена «День 10 909»"
        let predicate = NSPredicate(format: "label CONTAINS %@", description)
        let button = safari.buttons.matching(predicate).firstMatch
        let other = safari.descendants(matching: .any).matching(predicate).firstMatch
        let foundButton = button.waitForExistence(timeout: 65)
        let support = foundButton ? button : other
        if !foundButton && !other.waitForExistence(timeout: 10) {
            // Preserve actual AX names and a screenshot as failure diagnostics;
            // the DOM observer alone cannot prove Safari exposed the control.
            let hierarchy = safari.debugDescription
            let matches = hierarchy.components(separatedBy: "\n").filter { $0.localizedCaseInsensitiveContains("опоры") || $0.localizedCaseInsensitiveContains("10909") || $0.localizedCaseInsensitiveContains("10 909") }
            print("DMR scene-related AX entries: \(matches.prefix(30).joined(separator: "\n"))")
            print("DMR Safari AX hierarchy: \(String(hierarchy.prefix(12000)))")
            capture("DMR-scene-disclosure-missing")
            XCTFail("Scene disclosure with its complete expected name is absent from Safari's accessibility tree")
            return
        }
        // Hash scrolling and Safari chrome can still be settling when the AX
        // node appears. XCTest's isHittable/activation-point resolver reported
        // an invalid point on 683fc54 even though the independent observer and
        // screenshot showed the control in the viewport. Use an explicit native
        // coordinate based on the AX frame, not a DOM click or synthetic event.
        // The independent observer still requires a real touch on this exact
        // visible control and verifies its open state; this is not an iOS
        // VoiceOver test and does not diagnose XCTest's AX resolver failure.
        Thread.sleep(forTimeInterval: 3)
        capture("DMR-scene-before-support")
        tapVisibleCenter(support, in: safari, name: "Scene disclosure")
        // The same evidence name also appears farther down the register. Match
        // the scene-scoped accessible name, not the first similarly named link.
        let linkName = "«День 10 909» — опора сцены «День 10 909»"
        let link = safari.links.matching(NSPredicate(format: "label CONTAINS %@", linkName)).firstMatch
        XCTAssertTrue(link.waitForExistence(timeout: 20), "Opening the scene disclosure did not expose its evidence link")
        Thread.sleep(forTimeInterval: 1)
        capture("DMR-scene-support-open")
        tapVisibleCenter(link, in: safari, name: "Scene evidence link")
        Thread.sleep(forTimeInterval: 2)
        capture("DMR-scene-evidence")

        // The harness returns to a fresh FULL article after the evidence
        // screenshot. Its only automatic action is navigation to FULL: this
        // test performs the one native NONE tap, and the passive observer must
        // independently see touchstart/end, a trusted click and the exact NONE
        // server projection. XCTest success or the screenshot is not enough.
        // The visible reading rail uniquely distinguishes the article from the
        // scene page. On e07dd23 the observer saw the returned FULL article but
        // XCTest did not find a different, FULL-only link; do not assume that
        // unrelated link is exposed in Mobile Safari's accessibility tree.
        waitForBarrier("spoiler")
        let returnedRail = safari.buttons.matching(readingRailName).firstMatch
        XCTAssertTrue(returnedRail.waitForExistence(timeout: 90), "The article's reading rail did not return after the scene")
        // The label is visually uppercased by CSS. Match its accessible text
        // without assuming casing; still require a real link in Safari's AX tree.
        let noSpoilers = safari.links.matching(NSPredicate(format: "label CONTAINS[cd] %@", "Без спойлеров")).firstMatch
        if !noSpoilers.waitForExistence(timeout: 20) {
            // Keep a bounded hierarchy for diagnosing role/name mismatches.
            print("DMR Safari AX hierarchy: \(String(safari.debugDescription.prefix(16000)))")
            XCTFail("The NONE spoiler option is absent from Mobile Safari's accessibility tree")
            return
        }
        Thread.sleep(forTimeInterval: 2)
        capture("DMR-spoiler-before-full")
        tapVisibleCenter(noSpoilers, in: safari, name: "NONE spoiler option")
        // A screenshot after input is diagnostic, not a projection assertion.
        // The independent observer strictly requires the new NONE document,
        // its exact SSR sections and the trusted uninterrupted touch + click.
        Thread.sleep(forTimeInterval: 5)
        capture("DMR-spoiler-after-input")
    }

    @MainActor
    private func waitForBarrier(_ stage: String) {
        guard let address = ProcessInfo.processInfo.environment["DMR_BARRIER_URL"],
              var components = URLComponents(string: address) else {
            XCTFail("Native readiness barrier URL was not supplied to the test runner")
            return
        }
        components.queryItems = (components.queryItems ?? []) + [URLQueryItem(name: "stage", value: stage)]
        guard let url = components.url else { XCTFail("Invalid native readiness barrier URL"); return }
        let deadline = Date().addingTimeInterval(100)
        while Date() < deadline {
            let response = BarrierStatus()
            let done = DispatchSemaphore(value: 0)
            var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 5)
            request.httpMethod = "GET"
            let task = URLSession.shared.dataTask(with: request) { _, result, _ in
                response.set((result as? HTTPURLResponse)?.statusCode ?? 0)
                done.signal()
            }
            task.resume()
            if done.wait(timeout: .now() + 6) == .timedOut { task.cancel() }
            let status = response.get()
            if status == 200 { return }
            if status >= 400 { XCTFail("Native readiness barrier rejected \(stage): HTTP \(status)"); return }
            Thread.sleep(forTimeInterval: 0.25)
        }
        XCTFail("Timed out waiting for native readiness stage \(stage)")
    }

    @MainActor
    private func waitForPageMarker(_ text: String, in app: XCUIApplication, name: String) {
        // The visible, route-specific text is not an instruction to click it.
        // The independent observer also verifies the exact URL and a new page.
        let marker = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[cd] %@", text)).firstMatch
        XCTAssertTrue(marker.waitForExistence(timeout: 90), "The \(name) page did not arrive in Safari's accessibility tree")
    }

    @MainActor
    private func verifyMenu(in app: XCUIApplication, screenshot: String) {
        let closed = app.buttons.matching(NSPredicate(format: "label ==[cd] %@", "Меню")).firstMatch
        XCTAssertTrue(closed.waitForExistence(timeout: 60), "The hydrated menu button is absent")
        // Let the passive observer record the ready state before the one tap.
        Thread.sleep(forTimeInterval: 2)
        tapVisibleCenter(closed, in: app, name: "Open menu")
        let opened = app.buttons.matching(NSPredicate(format: "label ==[cd] %@", "Закрыть")).firstMatch
        XCTAssertTrue(opened.waitForExistence(timeout: 20), "The menu button did not expose its open state")
        capture(screenshot)
        tapVisibleCenter(opened, in: app, name: "Close menu")
        XCTAssertTrue(closed.waitForExistence(timeout: 20), "The menu did not return to the closed state")
    }

    @MainActor
    private func tapVisibleCenter(_ element: XCUIElement, in app: XCUIApplication, name: String) {
        let frame = element.frame
        let center = CGPoint(x: frame.midX, y: frame.midY)
        let appFrame = app.frame
        print("DMR native coordinate: \(name), frame=\(frame), app=\(appFrame)")
        XCTAssertGreaterThan(frame.width, 0, "\(name) must have a nonempty native accessibility frame")
        XCTAssertGreaterThan(frame.height, 0, "\(name) must have a nonempty native accessibility frame")
        XCTAssertTrue(appFrame.contains(center), "\(name) accessibility frame must intersect the native screen: \(frame)")
        // Use the accessibility element's built-in native tap rather than a
        // separately resolved coordinate tap. On the iOS 26.4 CI Simulator the
        // coordinate produced real trusted touchstart/touchend on the correct
        // button but WebKit emitted no click. XCTest's AX-targeted tap is still
        // a single real native interaction: the frame guard above remains,
        // and the independent observer must prove trusted touchstart, touchend,
        // click and the actual expanded/open/closed menu states. No retries,
        // DOM click injection or success based on the XCTest command alone.
        element.tap()
    }

    @MainActor
    private func capture(_ name: String) {
        let attachment = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }
}
