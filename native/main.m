// 墨记 iOS shell.
// A full-screen WKWebView that serves the bundled web app from moji://localhost/,
// plus two native helpers the page calls through window.Capacitor.Plugins.Handwriting:
//   recognize({image, languages}) -> {text}   on-device handwriting recognition (Apple Vision)
//   shareFile({filename, data})   -> {completed}  writes a temp file and opens the share sheet
// Plain Objective-C on purpose: it compiles on Linux with clang + ld64.lld against an iOS SDK.

#import <UIKit/UIKit.h>
#import <WebKit/WebKit.h>
#import <Vision/Vision.h>

typedef void (^MJReply)(id _Nullable reply, NSString *_Nullable errorMessage);

static NSString *const MJScheme = @"moji";
static NSString *const MJStartURL = @"moji://localhost/index.html";

static UIColor *MJDeskColor(void) {
    return [UIColor colorWithDynamicProvider:^UIColor *(UITraitCollection *tc) {
        if (tc.userInterfaceStyle == UIUserInterfaceStyleDark) {
            return [UIColor colorWithRed:0x18 / 255.0 green:0x18 / 255.0 blue:0x1a / 255.0 alpha:1];
        }
        return [UIColor colorWithRed:0xe7 / 255.0 green:0xe4 / 255.0 blue:0xdf / 255.0 alpha:1];
    }];
}

#pragma mark - Bundled files over moji://localhost/

@interface MJSchemeHandler : NSObject <WKURLSchemeHandler>
@end

@implementation MJSchemeHandler

static NSString *MJMimeType(NSString *ext) {
    static NSDictionary<NSString *, NSString *> *map;
    static dispatch_once_t once;
    dispatch_once(&once, ^{
        map = @{
            @"html": @"text/html; charset=utf-8",
            @"js": @"text/javascript; charset=utf-8",
            @"mjs": @"text/javascript; charset=utf-8",
            @"css": @"text/css; charset=utf-8",
            @"json": @"application/json; charset=utf-8",
            @"svg": @"image/svg+xml",
            @"png": @"image/png",
            @"jpg": @"image/jpeg",
            @"jpeg": @"image/jpeg",
            @"webp": @"image/webp",
            @"woff2": @"font/woff2",
            @"wasm": @"application/wasm",
            @"txt": @"text/plain; charset=utf-8",
        };
    });
    return map[ext.lowercaseString] ?: @"application/octet-stream";
}

- (void)webView:(WKWebView *)webView startURLSchemeTask:(id<WKURLSchemeTask>)task {
    NSURL *url = task.request.URL;
    NSString *path = url.path.length ? url.path : @"/";
    if ([path hasSuffix:@"/"]) path = [path stringByAppendingString:@"index.html"];

    NSString *root = [[[NSBundle mainBundle].resourcePath stringByAppendingPathComponent:@"www"] stringByStandardizingPath];
    NSString *file = [[root stringByAppendingPathComponent:path] stringByStandardizingPath];
    NSData *data = nil;
    if ([file hasPrefix:[root stringByAppendingString:@"/"]]) {
        data = [NSData dataWithContentsOfFile:file];
    }

    NSInteger status = data ? 200 : 404;
    NSString *type = data ? MJMimeType(file.pathExtension) : @"text/plain; charset=utf-8";
    if (!data) data = [@"Not found" dataUsingEncoding:NSUTF8StringEncoding];

    NSDictionary *headers = @{
        @"Content-Type": type,
        @"Content-Length": [NSString stringWithFormat:@"%lu", (unsigned long)data.length],
        @"Cache-Control": @"no-cache",
    };
    NSHTTPURLResponse *response = [[NSHTTPURLResponse alloc] initWithURL:url
                                                              statusCode:status
                                                             HTTPVersion:@"HTTP/1.1"
                                                            headerFields:headers];
    [task didReceiveResponse:response];
    [task didReceiveData:data];
    [task didFinish];
}

- (void)webView:(WKWebView *)webView stopURLSchemeTask:(id<WKURLSchemeTask>)task {
}

@end

#pragma mark - Handwriting recognition helpers

static BOOL MJIsCJK(unichar c) {
    return (c >= 0x3000 && c <= 0x303F) || (c >= 0x3400 && c <= 0x4DBF) ||
           (c >= 0x4E00 && c <= 0x9FFF) || (c >= 0xFF00 && c <= 0xFFEF);
}

