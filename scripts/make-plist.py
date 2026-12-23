#!/usr/bin/env python3
"""Write the app's Info.plist (binary format) for the Linux-built iOS bundle.

usage: make-plist.py OUTPUT [BUILD_NUMBER] [SDK_VERSION]
"""
import plistlib
import sys

out = sys.argv[1]
build = sys.argv[2] if len(sys.argv) > 2 else "1"
sdk = sys.argv[3] if len(sys.argv) > 3 else "16.4"

all_orientations = [
    "UIInterfaceOrientationPortrait",
    "UIInterfaceOrientationPortraitUpsideDown",
    "UIInterfaceOrientationLandscapeLeft",
    "UIInterfaceOrientationLandscapeRight",
]

info = {
    "CFBundleDevelopmentRegion": "zh_CN",
    "CFBundleDisplayName": "墨记",
    "CFBundleExecutable": "Moji",
    "CFBundleIdentifier": "com.inkpad.moji",
    "CFBundleInfoDictionaryVersion": "6.0",
    "CFBundleName": "Moji",
    "CFBundlePackageType": "APPL",
    "CFBundleShortVersionString": "1.0",
    "CFBundleVersion": build,
    "CFBundleSupportedPlatforms": ["iPhoneOS"],
    "DTPlatformName": "iphoneos",
    "DTPlatformVersion": sdk,
    "DTSDKName": "iphoneos" + sdk,
    "MinimumOSVersion": "15.0",
    "LSRequiresIPhoneOS": True,
    "UIDeviceFamily": [1, 2],
    "UIRequiredDeviceCapabilities": ["arm64"],
    # Empty dict = generated launch screen, so the app runs full screen without a storyboard.
    "UILaunchScreen": {},
    "UIApplicationSceneManifest": {
        "UIApplicationSupportsMultipleScenes": False,
        "UISceneConfigurations": {
            "UIWindowSceneSessionRoleApplication": [
                {"UISceneConfigurationName": "Default", "UISceneDelegateClassName": "MJSceneDelegate"}
            ]
        },
    },
    "UISupportedInterfaceOrientations": [
        "UIInterfaceOrientationPortrait",
        "UIInterfaceOrientationLandscapeLeft",
        "UIInterfaceOrientationLandscapeRight",
    ],
    "UISupportedInterfaceOrientations~ipad": all_orientations,
    "UIViewControllerBasedStatusBarAppearance": True,
    "CFBundleIcons": {
        "CFBundlePrimaryIcon": {
            "CFBundleIconFiles": ["AppIcon60x60", "AppIcon40x40", "AppIcon29x29"],
            "UIPrerenderedIcon": False,
        }
    },
    "CFBundleIcons~ipad": {
        "CFBundlePrimaryIcon": {
            "CFBundleIconFiles": ["AppIcon60x60", "AppIcon76x76", "AppIcon83.5x83.5", "AppIcon40x40", "AppIcon29x29"],
            "UIPrerenderedIcon": False,
        }
    },
    # The page's file picker offers the camera and photo library.
    "NSCameraUsageDescription": "拍照后插入到笔记中",
    "NSPhotoLibraryUsageDescription": "从相册选择图片插入到笔记中",
    "NSPhotoLibraryAddUsageDescription": "把导出的页面保存到相册",
    "NSMicrophoneUsageDescription": "拍摄视频时系统需要麦克风权限（墨记不会录音）",
    "ITSAppUsesNonExemptEncryption": False,
}

with open(out, "wb") as f:
    plistlib.dump(info, f, fmt=plistlib.FMT_BINARY)
