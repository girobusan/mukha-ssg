const { test } = require("node:test");
const assert = require("node:assert/strict");

const { DEFAULT_PORT, parsePort } = require("../.test-build/source.cjs");

test("parsePort uses the default for omitted and empty values", () => {
  for (const value of [undefined, null, ""]) {
    assert.deepEqual(parsePort(value), {
      port: DEFAULT_PORT,
      notice: null,
    });
  }
});

test("parsePort accepts a normal port and trims the value", () => {
  assert.deepEqual(parsePort("8080"), { port: 8080, notice: null });
  assert.deepEqual(parsePort(" 5000 "), { port: 5000, notice: null });
  assert.deepEqual(parsePort(3000), { port: 3000, notice: null });
});

test("parsePort preserves zero as the OS-assigned port request", () => {
  assert.deepEqual(parsePort("0"), { port: 0, notice: null });
  assert.deepEqual(parsePort(0), { port: 0, notice: null });
});

test("parsePort falls back for non-integer and non-numeric values", () => {
  assert.deepEqual(parsePort("nope"), {
    port: DEFAULT_PORT,
    notice: `Invalid port "nope", using ${DEFAULT_PORT}.`,
  });
  assert.deepEqual(parsePort("12.5"), {
    port: DEFAULT_PORT,
    notice: `Invalid port "12.5", using ${DEFAULT_PORT}.`,
  });
});

test("parsePort rejects ports outside the allowed range", () => {
  assert.deepEqual(parsePort("-1"), {
    port: DEFAULT_PORT,
    notice: `Port -1 is out of range (1-65535), using ${DEFAULT_PORT}.`,
  });
  assert.deepEqual(parsePort("65536"), {
    port: DEFAULT_PORT,
    notice: `Port 65536 is out of range (1-65535), using ${DEFAULT_PORT}.`,
  });
});

test("parsePort rejects privileged ports", () => {
  assert.deepEqual(parsePort("1023"), {
    port: DEFAULT_PORT,
    notice: `Port 1023 requires administrator rights, using ${DEFAULT_PORT}.`,
  });
  assert.deepEqual(parsePort("1024"), { port: 1024, notice: null });
});