// Vision returns fragments with normalized boxes (origin bottom-left).
// Group them into rows top -> bottom, each row left -> right.
static NSString *MJJoinLines(NSArray<VNRecognizedTextObservation *> *results) {
    NSMutableArray<NSDictionary *> *items = [NSMutableArray array];
    for (VNRecognizedTextObservation *obs in results) {
        VNRecognizedText *best = [obs topCandidates:1].firstObject;
        if (best.string.length) {
            [items addObject:@{@"r": [NSValue valueWithCGRect:obs.boundingBox], @"s": best.string}];
        }
    }
    [items sortUsingComparator:^NSComparisonResult(NSDictionary *a, NSDictionary *b) {
        CGFloat ya = CGRectGetMidY([a[@"r"] CGRectValue]), yb = CGRectGetMidY([b[@"r"] CGRectValue]);
        if (ya > yb) return NSOrderedAscending;
        if (ya < yb) return NSOrderedDescending;
        return NSOrderedSame;
    }];

    NSMutableArray<NSMutableArray<NSDictionary *> *> *rows = [NSMutableArray array];
    for (NSDictionary *item in items) {
        CGRect r = [item[@"r"] CGRectValue];
        NSMutableArray<NSDictionary *> *last = rows.lastObject;
        if (last) {
            CGRect ref = [last.firstObject[@"r"] CGRectValue];
            CGFloat limit = MIN(ref.size.height, r.size.height) * 0.5;
            if (fabs(CGRectGetMidY(ref) - CGRectGetMidY(r)) < limit) {
                [last addObject:item];
                continue;
            }
        }
        [rows addObject:[NSMutableArray arrayWithObject:item]];
    }

    NSMutableArray<NSString *> *lines = [NSMutableArray array];
    for (NSMutableArray<NSDictionary *> *row in rows) {
        [row sortUsingComparator:^NSComparisonResult(NSDictionary *a, NSDictionary *b) {
            CGFloat xa = CGRectGetMinX([a[@"r"] CGRectValue]), xb = CGRectGetMinX([b[@"r"] CGRectValue]);
            if (xa < xb) return NSOrderedAscending;
            if (xa > xb) return NSOrderedDescending;
            return NSOrderedSame;
        }];
        NSMutableString *line = [NSMutableString string];
        for (NSDictionary *item in row) {
            NSString *s = item[@"s"];
            if (line.length && s.length) {
                unichar a = [line characterAtIndex:line.length - 1];
                unichar b = [s characterAtIndex:0];
                if (!MJIsCJK(a) && !MJIsCJK(b)) [line appendString:@" "];
            }
            [line appendString:s];
        }
        [lines addObject:line];
    }
    return [lines componentsJoinedByString:@"\n"];
}

static NSData *MJDecodeBase64(id value) {
    if (![value isKindOfClass:[NSString class]]) return nil;
    return [[NSData alloc] initWithBase64EncodedString:value options:NSDataBase64DecodingIgnoreUnknownCharacters];
}

#pragma mark - Main view controller

@interface MJViewController : UIViewController <WKScriptMessageHandlerWithReply, WKNavigationDelegate, WKUIDelegate>
@property (nonatomic, strong) WKWebView *webView;
@end

@implementation MJViewController

- (void)loadView {
    WKWebViewConfiguration *config = [[WKWebViewConfiguration alloc] init];
    [config setURLSchemeHandler:[[MJSchemeHandler alloc] init] forURLScheme:MJScheme];
    config.websiteDataStore = [WKWebsiteDataStore defaultDataStore];
    config.allowsInlineMediaPlayback = YES;

    WKUserContentController *content = [[WKUserContentController alloc] init];
    [content addScriptMessageHandlerWithReply:self contentWorld:[WKContentWorld pageWorld] name:@"moji"];
    NSString *bridge =
        @"(function(){"
         "var h=window.webkit&&window.webkit.messageHandlers&&window.webkit.messageHandlers.moji;"
         "if(!h)return;"
         "function call(m,a){return h.postMessage({method:m,args:a||{}});}"
         "window.Capacitor={isNativePlatform:function(){return true;},getPlatform:function(){return 'ios';},"
         "Plugins:{Handwriting:{"
         "recognize:function(o){return call('recognize',o);},"
         "shareFile:function(o){return call('shareFile',o);}"
         "}}};"
         "})();";
    [content addUserScript:[[WKUserScript alloc] initWithSource:bridge
                                                  injectionTime:WKUserScriptInjectionTimeAtDocumentStart
                                               forMainFrameOnly:YES]];
    config.userContentController = content;

    WKWebView *web = [[WKWebView alloc] initWithFrame:CGRectZero configuration:config];
    web.navigationDelegate = self;
    web.UIDelegate = self;
    web.allowsLinkPreview = NO;
    web.opaque = NO;
    web.backgroundColor = MJDeskColor();
    web.scrollView.backgroundColor = MJDeskColor();
    web.scrollView.contentInsetAdjustmentBehavior = UIScrollViewContentInsetAdjustmentNever;
    web.scrollView.scrollEnabled = NO;
    web.scrollView.bounces = NO;
    // Allow Safari Web Inspector on iOS 16.4+ (property missing from older SDKs).
    if ([web respondsToSelector:NSSelectorFromString(@"setInspectable:")]) {
        [web setValue:@YES forKey:@"inspectable"];
    }
    self.webView = web;
    self.view = web;
}

