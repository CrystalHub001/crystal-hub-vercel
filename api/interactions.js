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
    req.on("data", chunk => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function verifyDiscordSignature(rawBody, signatureHex, timestamp, publicKeyHex) {
  if (!signatureHex || !timestamp || !publicKeyHex) return false;
  if (!/^[0-9a-f]{128}$/i.test(signatureHex) || !/^[0-9a-f]{64}$/i.test(publicKeyHex)) return false;

  const timestampNumber = Number(timestamp);
  if (!Number.isFinite(timestampNumber) || Math.abs(Date.now() / 1000 - timestampNumber) > 300) return false;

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

function scriptReply(scriptKey) {
  const item = SCRIPTS[scriptKey];
  return {
    type: 4,
    data: {
      flags: 64,
      embeds: [{
        title: `Crystal Hub — ${item.name}`,
        description: `\`\`\`lua\nloadstring(game:HttpGet("${item.url}"))()\n\`\`\``,
        color: 0x9333ea
      }]
    }
  };
}

module.exports = async (req, res) => {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method Not Allowed" });
  }

  try {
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

    if (interaction.type === 1) return res.status(200).json({ type: 1 });

    if (interaction.type === 2) {
      return res.status(200).json({
        type: 4,
        data: {
          flags: 64,
          content: "เลือกสคริปต์ที่ต้องการ",
          components: [{
            type: 1,
            components: [{
              type: 3,
              custom_id: "crystal_select_script",
              placeholder: "เลือกสคริปต์ (main / kaitun)",
              options: [
                { label: "Main Script", value: "main", description: "Crystal Hub Main Loader" },
                { label: "Kaitun Script", value: "kaitun", description: "Crystal Hub Kaitun Loader" }
              ]
            }]
          }]
        }
      });
    }

    if (interaction.type === 3) {
      const customId = interaction.data?.custom_id;
      let selected;
      if (customId === "crystal_select_script") selected = interaction.data?.values?.[0];
      else if (customId === "btn_get_script") selected = "main";
      else return res.status(200).json({ type: 4, data: { flags: 64, content: "ไม่รู้จักปุ่มนี้ กรุณาเปิด Panel ใหม่" } });

      if (!Object.prototype.hasOwnProperty.call(SCRIPTS, selected)) {
        return res.status(200).json({ type: 4, data: { flags: 64, content: "ไม่พบสคริปต์ที่เลือก" } });
      }
      return res.status(200).json(scriptReply(selected));
    }

    return res.status(200).json({ type: 4, data: { flags: 64, content: "ไม่รองรับ Interaction ประเภทนี้" } });
  } catch (error) {
    console.error("interactions error:", error);
    return res.status(500).json({ error: "Internal Server Error" });
  }
};

// Discord requires the untouched request body for Ed25519 signature verification.
module.exports.config = { api: { bodyParser: false } };
