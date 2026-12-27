const MAX_TITLE = 256;
const MAX_DESCRIPTION = 4000;
const MAX_BUTTON_LABEL = 80;

function isDiscordWebhook(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.hostname === "discord.com" &&
      /^\/api\/webhooks\/\d+\/[^/]+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

function isHttpsUrl(value) {
  if (!value) return true;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

module.exports = async (req, res) => {
  if (req.method === "GET") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).send(require("node:fs").readFileSync(require("node:path").join(process.cwd(), "index.html"), "utf8"));
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ ok: false, error: "Method Not Allowed" });
  }

  try {
    const body = req.body && typeof req.body === "object" ? req.body : {};
    const webhookUrl = typeof body.webhookUrl === "string" ? body.webhookUrl.trim() : "";
    const title = typeof body.title === "string" ? body.title.trim().slice(0, MAX_TITLE) : "Crystal Hub Mobile Edition Panel";
    const description = typeof body.description === "string" ? body.description.trim().slice(0, MAX_DESCRIPTION) : "";
    const bannerUrl = typeof body.bannerUrl === "string" ? body.bannerUrl.trim() : "";
    const buttonLabel = typeof body.buttonLabel === "string" ? body.buttonLabel.trim().slice(0, MAX_BUTTON_LABEL) : "Get Script";

    if (!isDiscordWebhook(webhookUrl)) {
      return res.status(400).json({ ok: false, error: "Webhook URL ไม่ถูกต้อง ต้องเป็น Discord webhook URL" });
    }
    if (!isHttpsUrl(bannerUrl)) {
      return res.status(400).json({ ok: false, error: "Banner URL ต้องเป็น HTTPS URL" });
    }

    const components = [{
      type: 17,
      accent_color: 0x9b59b6,
      components: [
        { type: 10, content: `## ${title || "Crystal Hub Mobile Edition Panel"}` },
        ...(bannerUrl ? [{ type: 12, items: [{ media: { url: bannerUrl } }] }] : []),
        ...(description ? [{ type: 10, content: description }] : []),
        { type: 14, divider: true, spacing: 1 },
        { type: 10, content: "### Get Started" },
        {
          type: 1,
          components: [{
            type: 2,
            style: 1,
            label: buttonLabel || "Get Script",
            custom_id: "btn_get_script"
          }]
        },
        { type: 10, content: "### Manage Access\nYour key and account information are shown privately." }
      ]
    }];

    const endpoint = new URL(webhookUrl);
    endpoint.searchParams.set("with_components", "true");
    const discordResponse = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        components,
        flags: 32768,
        allowed_mentions: { parse: [] }
      })
    });

    if (!discordResponse.ok) {
      const detail = (await discordResponse.text()).slice(0, 1000);
      return res.status(502).json({ ok: false, error: `Discord API error (${discordResponse.status}): ${detail}` });
    }

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("send-panel error:", error);
    return res.status(500).json({ ok: false, error: "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์" });
  }
};