- (void)viewDidLoad {
    [super viewDidLoad];
    [self.webView loadRequest:[NSURLRequest requestWithURL:[NSURL URLWithString:MJStartURL]]];
}

// Writing near the bottom edge with Apple Pencil should not trigger the home gesture first.
- (UIRectEdge)preferredScreenEdgesDeferringSystemGestures {
    return UIRectEdgeBottom;
}

#pragma mark Bridge

- (void)userContentController:(WKUserContentController *)controller
      didReceiveScriptMessage:(WKScriptMessage *)message
                 replyHandler:(void (^)(id _Nullable, NSString *_Nullable))replyHandler {
    NSDictionary *body = [message.body isKindOfClass:[NSDictionary class]] ? message.body : @{};
    NSString *method = [body[@"method"] isKindOfClass:[NSString class]] ? body[@"method"] : @"";
    NSDictionary *args = [body[@"args"] isKindOfClass:[NSDictionary class]] ? body[@"args"] : @{};
    if ([method isEqualToString:@"recognize"]) {
        [self recognize:args reply:replyHandler];
    } else if ([method isEqualToString:@"shareFile"]) {
        [self shareFile:args reply:replyHandler];
    } else {
        replyHandler(nil, @"未知的调用");
    }
}

- (void)recognize:(NSDictionary *)args reply:(MJReply)reply {
    NSData *data = MJDecodeBase64(args[@"image"]);
    UIImage *image = data ? [UIImage imageWithData:data] : nil;
    if (!image.CGImage) {
        reply(nil, @"图片数据无效");
        return;
    }
    NSArray *wanted = [args[@"languages"] isKindOfClass:[NSArray class]] ? args[@"languages"] : @[@"zh-Hans", @"en-US"];

    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{
        VNRecognizeTextRequest *request = [[VNRecognizeTextRequest alloc] init];
        request.recognitionLevel = VNRequestTextRecognitionLevelAccurate;
        request.usesLanguageCorrection = YES;
        // Revision 3 (iOS 16+) is the one with good Chinese support.
        if ([[NSProcessInfo processInfo] isOperatingSystemAtLeastVersion:(NSOperatingSystemVersion){16, 0, 0}]) {
            request.revision = 3;
        }
        NSArray<NSString *> *supported = [request supportedRecognitionLanguagesAndReturnError:nil];
        NSMutableArray<NSString *> *languages = [NSMutableArray array];
        for (id lang in wanted) {
            if ([lang isKindOfClass:[NSString class]] && (!supported || [supported containsObject:lang])) {
                [languages addObject:lang];
            }
        }
        if (languages.count) request.recognitionLanguages = languages;

        VNImageRequestHandler *handler = [[VNImageRequestHandler alloc] initWithCGImage:image.CGImage options:@{}];
        NSError *error = nil;
        BOOL ok = [handler performRequests:@[request] error:&error];
        NSString *text = ok ? MJJoinLines(request.results ?: @[]) : nil;
        dispatch_async(dispatch_get_main_queue(), ^{
            if (ok) {
                reply(@{@"text": text ?: @""}, nil);
            } else {
                reply(nil, [NSString stringWithFormat:@"识别失败：%@", error.localizedDescription ?: @"未知错误"]);
            }
        });
    });
}

