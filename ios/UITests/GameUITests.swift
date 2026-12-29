import XCTest

/// Plays the real app in the simulator. Screenshots go to SHOTS_DIR (CI uploads them).
final class GameUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() {
        continueAfterFailure = false
        XCUIDevice.shared.orientation = .portrait
    }

    private func control(_ text: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS[c] %@", text)).firstMatch
    }

    private func see(_ text: String, file: StaticString = #filePath, line: UInt = #line) {
        XCTAssertTrue(control(text).waitForExistence(timeout: 30), "no \"\(text)\" on screen", file: file, line: line)
    }

    private func tap(_ text: String, file: StaticString = #filePath, line: UInt = #line) {
        see(text, file: file, line: line)
        control(text).tap()
    }

    private func shot(_ name: String) throws {
        Thread.sleep(forTimeInterval: 1.5)
        guard let folder = ProcessInfo.processInfo.environment["SHOTS_DIR"] else { return }
        try XCUIScreen.main.screenshot().pngRepresentation.write(to: URL(fileURLWithPath: folder).appendingPathComponent("\(name).png"))
    }

    func testStoryIsMadeAndKept() throws {
        app.launch()
        see("Make your challenger")
        try shot("1-title")
        tap("Make your challenger")
        for _ in 0..<4 { tap("More Might") }
        for _ in 0..<4 { tap("More Vigor") }
        try shot("2-challenger")
        tap("Begin your story")
        see("Enter the arena")
        try shot("3-quarter")
        tap("Enter the arena")
        try shot("4-arena")

        app.terminate()
        app.launch()
        see("Continue")
        try shot("5-continue")
    }
}
