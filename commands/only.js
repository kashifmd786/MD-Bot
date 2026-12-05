const fs = require('fs-extra');
const path = require('path');

const BOT_NAME = "SHAHEEN-MD-BOT";
const BOT_VERSION = "v2.6.0";

async function onlyCommand(sock, from, msg, q, isAdmin, botData, saveBotData, sessionUserId, args) {
    try {
        const sender = msg.key.participant || from;

        // Only owner/admin
        if (!isAdmin) {
            return sock.sendMessage(from, {
                text: "❌ Only group admins/owner can use this command."
            }, { quoted: msg });
        }

        const action = (args[0] || '').toLowerCase();
        const targetCmd = (args[1] || '').toLowerCase().replace(/^\./, '');

        if (!botData.onlyMode) botData.onlyMode = {};
        if (!botData.onlyMode[sessionUserId]) botData.onlyMode[sessionUserId] = { enabled: false, command: '' };

        // ===== SHOW STATUS =====
        if (!action || !['on', 'off'].includes(action)) {
            const cfg = botData.onlyMode[sessionUserId];
            return sock.sendMessage(from, {
                text: `╭━━━〔 🔒 *ONLY MODE* 〕━━━┈⊷
┃ Status: ${cfg.enabled ? '🟢 ON' : '🔴 OFF'}
┃ Allowed: ${cfg.enabled ? '.' + cfg.command : 'None'}
╰━━━━━━━━━━━━━━━━━━┈⊷

📌 *Usage:*
• \`.only on <command>\` — Enable
• \`.only off\` — Disable

Example:
\`.only on ping\` — Sirf \`.ping\` kaam karega.

> © ${BOT_NAME} ${BOT_VERSION}`
            }, { quoted: msg });
        }

        // ===== TURN OFF =====
        if (action === 'off') {
            botData.onlyMode[sessionUserId] = { enabled: false, command: '' };
            saveBotData();
            return sock.sendMessage(from, {
                text: `✅ *ONLY MODE OFF*\n\nAb saare commands normal kaam karenge.\n\n> © ${BOT_NAME}`
            }, { quoted: msg });
        }

        // ===== TURN ON =====
        if (action === 'on') {
            if (!targetCmd) {
                return sock.sendMessage(from, {
                    text: `❌ *Command Required*\n\nUsage: \`.only on <command>\`\nExample: \`.only on ping\`\n\n> © ${BOT_NAME}`
                }, { quoted: msg });
            }

            botData.onlyMode[sessionUserId] = { enabled: true, command: targetCmd };
            saveBotData();

            return sock.sendMessage(from, {
                text: `✅ *ONLY MODE ON*

🔒 Ab sirf \`.${targetCmd}\` command kaam karega.
❌ Baaki saare commands blocked hain.

To disable: \`.only off\`

> © ${BOT_NAME} ${BOT_VERSION}`
            }, { quoted: msg });
        }

    } catch (err) {
        console.error('[only cmd] Error:', err.message);
        try {
            await sock.sendMessage(from, { text: `❌ Error: ${err.message}` }, { quoted: msg });
        } catch (e) {}
    }
}

module.exports = onlyCommand;