- (void)shareFile:(NSDictionary *)args reply:(MJReply)reply {
    NSData *data = MJDecodeBase64(args[@"data"]);
    if (!data) {
        reply(nil, @"文件数据无效");
        return;
    }
    NSString *name = [args[@"filename"] isKindOfClass:[NSString class]] ? args[@"filename"] : @"export.png";
    name = [[name stringByReplacingOccurrencesOfString:@"/" withString:@"-"] stringByReplacingOccurrencesOfString:@":" withString:@"-"];
    if (!name.length) name = @"export";

    NSURL *dir = [[NSURL fileURLWithPath:NSTemporaryDirectory() isDirectory:YES] URLByAppendingPathComponent:@"share" isDirectory:YES];
    [[NSFileManager defaultManager] createDirectoryAtURL:dir withIntermediateDirectories:YES attributes:nil error:nil];
    NSURL *fileURL = [dir URLByAppendingPathComponent:name];
    NSError *error = nil;
    if (![data writeToURL:fileURL options:NSDataWritingAtomic error:&error]) {
        reply(nil, [NSString stringWithFormat:@"无法写入文件：%@", error.localizedDescription ?: @""]);
        return;
    }

    UIActivityViewController *sheet = [[UIActivityViewController alloc] initWithActivityItems:@[fileURL] applicationActivities:nil];
    UIPopoverPresentationController *popover = sheet.popoverPresentationController;
    if (popover) {  // iPad needs an anchor
        CGRect b = self.view.bounds;
        popover.sourceView = self.view;
        popover.sourceRect = CGRectMake(CGRectGetMaxX(b) - 80, self.view.safeAreaInsets.top + 40, 1, 1);
        popover.permittedArrowDirections = UIPopoverArrowDirectionUp;
    }
    __block BOOL answered = NO;
    sheet.completionWithItemsHandler = ^(UIActivityType type, BOOL completed, NSArray *items, NSError *err) {
        if (answered) return;
        answered = YES;
        reply(@{@"completed": @(completed)}, nil);
    };
    UIViewController *presenter = self;
    while (presenter.presentedViewController) presenter = presenter.presentedViewController;
    [presenter presentViewController:sheet animated:YES completion:nil];
}

#pragma mark Navigation

- (void)webView:(WKWebView *)webView
    decidePolicyForNavigationAction:(WKNavigationAction *)action
                    decisionHandler:(void (^)(WKNavigationActionPolicy))decisionHandler {
    NSURL *url = action.request.URL;
    NSString *scheme = url.scheme.lowercaseString ?: @"";
    BOOL external = [@[@"http", @"https", @"mailto", @"tel"] containsObject:scheme];
    if (external && (action.targetFrame == nil || action.targetFrame.isMainFrame)) {
        [[UIApplication sharedApplication] openURL:url options:@{} completionHandler:nil];
        decisionHandler(WKNavigationActionPolicyCancel);
        return;
    }
    decisionHandler(WKNavigationActionPolicyAllow);
}

- (WKWebView *)webView:(WKWebView *)webView
    createWebViewWithConfiguration:(WKWebViewConfiguration *)configuration
               forNavigationAction:(WKNavigationAction *)action
                    windowFeatures:(WKWindowFeatures *)features {
    NSURL *url = action.request.URL;
    if (url) [[UIApplication sharedApplication] openURL:url options:@{} completionHandler:nil];
    return nil;
}

// iOS may kill the web content process under memory pressure: bring the page back.
- (void)webViewWebContentProcessDidTerminate:(WKWebView *)webView {
    [webView reload];
}

@end

#pragma mark - App lifecycle (scene based)

@interface MJSceneDelegate : UIResponder <UIWindowSceneDelegate>
@property (nonatomic, strong) UIWindow *window;
@end

@implementation MJSceneDelegate

- (void)scene:(UIScene *)scene willConnectToSession:(UISceneSession *)session options:(UISceneConnectionOptions *)options {
    if (![scene isKindOfClass:[UIWindowScene class]]) return;
    UIWindow *window = [[UIWindow alloc] initWithWindowScene:(UIWindowScene *)scene];
    window.backgroundColor = MJDeskColor();
    window.rootViewController = [[MJViewController alloc] init];
    self.window = window;
    [window makeKeyAndVisible];
}

@end

@interface MJAppDelegate : UIResponder <UIApplicationDelegate>
@end

@implementation MJAppDelegate

- (BOOL)application:(UIApplication *)application didFinishLaunchingWithOptions:(NSDictionary *)options {
    return YES;
}

- (UISceneConfiguration *)application:(UIApplication *)application
    configurationForConnectingSceneSession:(UISceneSession *)session
                                   options:(UISceneConnectionOptions *)options {
    UISceneConfiguration *config = [[UISceneConfiguration alloc] initWithName:@"Default" sessionRole:session.role];
    config.delegateClass = [MJSceneDelegate class];
    return config;
}

@end

int main(int argc, char *argv[]) {
    @autoreleasepool {
        return UIApplicationMain(argc, argv, nil, NSStringFromClass([MJAppDelegate class]));
    }
}
