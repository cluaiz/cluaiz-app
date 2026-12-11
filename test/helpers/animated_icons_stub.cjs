// Stub for the App's animated icon registry (src/components/animate-ui/icons, which re-exports
// packages/sdk/src/icons/animated). The real registry pulls in lottie and @animateicons components that
// need a browser, so node harnesses supply its `Icons` export instead. Each icon renders as its own name,
// or as the name a harness already gives that icon (for example its old Lucide stub map).
exports.animatedIcons = (names = {}) => ({
    Icons: new Proxy({}, { get: (_, name) => typeof name === 'string' ? (names[name] ?? name) : undefined }),
});
