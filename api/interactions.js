
const { verifyKey, InteractionType, InteractionResponseType } = require('discord-interactions');

const SCRIPTS = {
  main: {
    label: 'Scripts [ Main ]',
    description: 'สคริปต์หลัก ใช้งานทั่วไป',
    code: process.env.SCRIPT_MAIN || 'loadstring(game:HttpGet("https://example.com/main.lua"))()',
  },
  kaitun: {
    label: 'Scripts [ KAITUN ]',
    description: 'สคริปต์ฟาร์มอัตโนมัติ',
    code: process.env.SCRIPT_KAITUN || 'loadstring(game:HttpGet("https://example.com/kaitun.lua"))()',
  },
};

function getRawBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).send('Method Not Allowed');

  const signature = req.headers['x-signature-ed25519'];
  const timestamp = req.headers['x-signature-timestamp'];
  const rawBody = await getRawBody(req);

  const isValid = verifyKey(
    rawBody,
    signature,
    timestamp,
    process.env.DISCORD_PUBLIC_KEY
  );
  if (!isValid) return res.status(401).send('Invalid request signature');

  const interaction = JSON.parse(rawBody);

  // Discord PING verification
  if (interaction.type === InteractionType.PING) {
    return res.status(200).json({ type: InteractionResponseType.PONG });
  }

  // กดปุ่ม Get Script -> เปิด Select Menu แบบ Ephemeral (flags: 64)
  if (
    interaction.type === InteractionType.MESSAGE_COMPONENT &&
    interaction.data.custom_id === 'btn_get_script'
  ) {
    const options = Object.entries(SCRIPTS).map(([value, item]) => ({
      label: item.label.slice(0, 100),
      description: item.description.slice(0, 100),
      value,
    }));

    return res.status(200).json({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: process.env.MENU_PROMPT || 'เลือกสคริปต์ที่ต้องการ:',
        flags: 64,
        components: [
          {
            type: 1, // Action Row
            components: [
              {
                type: 3, // String Select Menu
                custom_id: 'select_script',
                placeholder: process.env.MENU_PLACEHOLDER || 'Select your script',
                options,
              },
            ],
          },
        ],
      },
    });
  }

  // เลือกสคริปต์ -> ส่งโค้ดแบบ Ephemeral
  if (
    interaction.type === InteractionType.MESSAGE_COMPONENT &&
    interaction.data.custom_id === 'select_script'
  ) {
    const chosen = SCRIPTS[interaction.data.values?.[0]];
    return res.status(200).json({
      type: InteractionResponseType.CHANNEL_MESSAGE_WITH_SOURCE,
      data: {
        content: chosen ? chosen.code : 'ไม่พบสคริปต์ที่เลือก',
        flags: 64,
      },
    });
  }

  return res.status(400).json({ error: 'Unhandled interaction' });
};
