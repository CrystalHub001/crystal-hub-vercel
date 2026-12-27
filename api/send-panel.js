
const HTML = `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Crystal Hub Webhook Sender</title>
  <style>
    body{font-family:system-ui,sans-serif;background:#12101a;color:#f3efff;padding:20px}
    .card{max-width:680px;margin:auto;background:#1d182b;border:1px solid #5b3b8c;border-radius:14px;padding:20px}
    label{display:block;margin:10px 0 5px;font-weight:600}
    input,textarea{width:100%;box-sizing:border-box;background:#120f1c;color:#fff;border:1px solid #443463;border-radius:8px;padding:10px}
    textarea{min-height:90px}
    button{margin-top:14px;background:#9333ea;color:#fff;border:0;border-radius:8px;padding:11px 18px;font-weight:700;cursor:pointer}
    #msg{margin-top:12px;color:#4ade80;white-space:pre-wrap}
  </style>
</head>
<body>
  <div class="card">
    <h2>Crystal Hub Panel (Webhook)</h2>
    <label>Webhook URL</label>
    <input id="webhook" placeholder="https://discord.com/api/webhooks/..." />
    <label>Title</label>
    <input id="title" value="Crystal Hub Mobile Edition Panel" />
    <label>Banner URL</label>
    <input id="banner" placeholder="https://..." />
    <label>Description</label>
    <textarea id="desc">English — Redeem your key and manage Crystal Hub access.
ไทย — แลกรหัสและจัดการสิทธิ์ Crystal Hub
Português (Brasil) — Resgate sua chave e gerencie o acesso ao Crystal Hub.
Bahasa Indonesia — Tukarkan key dan kelola akses Crystal Hub.</textarea>
    <label>Button Label</label>
    <input id="btnLabel" value="Get Script" />
    <button id="send">ส่ง Panel</button>
    <div id="msg"></div>
  </div>
  <script>
    document.getElementById('send').onclick = async () => {
      const payload = {
        webhookUrl: document.getElementById('webhook').value.trim(),
        title: document.getElementById('title').value,
        bannerUrl: document.getElementById('banner').value.trim(),
        description: document.getElementById('desc').value,
        buttonLabel: document.getElementById('btnLabel').value || 'Get Script',
      };
      const res = await fetch('/api/send-panel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const out = await res.json();
      document.getElementById('msg').textContent = out.ok ? 'ส่งสำเร็จ!' : (out.error || 'ส่งไม่สำเร็จ');
    };
  </script>
</body>
</html>`;

module.exports = async (req, res) => {
  if (req.method === 'GET') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    return res.status(200).send(HTML);
  }

  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'Method Not Allowed' });

  try {
    const { webhookUrl, title, bannerUrl, description, buttonLabel } = req.body || {};
    if (!webhookUrl || !webhookUrl.startsWith('https://discord.com/api/webhooks/')) {
      return res.status(400).json({ ok: false, error: 'Webhook URL ไม่ถูกต้อง' });
    }

    const components = [
      {
        type: 17, // Container (Components V2)
        accent_color: 0x9b59b6,
        components: [
          { type: 10, content: `## ${title || 'Crystal Hub Mobile Edition Panel'}` },
          ...(bannerUrl
            ? [{ type: 12, items: [{ media: { url: bannerUrl } }] }]
            : []),
          { type: 10, content: description || '' },
          { type: 14, divider: true, spacing: 1 },
          { type: 10, content: '### Get Started' },
          {
            type: 1,
            components: [
              {
                type: 2,
                style: 1,
                label: (buttonLabel || 'Get Script').slice(0, 80),
                custom_id: 'btn_get_script',
              },
            ],
          },
          {
            type: 10,
            content: '### Manage Access\n🔒 Your key and account information are shown privately.',
          },
        ],
      },
    ];

    const r = await fetch(`${webhookUrl}?with_components=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ components, flags: 32768 }), // IS_COMPONENTS_V2
    });

    if (!r.ok) {
      const text = await r.text();
      return res.status(400).json({ ok: false, error: `Discord API error: ${text}` });
    }

    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message });
  }
};
