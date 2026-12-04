// Whether the device is Apple's, where the drag's zoom modifier is Cmd,
// since Ctrl and a press there is a right-click, and where the shortcuts
// use Cmd; elsewhere they use Ctrl. Chromium names the platform in
// `userAgentData`, as "macOS" with a lower-case m, so the test ignores
// case, and the others only in the deprecated `navigator.platform`,
// which an iPad gives as "MacIntel".
export const IS_APPLE_PLATFORM = /mac|iphone|ipad|ipod/i.test(
  navigator.userAgentData?.platform ?? navigator.platform,
);
