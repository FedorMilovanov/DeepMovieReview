// PULSE shim: SEXTANT harness expects @sparticuz/chromium; sandbox provides a system Chromium at /tmp/chromium.
module.exports = { executablePath: async () => process.env.CHROME_BIN || '/tmp/chromium', args: [] };
