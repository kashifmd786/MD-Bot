const fs = require('fs-extra');
const path = require('path');
const { jidNormalizedUser } = require('@whiskeysockets/baileys');

// ===== CONFIG =====
const BOT_NAME = "SHAHEEN-MD-BOT";
const BOT_VERSION = "v2.6.0";
const IMAGE_URL = "https://i.postimg.cc/0jrTWxGK/1778181894254.png";

// ===== YAHAN APNA TELEGRAM LINK UPDATE KAREIN =====
const TELEGRAM_CHANNEL_LINK = "https://t.me/shaheen_dev_786";  // ⬅️ APNA LINK YAHAN
const YOUTUBE_LINK = "https://youtube.com/@shaheentvofficial";  // ⬅️ APNA YOUTUBE LINK
const WHATSAPP_CHANNEL_LINK = "https://whatsapp.com/channel/0029VaC5Nk40VycCVuNq362Q"; // ⬅️ APNA WA LINK
const WHATSAPP_CHANNEL_JID = "120363172485933238@newsletter";

// ===== MAIN HANDLER =====
async function pairCommand(sock, from, msg) {
    try {
        const sender = msg.key.participant || from;
        const senderNumber = sender.split('@')[0];
        const botNumber = jidNormalizedUser(sock.user.id);
        const botNumberOnly = botNumber.split('@')[0];

        // ===== LOAD BOT DATA =====
        const DATA_FILE = path.join(__dirname, '..', 'data', 'bot_data.json');
        let botData = {};
        try {
            if (fs.existsSync(DATA_FILE)) botData = fs.readJsonSync(DATA_FILE);
        } catch (e) {}

        // ===== FIND THIS BOT'S MODE + VERSION =====
        let botMode = '🌐 Public';
        let botVersion = BOT_VERSION;
        let pairedOn = 'Unknown';

        if (Array.isArray(botData.registeredBots)) {
            const found = botData.registeredBots.find(b => 
                b.whatsappNumber === botNumberOnly || 
                b.whatsappNumber === senderNumber
            );
            if (found) {
                botMode = found.isPublic ? '🌐 Public' : '🔒 Private';
                botVersion = found.version || BOT_VERSION;
                if (found.pairedAt) {
                    pairedOn = new Date(found.pairedAt).toLocaleDateString('en-GB', {
                        day: '2-digit', month: 'short', year: 'numeric'
                    });
                }
            }
        }

        // ===== SYSTEM STATS =====
        const uptime = process.uptime();
        const days = Math.floor(uptime / 86400);
        const hours = Math.floor((uptime % 86400) / 3600);
        const minutes = Math.floor((uptime % 3600) / 60);
        const seconds = Math.floor(uptime % 60);

        const ramUsed = (process.memoryUsage().rss / 1024 / 1024).toFixed(2);
        const platform = process.platform;
        const nodeVersion = process.version;
        const cpuArch = process.arch;

        // ===== PAIR TEXT =====
        const pairText =
`╭━━━〔 🔗 *PAIR & INFO* 〕━━━┈⊷
┃ 🤖 *Bot:* ${BOT_NAME}
┃ 📦 *Version:* ${botVersion}
┃ 🔐 *Mode:* ${botMode}
┃ 📱 *Number:* ${botNumberOnly}
┃ 📅 *Paired:* ${pairedOn}
╰━━━━━━━━━━━━━━━━━━┈⊷

╭━━━〔 ⚙️ *SYSTEM* 〕━━━┈⊷
┃ ⏱️ *Uptime:* ${days}d ${hours}h ${minutes}m ${seconds}s
┃ 💾 *RAM Used:* ${ramUsed} MB
┃ 🖥️ *Platform:* ${platform} (${cpuArch})
┃ ⚡ *Node:* ${nodeVersion}
╰━━━━━━━━━━━━━━━━━━┈⊷

╭━━━〔 📢 *JOIN OUR CHANNELS* 〕━━━┈⊷
┃
┃ 📢 *TELEGRAM CHANNEL*
┃ 🔗 ${TELEGRAM_CHANNEL_LINK}
┃
┃ ▶️ *YOUTUBE CHANNEL*
┃ 🔗 ${YOUTUBE_LINK}
┃
┃ 💬 *WHATSAPP CHANNEL*
┃ 🔗 ${WHATSAPP_CHANNEL_LINK}
┃
╰━━━━━━━━━━━━━━━━━━┈⊷

╭━━━〔 🔗 *PAIRING GUIDE* 〕━━━┈⊷
┃ 1️⃣ Open Telegram Bot
┃     https://t.me/Shaheen_md_bot   
┃ 2️⃣ Send /start
┃ 3️⃣ Send WhatsApp Number
┃ 4️⃣ Copy 8-digit Pair Code
┃ 5️⃣ WhatsApp → Linked Devices
┃ 6️⃣ Enter Code → Connected ✅
╰━━━━━━━━━━━━━━━━━━┈⊷

> © ${BOT_NAME} ${BOT_VERSION}`;

        // ===== SEND WITH IMAGE =====
        try {
            await sock.sendMessage(from, {
                image: { url: IMAGE_URL },
                caption: pairText,
                contextInfo: {
                    forwardingScore: 999,
                    isForwarded: true,
                    forwardedNewsletterMessageInfo: {
                        newsletterJid: WHATSAPP_CHANNEL_JID,
                        newsletterName: BOT_NAME,
                        serverMessageId: -1
                    }
                }
            }, { quoted: msg });
        } catch (e) {
            await sock.sendMessage(from, { text: pairText }, { quoted: msg });
        }

    } catch (err) {
        console.error('[pair cmd] Error:', err.message);
        try {
            await sock.sendMessage(from, {
                text: `❌ *Pair Command Error*\n\n${err.message}`
            }, { quoted: msg });
        } catch (e) {}
    }
}

module.exports = pairCommand;