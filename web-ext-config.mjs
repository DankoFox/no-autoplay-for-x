// Files that live in the repo but must not ship inside the signed add-on.
// `ignoreFiles` is a global web-ext option, so it applies to both build and run.
export default {
    ignoreFiles: [
        'store',               // AMO listing artwork (uploaded separately)
        'store/**',
        'twitter_new_svg.svg', // raw icon-generator output
        'AGENTS.md',           // developer documentation
        'STORE.md',            // AMO listing copy
        'web-ext-artifacts/**',
        'web-ext-config.mjs',
    ],
};
