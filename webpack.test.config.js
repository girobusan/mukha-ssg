const path = require("path");
const webpack = require("webpack");
const pkg = require("./package.json");

// Tests run in plain Node, but the generator sources rely on webpack for
// module resolution (extensionless imports, mixed ESM/CommonJS). Compile a
// small entry that exposes the functions under test; the test files themselves
// stay unbundled and are executed directly by `node --test`.
module.exports = {
  mode: "development",
  target: "node",
  watch: false,
  entry: path.resolve(__dirname, "tests/_entry.js"),
  module: {
    rules: [
      {
        test: /\.js$/,
        resourceQuery: /raw/,
        type: "asset/source",
      },
    ],
  },
  output: {
    path: path.resolve(__dirname, ".test-build"),
    filename: "source.cjs",
    library: {
      type: "commonjs2",
    },
    clean: true,
  },
  devtool: "source-map",
  plugins: [
    new webpack.DefinePlugin({
      VERSION: JSON.stringify(pkg.version),
      PREACTVER: JSON.stringify(
        pkg.devDependencies.preact.replace(/[^0-9.,]/g, ""),
      ),
      MODE: JSON.stringify("test"),
      BUILDDATE: JSON.stringify("test"),
    }),
  ],
  optimization: {
    minimize: false,
  },
  performance: {
    hints: false,
  },
};
