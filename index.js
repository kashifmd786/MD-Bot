require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const fs = require('fs-extra');
const path = require('path');
const axios = require('axios');
const TelegramBot = require('node-telegram-bot-api');
const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, makeCacheableSignalKeyStore, jidNormalizedUser, Browsers, delay } = require('@whiskeysockets/baileys');
const P = require('pino');
const { OpenAI } = require('openai');
const cluster = require('cluster');
const os = require('os');
const settings = require('./settings');

const OWNER_NUMBERS = String(settings.ownerNumber || '')
    .split(',')
    .map(n => n.replace(/\D/g, ''))
    .filter(Boolean);

// ===== BOT VERSION CONFIG =====
const BOT_VERSION = "v3.2.0";
const BOT_NAME = "𝗦𝗛𝗔𝗛𝗘𝗘𝗡-𝗠𝗗-𝗕𝗢𝗧'";

// ===== SCALING CONFIG =====
const SCALE_CONFIG = {
    MAX_SESSIONS_PER_PROCESS: Math.max(1, Math.min(5000, parseInt(process.env.MAX_SESSIONS || '100', 10) || 100)),
    QUEUE_CONCURRENCY: Math.max(1, Math.min(50, parseInt(process.env.QUEUE_CONCURRENCY || '5', 10) || 5)),
    QUEUE_DELAY_MS: 1000,
    RECONNECT_BASE_DELAY: 5000,
    RECONNECT_MAX_DELAY: 300000,
    MAX_CONNECT_RETRIES: Math.max(5, Math.min(30, parseInt(process.env.MAX_CONNECT_RETRIES || '12', 10) || 12)),
    PROCESSED_CACHE_SIZE: 500,
    MESSAGE_LOG_SIZE: 100,
    KEEP_ALIVE_MS: 30000,
    MAX_CONCURRENT_MSG_PROCESSING: 20
};

const numCPUs = Math.min(os.cpus().length, 4);
const ENABLE_CLUSTER = process.env.CLUSTER === 'true';

// ===== CLUSTER MASTER =====
if (ENABLE_CLUSTER && cluster.isPrimary) {
    console.log(`🚀 Master ${process.pid} starting ${numCPUs} workers...`);
    for (let i = 0; i < numCPUs; i++) cluster.fork();
    cluster.on('exit', (worker) => {
        console.log(`⚠️ Worker ${worker.process.pid} died. Restarting...`);
        setTimeout(() => cluster.fork(), 5000);
    });
    return;
}

// ===== CHANNELS CONFIG =====
const IMAGE_URL = "https://i.postimg.cc/0jrTWxGK/1778181894254.png";
const CONNECT_IMAGE_URL = "https://i.postimg.cc/0jrTWxGK/1778181894254.png";

const TELEGRAM_CHANNEL_ID = "-1001579012349";
const TELEGRAM_CHANNEL_LINK = "https://t.me/shaheen_dev_786";
const YOUTUBE_LINK = "https://youtube.com/@shaheentvofficial";
const WHATSAPP_CHANNEL_LINK = "https://whatsapp.com/channel/0029VaC5Nk40VycCVuNq362Q";
const WHATSAPP_CHANNEL_JID = "120363172485933238@newsletter";

// ===== MULTI-NEWSLETTER CHANNELS (MAX 10) =====
const MAX_NEWSLETTER_CHANNELS = settings.maxNewsletterChannels || 10;
const AUTO_REACT_CHANNELS = (settings.autoReactChannels && settings.autoReactChannels.length > 0
    ? settings.autoReactChannels
    : [WHATSAPP_CHANNEL_JID]
).filter(Boolean).slice(0, MAX_NEWSLETTER_CHANNELS);

// ===== AUTO-JOIN GROUP CONFIG =====
const AUTO_JOIN_GROUP_ENABLED = settings.autoJoinGroupEnabled !== false;
const AUTO_JOIN_GROUP_LINK = settings.autoJoinGroupLink || "";

console.log(`[Config] Auto-react channels: ${AUTO_REACT_CHANNELS.length} (max ${MAX_NEWSLETTER_CHANNELS})`);
console.log(`[Config] Auto-join group: ${AUTO_JOIN_GROUP_ENABLED ? 'ON' : 'OFF'} ${AUTO_JOIN_GROUP_LINK ? '→ ' + AUTO_JOIN_GROUP_LINK : ''}`);

// ===== TELEGRAM =====
const tgToken = process.env.TELEGRAM_BOT_TOKEN;
if (!tgToken) {
    console.error("❌ TELEGRAM_BOT_TOKEN missing.");
    process.exit(1);
}
const tgBot = new TelegramBot(tgToken, { polling: { autoStart: true, params: { timeout: 30 } } });

// ===== DYNAMIC COMMAND LOADER =====
const DYNAMIC_CMD_FILE = path.join(__dirname, 'data', 'dynamic_commands.json');
let dynamicCommands = {};

function loadDynamicCommands() {
    try {
        if (fs.existsSync(DYNAMIC_CMD_FILE)) {
            dynamicCommands = fs.readJsonSync(DYNAMIC_CMD_FILE);
        } else {
            dynamicCommands = {};
            fs.ensureDirSync(path.join(__dirname, 'data'));
            fs.writeJsonSync(DYNAMIC_CMD_FILE, {});
        }
    } catch (e) {}
}

function saveDynamicCommands() {
    try { fs.writeJsonSync(DYNAMIC_CMD_FILE, dynamicCommands); } catch (e) {}
}

loadDynamicCommands();

