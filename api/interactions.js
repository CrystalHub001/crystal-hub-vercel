const crypto = require("node:crypto");

const SCRIPTS = {
  main: {
    name: "Crystal Hub Main",
    url: "https://obfuscator.crystalhub-carzy.workers.dev/?script=main"
  },
  kaitun: {
    name: "Crystal Hub Kaitun",
    url: "https://obfuscator.crystalhub-carzy.workers.dev/?script=kaitun"
  }
};

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function verifyDiscordSignature(rawBody, signatureHex, timestamp, publicKeyHex) {
  if (!signatureHex || !timestamp || !publicKeyHex) return false;
  try {
    const spkiPrefix = Buffer.from("302a300506032b6570032100", "hex");
    const keyDer = Buffer.concat([spkiPrefix, Buffer.from(publicKeyHex, "hex")]);
    const key = crypto.createPublicKey({ key: keyDer, format: "der", type: "spki" });
    const message = Buffer.concat([Buffer.from(timestamp, "utf8"), rawBody]);
    return crypto.verify(null, message, key, Buffer.from(signatureHex, "hex"));
  } catch {
    return false;
  }
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  const rawBody = await readRawBody(req);
  const signature = req.headers["x-signature-ed25519"];
  const timestamp = req.headers["x-signature-timestamp"];
  const publicKey = process.env.DISCORD_PUBLIC_KEY;

  if (!verifyDiscordSignature(rawBody, signature, timestamp, publicKey)) {
    return res.status(401).send("invalid request signature");
  }

  let interaction;
  try {
    interaction = JSON.parse(rawBody.toString("utf8"));
  } catch {
    return res.status(400).json({ error: "Invalid JSON" });
  }

  // Type 1: PING -> PONG
  if (interaction.type === 1) {
    return res.status(200).json({ type: 1 });
  }

  // Type 3: Message Component (Button / Select Menu)
  if (interaction.type === 3) {
    const customId = interaction.data?.custom_id || "";
    const selected = interaction.data?.values?.[0] || (customId.includes("kaitun") ? "kaitun" : "main");
    const item = SCRIPTS[selected] || SCRIPTS.main;

    return res.status(200).json({
      type: 4,
      data: {
        flags: 64,
        embeds: [
          {
            title: `Crystal Hub — ${item.name}`,
            description: `\`\`\`lua\nloadstring(game:HttpGet("${item.url}"))()\n\`\`\``,
            color: 0x9333ea
          }
        ]
      }
    });
  }

  // Type 2: Slash Command (/script)
  if (interaction.type === 2) {
    return res.status(200).json({
      type: 4,
      data: {
        flags: 64,
        content: "เลือกสคริปต์จาก Panel หรือกดปุ่มด้านล่างได้เลยครับ",
        components: [
          {
            type: 1,
            components: [
              {
                type: 3,
                custom_id: "crystal_select_script",
                placeholder: "เลือกสคริปต์ (main / kaitun)",
                options: [
                  { label: "Main Script", value: "main", description: "Crystal Hub Main Loader" },
                  { label: "Kaitun Script", value: "kaitun", description: "Crystal Hub Kaitun Loader" }
                ]
              }
            ]
          }
        ]
      }
    });
  }

  return res.status(400).json({ error: "Unsupported interaction type" });
};
