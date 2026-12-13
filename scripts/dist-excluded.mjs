// Artifacts built into dist/ but deliberately not shipped in release archives.
// Both the archive (makedist.mjs) and the generated dist/README.md take this
// list from here, so they cannot drift apart.
export const excludedArtifacts = new Set(["latid2mukha.js"]);