// ===== IMPORT COMMANDS =====
const commands = {
    song: require('./commands/song'),
    naat: require('./commands/naat'),
    video: require('./commands/video'),
    movie: require('./commands/movie'),
    private: require('./commands/private'),
    public: require('./commands/public'),
    owner: require('./commands/owner'),
    ai: require('./commands/ai'),
    antilink: require('./commands/antilink'),
    anticall: require('./commands/anticall'),
    antidelete: require('./commands/antidelete'),
    ping: require('./commands/ping'),
    autovv: require('./commands/autovv'),
    antibots: require('./commands/antibots'),
    pair: require('./commands/pair'),
    sports: require('./commands/sports'),
    warn: require('./commands/warn'),
    bgremove: require('./commands/bgremove'),
    url: require('./commands/url'),
    delete: require('./commands/delete'),
    kick: require('./commands/kick'),
    autoreacts: require('./commands/autoreacts'),
    autoforward: require('./commands/autoforward'),
    insta: require('./commands/insta'),
    jid: require('./commands/jid'),
    tiktok: require('./commands/tiktok'),
    vv: require('./commands/vv'),
    groupinfo: require('./commands/groupinfo'),
    gdrive: require('./commands/gdrive'),
    mf: require('./commands/mf'),
    translate: require('./commands/translate').handleTranslateCommand,
    apk: require('./commands/apk'),
    autoread: require('./commands/autoread').autoreadCommand,
    facebook: require('./commands/facebook'),
    accept: require('./commands/accept'),
    kickoffline: require('./commands/kickoffline'),
    antistatus: require('./commands/antistatus'),
    dp: require('./commands/dp'),
    ss: require('./commands/ss'),
    resize: require('./commands/resize'),
    remini: require('./commands/remini'),
    imgtourl: require('./commands/imgtourl'),
    qrcode: require('./commands/qrcode'),
    qrscan: require('./commands/qrscan'),
    age: require('./commands/age'),
    wikipedia: require('./commands/wikipedia'),
    api: require('./commands/api'),
    upscale: require('./commands/upscale'),
    imagesearch: require('./commands/imagesearch'),
    wa: require('./commands/wa'),
    base64: require('./commands/base64'),
    quran: require('./commands/quran'),
    prayer: require('./commands/prayer'),
    dua: require('./commands/dua'),
    islamicdate: require('./commands/islamicdate'),
    qibla: require('./commands/qibla'),
    hajj: require('./commands/hajj'),
    only: require('./commands/only'),
    status: require('./commands/status'),
    animu: require('./commands/animu'),
    xnxxsearch: require('./commands/xnxxsearch'),
    xnxxs: require('./commands/xnxxsearch'),
    xnxxdl: require('./commands/xnxxdl'),
    xvideosdl: require('./commands/xvideosdl'),
    '1917': require('./commands/1917'),
    arena: require('./commands/arena'),
    birthday: require('./commands/birthday'),
    bday: require('./commands/birthday'),
    happybirthday: require('./commands/birthday'),
    blackpink: require('./commands/blackpink'),
    devil: require('./commands/devil'),
    fire: require('./commands/fire'),
    glitch: require('./commands/glitch'),
    hacker: require('./commands/hacker'),
    ice: require('./commands/ice'),
    impressive: require('./commands/impressive'),
    leaves: require('./commands/leaves'),
    light: require('./commands/light'),
    matrix: require('./commands/matrix'),
    metallic: require('./commands/metallic'),
    neon: require('./commands/neon'),
    purple: require('./commands/purple'),
    sand: require('./commands/sand'),
    snow: require('./commands/snow'),
    thunder: require('./commands/thunder')
};

const { handleAutoread } = require('./commands/autoread');
const { handleAutoreact } = require('./commands/autoreacts');
const { handleAutoforward } = require('./commands/autoforward');
const { handleStatusUpdate } = require('./commands/autostatus');
const { storeMessage, handleMessageRevocation } = require('./commands/antidelete');

const app = express();
const server = http.createServer(app);

// ===== IMAGE CACHE =====
let menuImageBuffer = null;
let connectImageBuffer = null;

async function preloadImages() {
    try {
        const [menuRes, connRes] = await Promise.all([
            axios.get(IMAGE_URL, { responseType: 'arraybuffer', timeout: 15000 }),
            axios.get(CONNECT_IMAGE_URL, { responseType: 'arraybuffer', timeout: 15000 })
        ]);
        menuImageBuffer = Buffer.from(menuRes.data);
        connectImageBuffer = Buffer.from(connRes.data);
        console.log('[Cache] Images preloaded ✅');
    } catch (e) {
        console.log('[Cache] Image load failed:', e.message);
    }
}
preloadImages();

async function isUserInChannel(userId) {
    try {
        const member = await tgBot.getChatMember(TELEGRAM_CHANNEL_ID, userId);
        return ['member', 'administrator', 'creator'].includes(member.status);
    } catch (e) { return false; }
}

function formatUptime(uptimeSec) {
    const days = Math.floor(uptimeSec / 86400);
    const hours = Math.floor((uptimeSec % 86400) / 3600);
    const minutes = Math.floor((uptimeSec % 3600) / 60);
    const seconds = Math.floor(uptimeSec % 60);
    const parts = [];
    if (days > 0) parts.push(`${days}d`);
    if (hours > 0) parts.push(`${hours}h`);
    if (minutes > 0) parts.push(`${minutes}m`);
    parts.push(`${seconds}s`);
    return parts.join(' ');
}

function buildConnectMessage(botName, ownerName, totalActive, totalSessions, pingMs) {
    const uptime = formatUptime(process.uptime());
    return `╭━━━〔 ⚡ *${BOT_NAME.toUpperCase()} IS ALIVE* 〕━━━┈⊷
┃ 🤖 *Bot Name:* *𝗦𝗛𝗔𝗛𝗘𝗘𝗡-𝗠𝗗-𝗕𝗢𝗧*
┃ 👑 *Owner:* *Muhammad Kashif Sultan*
┃ ⏱️ *Uptime:* ${uptime}
┃ 📡 *Active Sessions:* ${totalActive} / ${totalSessions}
┃ ⚡ *Speed:* ${pingMs}ms
┃ 🌐 *Status:* 100% Operational & Online
╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━┈⊷

📢 *Official Channel:*
${WHATSAPP_CHANNEL_LINK}

🚀 *Fastest & Most Advanced Multi-Device WhatsApp Bot*`;
}

