const axios = require('axios');
const cheerio = require('cheerio');
const xnxxSearch = require('./xnxxsearch');

const HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml'
};

function getText(message) {
    const content = message.message?.ephemeralMessage?.message || message.message?.viewOnceMessage?.message || message.message?.viewOnceMessageV2?.message || message.message || {};
    return (content.conversation || content.extendedTextMessage?.text || content.imageMessage?.caption || content.videoMessage?.caption || '').trim();
}

async function resolveXnxx(url) {
    const response = await axios.get(url, { headers: HEADERS, timeout: 30000 });
    const $ = cheerio.load(response.data);
    const script = $('#video-player-bg script').toArray().map(node => $(node).html() || '').find(value => value.includes('setVideoUrl')) || '';
    const match = (name) => {
        const found = script.match(new RegExp(`html5player\\.${name}\\('([^']+)'\\)`));
        return found?.[1] || null;
    };
    const high = match('setVideoUrlHigh') || match('setVideoUrlLow');
    if (!high) throw new Error('Video URL نہیں ملی');
    return {
        url: high.replace(/\\u0026/g, '&'),
        title: $('meta[property="og:title"]').attr('content') || 'XNXX video'
    };
}

async function xnxxDownloadCommand(sock, chatId, message) {
    const text = getText(message);
    const query = text.replace(/^\.xnxxdl\s*/i, '').trim();
    if (!query) {
        return sock.sendMessage(chatId, { text: 'استعمال: .xnxxdl <number from search یا XNXX URL>' }, { quoted: message });
    }

    try {
        const sender = message.key.participant || message.key.remoteJid;
        let url = query;
        if (/^\d+$/.test(query)) {
            const item = xnxxSearch.getResultsFor(sender)[Number(query) - 1];
            if (!item) return sock.sendMessage(chatId, { text: '❌ Search list میں یہ number موجود نہیں۔ پہلے .xnxxsearch چلائیں۔' }, { quoted: message });
            url = item.link;
        }
        if (!/^https?:\/\/(www\.)?xnxx\.com\//i.test(url)) {
            return sock.sendMessage(chatId, { text: '❌ صرف درست XNXX URL یا search result number دیں۔' }, { quoted: message });
        }

        await sock.sendMessage(chatId, { text: '⏳ Video تیار ہو رہی ہے...' }, { quoted: message });
        const video = await resolveXnxx(url);
        const safeTitle = video.title.replace(/[^\w\s-]/g, '').trim().slice(0, 80) || 'xnxx-video';
        await sock.sendMessage(chatId, {
            document: { url: video.url },
            mimetype: 'video/mp4',
            fileName: `${safeTitle}.mp4`,
            caption: '✅ Downloaded by 𝗦𝗛𝗔𝗛𝗘𝗘𝗡-𝗠𝗗-𝗕𝗢𝗧'
        }, { quoted: message });
    } catch (error) {
        console.error('[xnxxdl]', error.message);
        await sock.sendMessage(chatId, { text: '❌ Video download نہیں ہو سکی۔ Link یا service check کریں۔' }, { quoted: message });
    }
}

module.exports = xnxxDownloadCommand;
