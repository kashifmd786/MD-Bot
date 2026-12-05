const fs = require('fs-extra');
const path = require('path');

const BOT_NAME = "SHAHEEN-MD-BOT";
const MAX_WARNS = 3;

async function warnCommand(sock, from, msg) {
    try {
        const isGroup = from.endsWith('@g.us');
        if (!isGroup) {
            return sock.sendMessage(from, { text: "❌ Yeh command sirf groups mein kaam karta hai." }, { quoted: msg });
        }

        const sender = msg.key.participant || from;
        const mentioned = msg.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
        
        if (mentioned.length === 0) {
            return sock.sendMessage(from, { text: "❌ Kisi ko mention karein.\n\nExample: `.warn @user`" }, { quoted: msg });
        }

        const target = mentioned[0];
        
        // Load warn data
        const DATA_FILE = path.join(__dirname, '..', 'data', 'warns.json');
        await fs.ensureDir(path.dirname(DATA_FILE));
        let warns = {};
        if (fs.existsSync(DATA_FILE)) {
            try { warns = fs.readJsonSync(DATA_FILE); } catch (e) {}
        }

        if (!warns[from]) warns[from] = {};
        if (!warns[from][target]) warns[from][target] = 0;
        
        warns[from][target]++;
        const count = warns[from][target];
        
        fs.writeJsonSync(DATA_FILE, warns);

        // Auto kick at 3 warns
        if (count >= MAX_WARNS) {
            try {
                await sock.groupParticipantsUpdate(from, [target], "remove");
                await sock.sendMessage(from, {
                    text: `🚫 *AUTO KICK*\n\n@${target.split('@')[0]} ne ${MAX_WARNS} warns complete kar liye.\nUser ko group se remove kar diya gaya hai.`,
                    mentions: [target]
                });
                delete warns[from][target];
                fs.writeJsonSync(DATA_FILE, warns);
            } catch (e) {
                await sock.sendMessage(from, { text: `⚠️ Warn complete but kick failed: ${e.message}` });
            }
            return;
        }

        // Warn message
        const remaining = MAX_WARNS - count;
        await sock.sendMessage(from, {
            text: `⚠️ *WARNING ${count}/${MAX_WARNS}*

👤 User: @${target.split('@')[0]}
📌 Remaining: ${remaining} warn${remaining > 1 ? 's' : ''}
⏰ Agli baar ${MAX_WARNS} warns par auto-kick hoga.

> © ${BOT_NAME}`,
            mentions: [target]
        }, { quoted: msg });

    } catch (err) {
        console.error('[warn cmd] Error:', err.message);
        try {
            await sock.sendMessage(from, { text: `❌ Error: ${err.message}` }, { quoted: msg });
        } catch (e) {}
    }
}

module.exports = warnCommand;