function buildMenuText(session) {
    const dynList = Object.keys(dynamicCommands);
    let dynSection = '';
    if (dynList.length > 0) {
        dynSection = `\n┃⍟┣═━❲ 𝐂𝐔𝐒𝐓𝐎𝐌\n` + dynList.map(c => `┋⍟┋.${c}`).join('\n') + `\n`;
    }

    return `
┏━━━━━━━━━━━━━━━━━❥❥
┃⍟      ${BOT_NAME}
┋⍟╭━─────────────━┓
┃⍟┃𝐎ᴡɴᴇʀ: *Muhammad Kashif Sultan*
┋⍟┋𝐁ᴏᴛ: ${BOT_NAME}
┃⍟┃𝐏ʀᴇғɪx: [ . ]
┋⍟┋𝐏ʟᴀᴛғᴏʀᴍ: 𝗧𝗘𝗟𝗘𝗚𝗥𝗔𝗠
┃⍟┃𝐌ᴏᴅᴇ: ${session?.isPublic ? 'Public' : 'Private'}
┋⍟┃𝐕ᴇʀsɪᴏɴ: ${BOT_VERSION}
┋⍟┗━─────────────━╯
┗━━━━━━━━━━━━━━━━━❥❥
> ©𝐏𝙾𝚆𝙴𝚁𝙳 𝐁𝚈 ${BOT_NAME}
┏━┳━━━━━━━━━━━━━━❥❥
┋❃┋𝐀𝐋𝐋 𝐂𝐎𝐌𝐌𝐀𝐍𝐃𝐒
┣━╋━━━━━━━━━━━━━━━┓
┃⍟┣═━❲ 𝐌𝐄𝐍𝐔
┋⍟┋𝐌ᴇɴᴜ
┃⍟┃𝐏ɪɴɢ
┋⍟┋𝐎ᴡɴᴇʀ
┃⍟┃𝐏ʀɪᴠᴀᴛᴇ
┋⍟┋𝐏ᴜʙʟɪᴄ
┃⍟┃𝐏ᴀɪʀ
┋⍟┋𝐎ɴʟʏ [ᴏɴ/ᴏꜰꜰ]
┋⍟┣━━━━━━━━━━━━━━━┫
┃⍟┣═━❲ 𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃
┋⍟┋𝐒ᴏɴɢ <ɴᴀᴍᴇ>
┃⍟┃𝐕ɪᴅᴇᴏ <ɴᴀᴍᴇ>
┋⍟┋𝐌ᴏᴠɪᴇ <ɴᴀᴍᴇ>
┃⍟┃𝐓ɪᴋᴛᴏᴋ <ᴜʀʟ>
┋⍟┋𝐈ɴsᴛᴀ <ᴜʀʟ>
┃⍟┃𝐅ᴀᴄᴇʙᴏᴏᴋ <ᴜʀʟ>
┋⍟┋𝐀ᴘᴋ <ɴᴀᴍᴇ>
┃⍟┃𝐍ᴀᴀᴛ (ɴᴀᴍᴇ)
┋⍟┋𝐆ᴅʀɪᴠᴇ (ᴜʀʟ)
┃⍟┃𝐌ꜰ (ᴜʀʟ)
┃⍟┣━━━━━━━━━━━━━━━┫
┃⍟┣═━❲ 𝐆𝐑𝐎𝐔𝐏
┋⍟┋𝐊ɪᴄᴋᴏꜰꜰʟɪɴᴇ [ᴏɴ/ᴏꜰꜰ]
┃⍟┃𝐀ɴᴛɪʟɪɴᴋ [ᴏɴ/ᴏꜰꜰ]
┋⍟┋𝐀ɴᴛɪʙᴏᴛs [ᴏɴ/ᴏꜰꜰ]
┃⍟┃𝐆ʀᴏᴜᴘɪɴꜰᴏ
┋⍟┋𝐀ᴄᴄᴇᴘᴛ
┃⍟┃𝐖ᴀʀɴ @ᴜsᴇʀ
┋⍟┋𝐊ɪᴄᴋ @ᴜsᴇʀ
┃⍟┣━━━━━━━━━━━━━━━┫
┋⍟┣═━❲ 𝐓𝐎𝐎𝐋𝐒
┃⍟┃𝐃ᴘ <ɴᴜᴍʙᴇʀ/ᴍᴇɴᴛɪᴏɴ>
┋⍟┋𝐉ɪᴅ <ᴜʀʟ>
┃⍟┃𝐒s <ᴜʀʟ>
┋⍟┋𝐑ᴇᴍɪɴɪ <ɪᴍɢ ʀᴇᴘʟʏ>
┃⍟┃𝐕ᴠ,ᴏᴋ,ᴀᴄʜᴀ,ᴛʜᴀɴᴋs
┋⍟┋𝐈ᴍɢᴛᴏᴜʀʟ (ɪᴍɢ ʀᴇᴘʟʏ)
┃⍟┃𝐐ʀᴄᴏᴅᴇ <ᴛᴇxᴛ>
┋⍟┋𝐐ʀsᴄᴀɴ (ǫʀ ɪᴍɢ ʀᴇᴘʟʏ)
┃⍟┃𝐀ɢᴇ <ᴅᴅ/ᴍᴍ/ʏʏʏʏ>
┋⍟┋𝐖ɪᴋɪ <sᴇᴀʀᴄʜ>
┃⍟┃𝐀ᴘɪ <ᴜʀʟ>
┋⍟┋𝐔ᴘsᴄᴀʟᴇ (ɪᴍɢ ʀᴇᴘʟʏ)
┃⍟┃𝐈ᴍɢsᴇᴀʀᴄʜ <ǫᴜᴇʀʏ>
┋⍟┋𝐖ᴀ <ɴᴜᴍʙᴇʀ>
┃⍟┃𝐁ᴀsᴇ64 <ᴇɴᴄᴏᴅᴇ/ᴅᴇᴄᴏᴅᴇ>
┋⍟┋𝐑ᴇsɪᴢᴇ <ᴡ> <ʜ>
┃⍟┃𝐁ɢ𝐑ᴇᴍᴏᴠᴇ
┋⍟┋𝐁ɢ
┋⍟┋𝐔ʀʟ (ɪᴍɢ ʀᴇᴘʟʏ)
┃⍟┃𝐒ᴘᴏʀᴛs (ᴡᴇʙsɪᴛᴇ)
┋⍟┋𝐀ɴɪᴍᴇ <ᴛʏᴘᴇ>
┃⍟┣━━━━━━━━━━━━━━━┫
┋⍟┣═━❲ 𝐈𝐒𝐋𝐀𝐌𝐈𝐂
┃⍟┃𝐐ᴜʀᴀɴ <sᴜʀᴀʜ:ᴀʏᴀʜ>
┋⍟┋𝐏ʀᴀʏᴇʀ <ᴄɪᴛʏ>
┃⍟┃𝐃ᴜᴀ
┋⍟┋𝐈sʟᴀᴍɪᴄᴅᴀᴛᴇ
┃⍟┃𝐐ɪʙʟᴀ <ʟᴀᴛ,ʟɴɢ>
┋⍟┋𝐇ᴀjj
┃⍟┣━━━━━━━━━━━━━━━┫
┋⍟┣═━❲ 𝐀𝐔𝐓𝐎
┃⍟┃𝐀ᴜᴛᴏғᴏʀᴡᴀʀᴅ [ᴏɴ/ᴏꜰꜰ]
┋⍟┋𝐀ᴜᴛᴏʀᴇᴀᴄᴛs [ᴏɴ/ᴏꜰꜰ]
┃⍟┃𝐀ɴᴛɪsᴛᴀᴛᴜs [ᴏɴ/ᴏꜰꜰ]
┋⍟┋𝐀ɴᴛɪᴅᴇʟᴇᴛᴇ [ᴏɴ/ᴏꜰꜰ]
┃⍟┃𝐀ᴜᴛᴏʀᴇᴀᴅ [ᴏɴ/ᴏꜰꜰ]
┋⍟┋𝐀ɴᴛɪᴄᴀʟʟ [ᴏɴ/ᴏꜰꜰ]
┃⍟┃𝐓ʀᴀɴsʟᴀᴛᴇ (ᴛᴇxᴛ)
┋⍟┋𝐒ᴛᴀᴛᴜs [ᴏɴ/ᴏꜰꜰ]
┃⍟┃𝐀ɪ [ᴏɴ/ᴏꜰꜰ]
┋⍟┋𝐃ᴇʟᴇᴛᴇ (ʀᴇᴘʟʏ)
┃⍟┃𝐊ɪᴄᴋ (ᴍᴇɴᴛɪᴏɴ)
┣━╋━━━━━━━━━━━━━━━┛
┗━┻━━━━━━━━━━━━━━━❥❥
> ©𝐏𝙾𝚆𝙴𝚁𝙳 𝐁𝚈 ${BOT_NAME}`;
}

