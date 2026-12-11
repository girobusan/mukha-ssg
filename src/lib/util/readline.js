import fs from "node:fs";

/**
 * Minimal synchronous line reader.
 *
 * `makeSiteAt` asks a short sequence of questions, so a synchronous reader
 * keeps the flow linear. readline-sync did the same job but shelled out to
 * a bundled `read.sh` when it could not reach a TTY, which broke as soon as
 * the code was bundled (the helper stayed behind in node_modules).
 *
 * Returns the entered line with surrounding whitespace removed, or null on
 * end of input (Ctrl+D, closed stdin), which the caller treats as "cancel".
 */
export function makeLineReader(fd = 0) {
  let closed = false;
  return function readLine(prompt) {
    if (prompt) process.stdout.write(prompt);
    if (closed) return null;
    const byte = Buffer.alloc(1);
    const bytes = [];
    while (true) {
      let read;
      try {
        read = fs.readSync(fd, byte, 0, 1, null);
      } catch (e) {
        // EAGAIN on a non-blocking stdin, or a closed descriptor.
        closed = true;
        return bytes.length ? Buffer.from(bytes).toString("utf8").trim() : null;
      }
      if (read === 0) {
        // End of input: flush what we have, then report EOF to the caller.
        closed = true;
        if (bytes.length === 0) return null;
        return Buffer.from(bytes).toString("utf8").trim();
      }
      const code = byte[0];
      if (code === 0x0a) break; // LF ends the line
      if (code === 0x0d) continue; // tolerate CRLF
      bytes.push(code);
    }
    return Buffer.from(bytes).toString("utf8").trim();
  };
}
