// const QRCode = require("qrcode");

// const takeawayURL = "http://192.168.1.12:5173/takeaway";

// QRCode.toFile(
//   "./public/takeaway-qr.png",
//   takeawayURL,
//   {
//     width: 400,
//     margin: 2,
//   },
//   (err) => {
//     if (err) console.error(err);
//     console.log("Takeaway QR generated");
//   }
// );

const QRCode = require("qrcode");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const BASE_URL = "http://192.168.1.12:5000";
const OUTPUT_DIR = path.join(__dirname, "../qr-codes");
const QR_SECRET = "super-secret-qr-key-change-this";

fs.mkdirSync(OUTPUT_DIR, { recursive: true });

function signTakeaway() {
  return crypto
    .createHmac("sha256", QR_SECRET)
    .update("TAKEAWAY")
    .digest("hex")
    .slice(0, 12);
}

(async () => {
  const payload = { h: signTakeaway() };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");

  const qrUrl = `${BASE_URL}/qr/takeaway/${encoded}`;
  const filePath = path.join(OUTPUT_DIR, "takeaway.png");

  await QRCode.toFile(filePath, qrUrl, {
    width: 600,
    margin: 2,
    errorCorrectionLevel: "H",
  });

  console.log("✅ Takeaway QR generated:", qrUrl);
})();
