// Stub for the animated icon registry (packages/ui/src/icon/animated). The real registry pulls in lottie and @animateicons components that
// need a browser, so node harnesses supply its `Icons` export instead. Each icon renders as its own name,
// or as the name a harness already gives that icon (for example its old Lucide stub map).
exports.animatedIcons = (names = {}) => ({
    Icons: new Proxy({}, { get: (_, name) => typeof name === 'string' ? (names[name] ?? name) : undefined }),
});

// Stub for @cluaiz/ui/icon, which features import animated icons from by name.
// Same rule: each icon renders as its own name, or as the name the harness gives it.
exports.namedIcons = (names = {}) => new Proxy({}, {
    get: (_, name) => {
        if (name === '__esModule') return true;
        if (name === 'Lucide') return exports.namedIcons(names);
        return typeof name === 'string' ? (names[name] ?? name) : undefined;
    },
});
