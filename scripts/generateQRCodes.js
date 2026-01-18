// const QRCode = require("qrcode");
// const fs = require("fs");
// const path = require("path");

// // 🔧 CONFIG (BACKEND URL ONLY)
// const BASE_URL = "http://192.168.1.12:5000"; // backend
// const OUTPUT_DIR = path.join(__dirname, "../qr-codes");
// const TOTAL_TABLES = 2;

// // ensure output dir exists
// fs.mkdirSync(OUTPUT_DIR, { recursive: true });

// (async () => {
//   console.log("📦 Generating QR codes...");

//   for (let tableNo = 1; tableNo <= TOTAL_TABLES; tableNo++) {
//     const qrUrl = `${BASE_URL}/qr/scan/${tableNo}`;
//     const filePath = path.join(OUTPUT_DIR, `table-${tableNo}.png`);

//     await QRCode.toFile(filePath, qrUrl, {
//       width: 600,
//       margin: 2,
//       errorCorrectionLevel: "H",
//     });

//     console.log(`✅ Table ${tableNo} QR created → ${qrUrl}`);
//   }

//   console.log("🎉 All QR codes generated successfully");
// })();

const QRCode = require("qrcode");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const BASE_URL = "http://192.168.1.12:5000";
const OUTPUT_DIR = path.join(__dirname, "../qr-codes");
const TOTAL_TABLES = 2;
const QR_SECRET = "super-secret-qr-key-change-this";

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

function sign(tableNo) {
  return crypto
    .createHmac("sha256", QR_SECRET)
    .update(String(tableNo))
    .digest("hex")
    .slice(0, 12); // short signature
}

(async () => {
  console.log("📦 Generating secure QR codes...");

  for (let tableNo = 1; tableNo <= TOTAL_TABLES; tableNo++) {
    const payload = {
      t: tableNo,
      h: sign(tableNo),
    };

    const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");

    const qrUrl = `${BASE_URL}/qr/s/${encoded}`;
    const filePath = path.join(OUTPUT_DIR, `table-${tableNo}.png`);

    await QRCode.toFile(filePath, qrUrl, {
      width: 600,
      margin: 2,
      errorCorrectionLevel: "H",
    });

    console.log(`✅ Table ${tableNo} QR → ${qrUrl}`);
  }

  console.log("🎉 All secure QR codes generated");
})();