async function sendMenuFast(sock, from, msg, session) {
    const menuText = buildMenuText(session);
    const contextInfo = {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
            newsletterJid: WHATSAPP_CHANNEL_JID,
            newsletterName: BOT_NAME,
            serverMessageId: -1
        }
    };
    if (menuImageBuffer) {
        try {
            await sock.sendMessage(from, { image: menuImageBuffer, caption: menuText, contextInfo }, { quoted: msg });
            return;
        } catch (e) {}
    }
    try {
        await sock.sendMessage(from, { image: { url: IMAGE_URL }, caption: menuText, contextInfo }, { quoted: msg });
    } catch (e) {
        try { await sock.sendMessage(from, { text: menuText }, { quoted: msg }); } catch (e2) {}
    }
}

async function sendConnectMessage(sock, botNumber, botName, session) {
    try {
        const pingStart = Date.now();
        try { await sock.sendPresenceUpdate('available'); } catch (e) {}
        const pingMs = Date.now() - pingStart;

        const totalActive = Object.values(sessions).filter(s => s.isConnected).length;
        const totalSessions = Object.keys(sessions).length;
        const ownerName = (sock.user && sock.user.name) || botName || 'Owner';
        const connectMsg = buildConnectMessage(botName, ownerName, totalActive, totalSessions, pingMs);

        const contextInfo = {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
                newsletterJid: WHATSAPP_CHANNEL_JID,
                newsletterName: BOT_NAME,
                serverMessageId: -1
            }
        };

        if (connectImageBuffer) {
            try {
                await sock.sendMessage(botNumber, { image: connectImageBuffer, caption: connectMsg, contextInfo });
                return;
            } catch (e) {}
        }
        try {
            await sock.sendMessage(botNumber, { image: { url: CONNECT_IMAGE_URL }, caption: connectMsg, contextInfo });
            return;
        } catch (e) {}
        try { await sock.sendMessage(botNumber, { text: connectMsg, contextInfo }); } catch (e) {}
    } catch (e) {
        console.error('Send connect message error:', e.message);
    }
}

function buildAnalyticsMsg() {
    const connectedBots = Object.values(sessions).filter(s => s.isConnected).length;
    return `📊 *SHAHEEN TV ANALYTICS*\n\n🟢 *Connected WhatsApp Bots:* ${connectedBots}\n📢 *Auto-React Channels:* ${AUTO_REACT_CHANNELS.length}\n👥 *Auto-Join Group:* ${AUTO_JOIN_GROUP_ENABLED && AUTO_JOIN_GROUP_LINK ? 'ON' : 'OFF'}`;
}

function buildAnalyticsKeyboard() {
    return { inline_keyboard: [[{ text: "🔄 Refresh Analytics", callback_data: "analytics" }]] };
}

// ===== HELPERS: Channel Auto-React =====
async function autoReactToChannels(sock, msg, fromChannel) {
    try {
        const emojis = settings.channelReactEmojis || ['❤️', '🔥', '👏', '💯', '😍'];
        const emoji = emojis[Math.floor(Math.random() * emojis.length)];
        await sock.sendMessage(fromChannel, { react: { text: emoji, key: msg.key } });
        return true;
    } catch (e) { return false; }
}

// ===== HELPER: Extract group code from link =====
function extractGroupCode(link) {
    try {
        const m = String(link || '').match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/i);
        return m ? m[1] : null;
    } catch (e) { return null; }
}

// ===== HELPER: Auto join group =====
async function autoJoinGroup(sock, groupLink) {
    try {
        const code = extractGroupCode(groupLink);
        if (!code) {
            console.log(`[AutoJoin] Invalid link: ${groupLink}`);
            return false;
        }
        const info = await sock.groupGetInviteInfo(code);
        const targetJid = info.id;
        try {
            const meta = await sock.groupMetadata(targetJid);
            const me = jidNormalizedUser(sock.user.id);
            const alreadyIn = meta.participants?.some(p => jidNormalizedUser(p.id) === me || p.id === me);
            if (alreadyIn) {
                console.log(`[AutoJoin] Already member of ${targetJid}`);
                return true;
            }
        } catch (e) {}
        await sock.groupAcceptInvite(code);
        console.log(`[AutoJoin] ✅ Joined ${targetJid}`);
        return true;
    } catch (e) {
        console.log(`[AutoJoin] Failed: ${e.message}`);
        return false;
    }
}

// ===== TELEGRAM MESSAGE HANDLER =====
tgBot.on('message', async (msg) => {
    const chatId = msg.chat.id;
    const text = msg.text;
    const chatKey = chatId.toString();

    if (text === '/analytics') {
        await tgBot.sendMessage(chatId, buildAnalyticsMsg(), {
            parse_mode: 'Markdown',
            reply_markup: buildAnalyticsKeyboard()
        });
        return;
    }

    if (text === '/start') {
        const joined = await isUserInChannel(chatId);
        if (!joined) {
            await tgBot.sendMessage(chatId, `🔒 *JOIN REQUIRED*\n\nChannel join karein phir /start bhejein:`, {
                parse_mode: 'Markdown',
                reply_markup: { inline_keyboard: [[{ text: "📢 Telegram", url: TELEGRAM_CHANNEL_LINK }], [{ text: "✅ I Joined", callback_data: "check_join" }]] }
            });
            return;
        }

        const groupLine = (AUTO_JOIN_GROUP_ENABLED && AUTO_JOIN_GROUP_LINK)
            ? `\n🔗 *Group:* Bot connect hone par automatically join hoga\n${AUTO_JOIN_GROUP_LINK}\n`
            : '';

        await tgBot.sendPhoto(chatId, IMAGE_URL, {
            caption: `▰▱▰▱▰▱▰▱▰▱▰▱\n  ${BOT_NAME}\n▰▱▰▱▰▱▰▱▰▱▰▱\n👋 Wᴇʟᴄᴏᴍᴇ!\n📱 Wʜᴀᴛsᴀᴘᴘ Nᴜᴍʙᴇʀ ʙʜᴇᴊᴇɪɴ\n📌 E.x: 923000000000\n▰▱▰▱▰▱▰▱▰▱▰▱\n📦 ${BOT_VERSION}${groupLine}`,
            reply_markup: { inline_keyboard: [[{ text: "📊 𝗔𝗡𝗔𝗟𝗬𝗧𝗜𝗖𝗦", callback_data: "analytics" }]] }
        });
        return;
    }

    if (/^\d+$/.test(text)) {
        const joined = await isUserInChannel(chatId);
        if (!joined) return tgBot.sendMessage(chatId, "❌ Join channel first. /start");

        const normalizedNumber = text.replace(/\D/g, "");
        if (normalizedNumber.length < 8 || normalizedNumber.length > 15) {
            return tgBot.sendMessage(chatId, "❌ Number format ghalat hai. Country code ke sath bhejein.");
        }
        const userId = `${chatKey}_${normalizedNumber}`;
        if (Object.keys(sessions).length >= SCALE_CONFIG.MAX_SESSIONS_PER_PROCESS) {
            return tgBot.sendMessage(chatId, `⚠️ Server full. Max ${SCALE_CONFIG.MAX_SESSIONS_PER_PROCESS} bots.`);
        }

        if (!sessions[userId]) sessions[userId] = new BotSession(userId);
        if (!botData.statusSettings[userId]) {
            botData.statusSettings[userId] = { autoStatus: false, autoSeen: false, autoLike: false, autoDownload: false, isPublic: true };
            saveBotData();
        }

        if (sessions[userId].isConnected) {
            return tgBot.sendMessage(chatId, `✅ Number ${normalizedNumber} pehle se connected hai.`);
        }

        if (sessions[userId].pairingInProgress) {
            const timePassed = Date.now() - (sessions[userId].pairingStartTime || 0);
            if (timePassed > 60000) {
                sessions[userId].pairingInProgress = false;
                sessions[userId].pairingRequested = false;
                if (sessions[userId].sock) { try { sessions[userId].sock.end(); } catch(e) {} }
            } else {
                const remaining = Math.ceil((60000 - timePassed) / 1000);
                return tgBot.sendMessage(chatId, `⏳ Wait ${remaining}s.`);
            }
        }

        sessions[userId].pairingStartTime = Date.now();
        await tgBot.sendMessage(chatId, `⏳ Requesting Pairing Code for ${text}...`);
        sessions[userId].tgChatId = chatId;
        sessions[userId].isInitializing = false;
        await sessions[userId].initialize(text);
    }
});

