// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "CapacitorHandwriting",
    platforms: [.iOS(.v16)],
    products: [
        .library(name: "CapacitorHandwriting", targets: ["HandwritingPlugin"])
    ],
    dependencies: [
        .package(name: "capacitor-ios", path: "../../ios/App/CapApp-SPM/symlinks/capacitor-ios")
    ],
    targets: [
        .target(
            name: "HandwritingPlugin",
            dependencies: [.product(name: "Capacitor", package: "capacitor-ios")],
            path: "ios/Sources/HandwritingPlugin")
    ]
)
