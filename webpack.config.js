const path = require("path");
// const WebpackShellPlugin = require("webpack-shell-plugin-next");
// const HtmlWebpackPlugin = require("html-webpack-plugin");
// const MiniCssExtractPlugin = require("mini-css-extract-plugin");
const LicensePlugin = require("webpack-license-plugin");
const webpack = require("webpack");
const pkg = require("./package.json");
const TerserPlugin = require("terser-webpack-plugin");

// Files under site_tpl are template payload, not code to be compiled. They are
// imported as raw strings by src/lib/make_site.js.
const siteTemplatePath = /[\\/]site_tpl[\\/]/;

const commonSettings = {
  module: {
    rules: [
      {
        test: siteTemplatePath,
        type: "asset/source",
      },
      {
        test: /\.svg$/,
        resourceQuery: /raw/,
        exclude: siteTemplatePath,
        type: "asset/source",
      },
      {
        test: /\.js$/,
        resourceQuery: /raw/,
        exclude: siteTemplatePath,
        type: "asset/source",
      },

      {
        test: /\.svg$/,
        resourceQuery: { not: [/raw/] },
        exclude: siteTemplatePath,
        type: "asset/inline",
      },
      {
        test: /\.htm$/,
        resourceQuery: /raw/,
        exclude: siteTemplatePath,
        type: "asset/source",
      },

      {
        test: /\.\w+$/,
        resourceQuery: /raw/,
        exclude: siteTemplatePath,
        type: "asset/source",
      },
      {
        test: /\.(less|css|scss)$/,
        exclude: siteTemplatePath,
        use: ["style-loader", "css-loader", "sass-loader"],
      },
      {
        test: /\.m?js$/,
        exclude: [/node_modules|bower_components/, siteTemplatePath],
        use: {
          loader: "babel-loader",
        },
      },
      {
        test: /\.(woff|ttf)$/,
        exclude: siteTemplatePath,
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

module.exports = function (_, argv) {
  let builddir = argv.mode == "production" ? "dist" : "test";

  const nodePart = {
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
    target: "node",

    mode: argv.mode,
    entry: {
      latid2mukha: "./src/latid2mukha.js",
      mukha: "./src/cli.js",
      // "mukha-lunr": "./src/lib/search/indexer_module.js",
    },
    devtool: argv.mode != "production" ? "inline-source-map" : false,

    output: {
      filename: "[name].js",
      path: path.resolve(__dirname, builddir, ""),
    },

    plugins: [
      new LicensePlugin({
        excludedPackageTest: (n, v) => {
          const nms = ["unidecode"];
          return nms.indexOf(n) != -1;
        },
      }),
      new webpack.DefinePlugin({
        // Definitions...
        VERSION: JSON.stringify(pkg.version),
        PREACTVER: JSON.stringify(
          pkg.devDependencies.preact.replace(/[^0-9.,]/g, ""),
        ),
        MODE: argv.mode,
        BUILDDATE: new Date().toISOString(),
      }),
      new webpack.BannerPlugin({
        entryOnly: true,
        banner: "#!/usr/bin/env node",
        raw: true,
      }),
      // new WebpackShellPlugin({
      //   onBuildEnd: ["chmod +x dist/mukha.js", "chmod +x dist/latid2mukha.js"],
      // }),
    ],
  };

  const browserPart = {
    watch: argv.mode != "production",
    optimization: {
      minimize: argv.mode === "production" ? true : false,
      minimizer: [
        new TerserPlugin({
          terserOptions: {
            format: {
              comments: false,
              // max_line_len: 120,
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
      search_client: "./src/lib/search/client.js",
    },
    devtool: argv.mode != "production" ? "inline-source-map" : false,

    output: {
      filename: "[name].js",
      path: path.resolve(__dirname, builddir, ""),
      // path: path.resolve(__dirname, "dist", ""),
    },

    plugins: [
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

  return [
    Object.assign({}, commonSettings, browserPart),
    Object.assign({}, commonSettings, nodePart),
  ];
};