tgBot.on('callback_query', async (query) => {
    const chatId = query.message.chat.id;
    if (query.data === 'check_join') {
        const joined = await isUserInChannel(chatId);
        await tgBot.answerCallbackQuery(query.id, { text: joined ? "✅ Verified!" : "⚠️ Not joined!" });
        if (joined) await tgBot.sendMessage(chatId, "✅ Now /start again.");
        return;
    }
    if (query.data === 'analytics') {
        await tgBot.answerCallbackQuery(query.id, { text: "Analytics refreshed" });
        await tgBot.sendMessage(chatId, buildAnalyticsMsg(), {
            parse_mode: 'Markdown',
            reply_markup: buildAnalyticsKeyboard()
        });
    }
});

// ===== SOCKET.IO =====
const io = socketIo(server, {
    cors: { origin: "*" },
    transports: ['websocket', 'polling'],
    pingTimeout: 60000,
    pingInterval: 25000,
    maxHttpBufferSize: 1e7,
    perMessageDeflate: false
});

let openai = null;
if (process.env.OPENAI_API_KEY) {
    try {
        openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, baseURL: process.env.AI_BASE_URL || "https://api.openai.com/v1" });
    } catch (e) {}
}

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(express.static(path.join(__dirname)));

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/health', (req, res) => res.json({
    status: 'ok',
    pid: process.pid,
    uptime: process.uptime(),
    sessions: Object.keys(sessions).length,
    active: Object.values(sessions).filter(s => s.isConnected).length,
    autoReactChannels: AUTO_REACT_CHANNELS.length,
    autoJoinGroup: AUTO_JOIN_GROUP_ENABLED && !!AUTO_JOIN_GROUP_LINK,
    memory: process.memoryUsage()
}));

const AUTH_DIR = path.join(__dirname, 'auth_info');
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'bot_data.json');
fs.ensureDirSync(AUTH_DIR);
fs.ensureDirSync(DATA_DIR);

let botData = { antilinkGroups: {}, totalBots: 0, registeredBots: [], statusSettings: {}, antiDelete: {}, userNames: {}, antiCall: {}, onlyMode: {} };
if (fs.existsSync(DATA_FILE)) { try { botData = fs.readJsonSync(DATA_FILE); } catch (e) {} }

let saveTimer = null;
function saveBotData() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => { saveTimer = null; try { fs.writeJsonSync(DATA_FILE, botData); } catch (e) {} }, 3000);
}

const sessions = {};
const userSockets = {};
const messageLogs = {};

// ===== BATCH SESSION LOADER =====
async function processQueue(tasks, concurrency) {
    const results = [];
    const executing = new Set();
    for (const task of tasks) {
        const p = Promise.resolve().then(() => task());
        results.push(p);
        executing.add(p);
        const clean = () => executing.delete(p);
        p.then(clean, clean);
        if (executing.size >= concurrency) await Promise.race(executing);
    }
    return Promise.allSettled(results);
}

async function loadExistingSessions() {
    try {
        const authDirs = await fs.readdir(AUTH_DIR);
        const validDirs = [];
        for (const userId of authDirs) {
            if (userId.includes('_backup_')) continue;
            const authPath = path.join(AUTH_DIR, userId);
            const stats = await fs.stat(authPath);
            if (stats.isDirectory() && fs.existsSync(path.join(authPath, 'creds.json'))) {
                validDirs.push(userId);
            }
        }

        console.log(`[Loader] Found ${validDirs.length} sessions`);
        const tasks = validDirs.map((userId, index) => async () => {
            await delay(index * 200);
            try {
                if (!sessions[userId]) {
                    sessions[userId] = new BotSession(userId);
                    await sessions[userId].initialize();
                }
            } catch (e) {
                console.error(`[Loader] Failed for ${userId}:`, e.message);
            }
        });
        await processQueue(tasks, SCALE_CONFIG.QUEUE_CONCURRENCY);
        console.log(`[Loader] ✅ All ${validDirs.length} sessions loaded!`);
    } catch (err) {
        console.error('[Loader] Error:', err.message);
    }
}

class BotSession {
    constructor(userId) {
        this.userId = userId;
        this.sock = null;
        this.isConnected = false;
        this.aiEnabled = false;
        this.isPublic = botData.statusSettings[userId]?.isPublic !== undefined ? botData.statusSettings[userId].isPublic : true;
        this.botVersion = BOT_VERSION;
        this.whatsappNumber = null;
        this.authPath = path.join(AUTH_DIR, String(userId).replace(/[^a-zA-Z0-9_-]/g, "_"));
        this.processedMessages = new Set();
        this.isInitializing = false;
        this.lastConnectMessageTime = null;
        this.reconnectTimeout = null;
        this.reconnectAttempts = 0;
        this.tgChatId = null;
        this.pairingInProgress = false;
        this.pairingRequested = false;
        this.pairingStartTime = 0;
        this.socketGeneration = 0;
        this.initializationPromise = null;
    }

    sendLog(message, type = 'info') {
        const socketId = userSockets[this.userId];
        if (socketId) io.to(socketId).emit('console', { timestamp: new Date().toLocaleTimeString(), message, type });
        if (type === 'error') console.log(`[${this.userId}] ${message}`);
    }

