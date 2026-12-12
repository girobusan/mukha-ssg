const path = require("path");
// const LicensePlugin = require("webpack-license-plugin");
const webpack = require("webpack");
const pkg = require("./package.json");
const TerserPlugin = require("terser-webpack-plugin");
console.log("Build js api client...");

const commonSettings = {
  module: {
    rules: [
      {
        test: /\.svg$/,
        resourceQuery: /raw/,
        type: "asset/source",
      },
      {
        test: /\.js$/,
        resourceQuery: /raw/,
        type: "asset/source",
      },

      {
        test: /\.svg$/,
        resourceQuery: { not: [/raw/] },
        type: "asset/inline",
      },
      {
        test: /\.htm$/,
        resourceQuery: /raw/,
        type: "asset/source",
      },

      {
        test: /\.(less|css|scss)$/,
        use: ["style-loader", "css-loader", "sass-loader"],
      },
      {
        test: /\.m?js$/,
        exclude: /(node_modules|bower_components)/,
        use: {
          loader: "babel-loader",
        },
      },
      {
        test: /\.(woff|ttf)$/,
        use: [
          {
            loader: "file-loader",
            options: {
              name: "fonts/[name].[ext]",
            },
          },
        ],
      },
    ],
  },
};

module.exports = function(_, argv) {
  // let builddir = argv.mode == "production" ? "prebuild" : "";
  let builddir = "src/lib/js_api/prebuild";

  const browserPart = {
    watch: argv.mode != "production",
    resolve: {
      alias: {
        // Force all modules to evaluate against the exact same root installation
        preact: path.resolve(__dirname, "node_modules/preact"),
        "preact/hooks": path.resolve(__dirname, "node_modules/preact/hooks"),

        // If you are using preact/compat to act as React, ensure these are aliased too
        react: path.resolve(__dirname, "node_modules/preact/compat"),
        "react-dom": path.resolve(__dirname, "node_modules/preact/compat"),
        "react/jsx-runtime": path.resolve(
          __dirname,
          "node_modules/preact/jsx-runtime",
        ),
      },
    },
    optimization: {
      minimize: argv.mode === "production" ? true : false,
      minimizer: [
        new TerserPlugin({
          terserOptions: {
            format: {
              comments: false,
              max_line_len: 120,
              // preamble: "#!/usr/bin/env node",
            },
          },
          extractComments: false,
        }),
      ],
    },
    target: "web",

    mode: argv.mode,
    entry: {
      // Embedded into the server bundle as a raw string (`?raw` in
      // src/lib/js_api/index.js), so it has to be built before `npm run build`.
      // The standalone search client is NOT built here: webpack.config.js
      // builds it into dist/ as `search_client.js` (browser part).
      js_api_client: "./src/lib/js_api/client.js",
    },
    devtool: argv.mode != "production" ? "inline-source-map" : false,

    output: {
      filename: "[name].js",
      path: path.resolve(__dirname, builddir, ""),
    },

    plugins: [
      // new LicensePlugin({
      //   excludedPackageTest: (n, v) => {
      //     const nms = ["unidecode"];
      //     return nms.indexOf(n) != -1;
      //   },
      // }),
      new webpack.DefinePlugin({
        // Definitions...
        VERSION: JSON.stringify(pkg.version),
        PREACTVER: JSON.stringify(
          pkg.devDependencies.preact.replace(/[^0-9.,]/g, ""),
        ),
        BUILDDATE: new Date().toISOString(),
      }),
    ],
  };

  return [Object.assign({}, commonSettings, browserPart)];
};