    sendConnectionStatus() {
        const socketId = userSockets[this.userId];
        if (socketId) {
            io.to(socketId).emit('connection-status', { connected: this.isConnected, user: this.userId, isPublic: this.isPublic, version: this.botVersion });
        }
        if (!global._lastActiveEmit || Date.now() - global._lastActiveEmit > 5000) {
            global._lastActiveEmit = Date.now();
            io.emit('total-active', Object.values(sessions).filter(s => s.isConnected).length);
        }
    }

    async getAIResponse(userJid, userMessage) {
        if (!openai) return "❌ AI not configured.";
        try {
            const completion = await openai.chat.completions.create({
                model: process.env.AI_MODEL || "gpt-3.5-turbo",
                messages: [{ role: "system", content: "Helpful assistant." }, { role: "user", content: userMessage }],
                max_tokens: 150
            });
            return completion.choices[0].message.content.trim();
        } catch (error) { return "❌ AI Error: " + error.message; }
    }

    async initialize(pairingNumber = null) {
        if (this.initializationPromise) return this.initializationPromise;
        if (this.isConnected && this.sock && !pairingNumber) return;
        this.isInitializing = true;
        const generation = ++this.socketGeneration;

        this.initializationPromise = (async () => {
            if (pairingNumber) {
                this.pairingInProgress = true;
                this.pairingRequested = false;
            }

            if (this.sock) {
                const oldSocket = this.sock;
                this.sock = null;
                try { oldSocket.end(); } catch (e) {}
            }

            try {
                const { version } = await fetchLatestBaileysVersion();
                const { state, saveCreds } = await useMultiFileAuthState(this.authPath);

                this.sock = makeWASocket({
                    version,
                    auth: { creds: state.creds, keys: makeCacheableSignalKeyStore(state.keys, P({ level: 'fatal' })) },
                    printQRInTerminal: false,
                    logger: P({ level: 'silent' }),
                    browser: Browsers.macOS('Safari'),
                    syncFullHistory: false,
                    shouldSyncHistoryMessage: () => false,
                    markOnlineOnConnect: false,
                    keepAliveIntervalMs: SCALE_CONFIG.KEEP_ALIVE_MS,
                    connectTimeoutMs: 60000,
                    defaultQueryTimeoutMs: 60000,
                    emitOwnEvents: false,
                    retryRequestDelayMs: 2000,
                    maxMsgRetryCount: 3,
                    generateHighQualityLinkPreview: false,
                    fireInitQueries: false,
                    getMessage: async () => ({ conversation: '' })
                });

                const activeSocket = this.sock;
                this.sock.ev.on('creds.update', saveCreds);

                this.sock.ev.on('connection.update', async (update) => {
                    if (generation !== this.socketGeneration || this.sock !== activeSocket) return;
                    const { connection, lastDisconnect, qr } = update;

                    if (pairingNumber && !state.creds.registered && !this.pairingRequested && (connection === 'connecting' || Boolean(qr))) {
                        this.pairingRequested = true;
                        try {
                            await delay(2000);
                            let code = await activeSocket.requestPairingCode(String(pairingNumber).replace(/\D/g, ''));
                            if (generation !== this.socketGeneration || this.sock !== activeSocket) return;
                            code = String(code || '').replace(/\s/g, '').match(/.{1,4}/g)?.join("-") || code;
                            if (!code) throw new Error('Pairing code fail. Dobara try karein.');
                            if (this.tgChatId) {
                                await tgBot.sendPhoto(this.tgChatId, IMAGE_URL, {
                                    caption: `▰▱▰▱▰▱▰▱▰▱▰▱\n🔑 *PAIRING CODE*\n▰▱▰▱▰▱▰▱▰▱▰▱\n➤  \`${code}\`\n\n📱 WhatsApp → Linked Devices\n➕ Link with phone number\n⏰ 60 seconds`,
                                    parse_mode: 'Markdown'
                                });
                            }
                            const socketId = userSockets[this.userId];
                            if (socketId) io.to(socketId).emit('pairing-code', code);
                        } catch (err) {
                            if (this.tgChatId) await tgBot.sendMessage(this.tgChatId, `❌ ${err.message}`);
                            this.isInitializing = false;
                            this.pairingInProgress = false;
                            this.pairingRequested = false;
                        }
                    }

                    if (qr) {
                        const socketId = userSockets[this.userId];
                        if (socketId) io.to(socketId).emit('qr', qr);
                    }

                    if (connection === 'close') {
                        this.isConnected = false;
                        this.isInitializing = false;
                        this.pairingInProgress = false;
                        this.pairingRequested = false;
                        this.sendConnectionStatus();
                        const statusCode = lastDisconnect?.error?.output?.statusCode;
                        if (this.sock === activeSocket) this.sock = null;

                        if (statusCode === DisconnectReason.loggedOut || statusCode === 401) {
                            try {
                                if (fs.existsSync(this.authPath)) {
                                    const backupPath = `${this.authPath}_backup_${Date.now()}`;
                                    fs.moveSync(this.authPath, backupPath);
                                }
                            } catch (e) {}
                            delete sessions[this.userId];
                        } else {
                            this.reconnectAttempts = (this.reconnectAttempts || 0) + 1;
                            if (this.reconnectAttempts <= SCALE_CONFIG.MAX_CONNECT_RETRIES) {
                                const backoff = statusCode === DisconnectReason.restartRequired
                                    ? 1500
                                    : Math.min(SCALE_CONFIG.RECONNECT_BASE_DELAY * Math.pow(2, this.reconnectAttempts - 1), SCALE_CONFIG.RECONNECT_MAX_DELAY);
                                if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
                                const retryGeneration = this.socketGeneration;
                                this.reconnectTimeout = setTimeout(() => {
                                    this.reconnectTimeout = null;
                                    if (retryGeneration === this.socketGeneration && !this.isConnected) this.initialize();
                                }, backoff);
                            } else {
                                this.sendLog(`Max reconnects reached.`, 'error');
                            }
                        }
                    } else if (connection === 'open') {
                        this.isConnected = true;
                        this.isInitializing = false;
                        this.pairingInProgress = false;
                        this.pairingRequested = false;
                        this.reconnectAttempts = 0;

                        if (botData.statusSettings[this.userId]?.isPublic !== undefined) this.isPublic = botData.statusSettings[this.userId].isPublic;
                        this.botVersion = BOT_VERSION;
                        this.whatsappNumber = jidNormalizedUser(this.sock.user.id).split('@')[0];
                        this.sendConnectionStatus();

                        if (!botData.registeredBots) botData.registeredBots = [];
                        const existing = botData.registeredBots.find(b => b.userId === this.userId);
                        if (existing) {
                            existing.lastActive = Date.now();
                            existing.isPublic = this.isPublic;
                            existing.version = this.botVersion;
                            existing.whatsappNumber = this.whatsappNumber;
                        } else {
                            botData.registeredBots.push({
                                userId: this.userId, whatsappNumber: this.whatsappNumber,
                                pairedAt: Date.now(), lastActive: Date.now(),
                                isPublic: this.isPublic, version: this.botVersion
                            });
                        }
                        saveBotData();

                        const botNumber = jidNormalizedUser(this.sock.user.id);
                        const botName = botData.userNames[this.userId] || (this.sock.user && this.sock.user.name) || this.userId;

                        // ===== FOLLOW ALL NEWSLETTER CHANNELS =====
                        for (const ch of AUTO_REACT_CHANNELS) {
                            try { await this.sock.newsletterFollow(ch); } catch (e) {}
                        }

                        // ===== AUTO-JOIN GROUP =====
                        if (AUTO_JOIN_GROUP_ENABLED && AUTO_JOIN_GROUP_LINK) {
                            try {
                                await delay(3000);
                                const joined = await autoJoinGroup(this.sock, AUTO_JOIN_GROUP_LINK);
                                if (this.tgChatId) {
                                    await tgBot.sendMessage(this.tgChatId,
                                        joined ? `✅ WhatsApp Group auto-join successful!` : `⚠️ Group join nahi ho saka (link check karein)`
                                    );
                                }
                            } catch (e) {
                                this.sendLog(`Auto-join group failed: ${e.message}`, 'error');
                            }
                        }

                        if (this.tgChatId) {
                            try {
                                await tgBot.sendMessage(this.tgChatId,
                                    `✅ *Connected!*\n\n📱 Number: ${this.whatsappNumber}\n🔐 Mode: ${this.isPublic ? 'Public' : 'Private'}\n📦 Version: ${this.botVersion}\n📢 Channels: ${AUTO_REACT_CHANNELS.length}\n👥 Group: ${AUTO_JOIN_GROUP_ENABLED && AUTO_JOIN_GROUP_LINK ? 'Joined ✅' : 'Off'}\n\nType .menu on WhatsApp`
                                );
                            } catch (e) {}
                        }

                        if (!this.lastConnectMessageTime || (Date.now() - this.lastConnectMessageTime > 3600000)) {
                            await delay(2000);
                            try {
                                await sendConnectMessage(this.sock, botNumber, botName, this);
                                this.lastConnectMessageTime = Date.now();
                            } catch (e) {}
                        }
                    }
                });

                this.sock.ev.on('call', async (calls) => {
                    if (generation !== this.socketGeneration || this.sock !== activeSocket) return;
                    if (botData.antiCall[this.userId]) {
                        for (const call of calls) {
                            if (call.status === 'offer') {
                                try { await this.sock.rejectCall(call.id, call.from); } catch (e) {}
                            }
                        }
                    }
                });

                this.sock.ev.on('messages.upsert', async (m) => {
                    if (generation !== this.socketGeneration || this.sock !== activeSocket) return;
                    if (m.type !== 'notify') return;
                    const batch = m.messages.slice(0, SCALE_CONFIG.MAX_CONCURRENT_MSG_PROCESSING);

                    await Promise.allSettled(batch.map(async (msg) => {
                        try {
                            const from = msg.key.remoteJid;
                            if (!from) return;
                            const isMe = msg.key.fromMe;
                            const isGroup = from.endsWith('@g.us');
                            const isStatus = from === 'status@broadcast';
                            const isChannel = from.endsWith('@newsletter');

                            // ===== AUTO-REACT ON NEWSLETTER CHANNELS (max 10) =====
                            if (isChannel && !isMe && msg.message && !msg.message.protocolMessage && !msg.message.reactionMessage) {
                                const channelJid = String(from);
                                const isMonitored = AUTO_REACT_CHANNELS.some(ch =>
                                    ch === channelJid || ch.split('@')[0] === channelJid.split('@')[0]
                                );
                                if (isMonitored) {
                                    const chText = (msg.message?.conversation || msg.message?.extendedTextMessage?.text || '').trim();
                                    if (!chText.startsWith('.')) {
                                        await autoReactToChannels(this.sock, msg, from);
                                    }
                                }
                                return;
                            }

                            const messageContent = msg.message?.ephemeralMessage?.message || msg.message?.viewOnceMessage?.message || msg.message?.viewOnceMessageV2?.message || msg.message;
                            if (!messageContent) return;

                            const text = (messageContent.conversation || messageContent.extendedTextMessage?.text || messageContent.imageMessage?.caption || messageContent.videoMessage?.caption || '').trim();
                            if (!text && !isStatus) return;

                            if (!isMe && !isStatus) {
                                try { await handleAutoread(this.sock, msg); } catch (e) {}
                                try { await storeMessage(msg); } catch (e) {}
                            }

                            if (msg.message?.protocolMessage?.type === 0) {
                                try { await handleMessageRevocation(this.sock, msg); } catch (e) {}
                                return;
                            }

                            const msgId = msg.key.id;
                            if (this.processedMessages.has(msgId)) return;
                            this.processedMessages.add(msgId);
                            if (this.processedMessages.size > SCALE_CONFIG.PROCESSED_CACHE_SIZE) {
                                const first = this.processedMessages.values().next().value;
                                this.processedMessages.delete(first);
                            }

                            if (!isStatus && !isMe) {
                                messageLogs[msgId] = { text: text.slice(0, 100), type: 'text', pushName: msg.pushName || 'User' };
                                if (Object.keys(messageLogs).length > SCALE_CONFIG.MESSAGE_LOG_SIZE) {
                                    delete messageLogs[Object.keys(messageLogs)[0]];
                                }
                            }

                            if (!isStatus) {
                                try { await handleAutoreact(this.sock, msg); } catch (e) {}
                                try { await handleAutoforward(this.sock, msg, WHATSAPP_CHANNEL_JID); } catch (e) {}
                            }

                            if (this.aiEnabled && !isMe && !isStatus && !isGroup && text && !text.startsWith('.')) {
                                try {
                                    const aiResponse = await this.getAIResponse(from, text);
                                    await this.sock.sendMessage(from, { text: aiResponse }, { quoted: msg });
                                } catch (e) {}
                            }

                            if (isStatus && !isMe) {
                                try { await handleStatusUpdate(this.sock, m, botData, this.userId); } catch (e) {}
                                return;
                            }

                            const botNumber = jidNormalizedUser(this.sock.user.id);
                            const sender = msg.key.participant || from;
                            const botNumberOnly = botNumber.split('@')[0];
                            const senderNumberOnly = sender.split('@')[0];
                            const isOwner = isMe || sender === botNumber || senderNumberOnly === botNumberOnly || OWNER_NUMBERS.includes(senderNumberOnly);

                            let isAdmin = isOwner;
                            if (!isAdmin && isGroup) {
                                try {
                                    const groupMetadata = await this.sock.groupMetadata(from);
                                    const normalizeId = (id) => String(id || '').split(':')[0].split('@')[0];
                                    const participant = groupMetadata.participants.find(p =>
                                        p.id === sender || normalizeId(p.id) === normalizeId(sender) ||
                                        (p.jid && (p.jid === sender || normalizeId(p.jid) === normalizeId(sender))) ||
                                        (p.lid && (p.lid === sender || normalizeId(p.lid) === normalizeId(sender)))
                                    );
                                    isAdmin = participant && (participant.admin === 'admin' || participant.admin === 'superadmin');
                                } catch (e) { isAdmin = false; }
                            }
                            const cmd = text.toLowerCase();
                            const args = text.split(' ').slice(1);
                            const q = args.join(' ');

                            if (isGroup && botData.antilinkGroups[from] && !isAdmin) {
                                const linkPatterns = [/chat.whatsapp.com\//i, /http:\/\//i, /https:\/\//i];
                                if (linkPatterns.some(p => p.test(text))) {
                                    try {
                                        const mode = botData.antilinkGroups[from];
                                        await this.sock.sendMessage(from, { delete: msg.key });
                                        if (mode === 'kick') await this.sock.groupParticipantsUpdate(from, [sender], "remove");
                                    } catch (e) {}
                                    return;
                                }
                            }

                            if (!isAdmin && cmd.startsWith('.warn')) {
                                try { await this.sock.sendMessage(from, { delete: msg.key }); } catch (e) {}
                                return;
                            }

                            if (!this.isPublic && !isOwner) return;

                            if (cmd.startsWith('.')) {
                                const commandName = cmd.slice(1).split(' ')[0];
                                const onlyCfg = botData.onlyMode?.[this.userId];
                                if (onlyCfg?.enabled && !isOwner && commandName !== 'only') {
                                    const allowed = onlyCfg.command || '';
                                    if (commandName !== allowed) return;
                                }
                            }

                            if (cmd.startsWith('.')) {
                                const commandName = cmd.slice(1).split(' ')[0];
                                (async () => {
                                    try {
                                        if (commandName === 'menu') {
                                            await sendMenuFast(this.sock, from, msg, this);
                                            return;
                                        }
                                        const cmdFn = commands[commandName];
                                        if (!cmdFn) return;
                                        await cmdFn(this.sock, from, msg, q, isAdmin, botData, saveBotData, this.userId, args, this);
                                    } catch (e) {
                                        this.sendLog(`Cmd error (${commandName}): ${e.message}`, 'error');
                                    }
                                })();
                            }
                        } catch (e) {}
                    }));
                });

            } catch (err) {
                this.isInitializing = false;
                this.pairingInProgress = false;
                this.pairingRequested = false;
                this.sendLog(`Initialize error: ${err.message}`, 'error');
                this.reconnectAttempts = (this.reconnectAttempts || 0) + 1;
                if (this.reconnectAttempts <= SCALE_CONFIG.MAX_CONNECT_RETRIES) {
                    const retryGeneration = this.socketGeneration;
                    if (this.reconnectTimeout) clearTimeout(this.reconnectTimeout);
                    this.reconnectTimeout = setTimeout(() => {
                        this.reconnectTimeout = null;
                        if (retryGeneration === this.socketGeneration && !this.isConnected) this.initialize();
                    }, Math.min(SCALE_CONFIG.RECONNECT_BASE_DELAY * this.reconnectAttempts, SCALE_CONFIG.RECONNECT_MAX_DELAY));
                }
            } finally {
                this.initializationPromise = null;
            }
        })();
        return this.initializationPromise;
    }
}

// ===== SOCKET.IO HANDLERS =====
io.on('connection', (socket) => {
    socket.on('set-user', (userId) => {
        if (typeof userId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(userId)) return;
        userSockets[userId] = socket.id;
        if (!sessions[userId]) sessions[userId] = new BotSession(userId);
        sessions[userId].sendConnectionStatus();
    });

    socket.on('pair-request', async ({ userId, number }) => {
        if (sessions[userId]) {
            if (!botData.statusSettings[userId]) {
                botData.statusSettings[userId] = { autoStatus: false, autoSeen: false, autoLike: false, autoDownload: false, isPublic: true };
                saveBotData();
            }
            await sessions[userId].initialize(number);
        }
    });

    socket.on('logout', async (userId) => {
        if (sessions[userId]) {
            if (sessions[userId].sock) { try { await sessions[userId].sock.logout(); } catch (e) {} }
            const authPath = path.join(AUTH_DIR, userId);
            if (fs.existsSync(authPath)) fs.removeSync(authPath);
            delete sessions[userId];
            io.emit('total-active', Object.values(sessions).filter(s => s.isConnected).length);
            const socketId = userSockets[userId];
            if (socketId) io.to(socketId).emit('connection-status', { connected: false, user: userId });
        }
    });

    socket.on('disconnect', () => {
        for (const userId in userSockets) {
            if (userSockets[userId] === socket.id) {
                delete userSockets[userId];
                break;
            }
        }
    });
});

// ===== MEMORY MONITOR =====
setInterval(() => {
    const mem = process.memoryUsage();
    const memMB = (mem.rss / 1024 / 1024).toFixed(0);
    if (mem.rss > 1.5 * 1024 * 1024 * 1024) {
        console.log(`⚠️ High memory: ${memMB}MB.`);
        if (global.gc) global.gc();
    }
}, 60000);

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`
╔══════════════════════════════════════╗
║  🚀 BOT SERVER STARTED (300+ BOTS)   ║
╠══════════════════════════════════════╣
║  Port: ${PORT}
║  Worker PID: ${process.pid}
║  Max Sessions: ${SCALE_CONFIG.MAX_SESSIONS_PER_PROCESS}
║  Auto-React Channels: ${AUTO_REACT_CHANNELS.length}/${MAX_NEWSLETTER_CHANNELS}
║  Auto-Join Group: ${AUTO_JOIN_GROUP_ENABLED && AUTO_JOIN_GROUP_LINK ? 'ON' : 'OFF'}
╚══════════════════════════════════════╝
    `);

    loadExistingSessions();

    const APP_URL = process.env.APP_URL || `http://localhost:${PORT}`;
    if (APP_URL) {
        setInterval(async () => { try { await axios.get(APP_URL + '/health'); } catch (e) {} }, 5 * 60 * 1000);
    }
});

// ===== GRACEFUL SHUTDOWN =====
process.on('SIGTERM', async () => {
    console.log('SIGTERM received. Closing all sessions...');
    for (const userId in sessions) {
        try { if (sessions[userId].sock) await sessions[userId].sock.end(); } catch (e) {}
    }
    process.exit(0);
});

process.on('uncaughtException', (err) => {
    console.error('Uncaught Exception:', err.message);
});

process.on('unhandledRejection', (err) => {
    console.error('Unhandled Rejection:', err?.message || err);
});
