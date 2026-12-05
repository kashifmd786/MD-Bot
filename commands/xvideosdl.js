const axios = require('axios');
const cheerio = require('cheerio');

const HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml'
};

function getText(message) {
    const content = message.message?.ephemeralMessage?.message || message.message?.viewOnceMessage?.message || message.message?.viewOnceMessageV2?.message || message.message || {};
    return (content.conversation || content.extendedTextMessage?.text || content.imageMessage?.caption || content.videoMessage?.caption || '').trim();
}

async function resolveXvideos(url) {
    const response = await axios.get(url, { headers: HEADERS, timeout: 30000 });
    const $ = cheerio.load(response.data);
    const videoUrl = $('#html5video_base a').attr('href') || $('meta[property="og:video:url"]').attr('content') || $('meta[property="og:video"]').attr('content');
    if (!videoUrl) throw new Error('Video URL نہیں ملی');
    return {
        url: videoUrl,
        title: $('meta[property="og:title"]').attr('content') || 'XVideos video'
    };
}

async function xvideosDownloadCommand(sock, chatId, message) {
    const text = getText(message);
    const url = text.replace(/^\.xvideosdl\s*/i, '').trim();
    if (!url) {
        return sock.sendMessage(chatId, { text: 'استعمال: .xvideosdl <XVideos URL>' }, { quoted: message });
    }
    if (!/^https?:\/\/(www\.)?xvideos\.com\//i.test(url)) {
        return sock.sendMessage(chatId, { text: '❌ صرف درست XVideos URL دیں۔' }, { quoted: message });
    }

    try {
        await sock.sendMessage(chatId, { text: '⏳ Video تیار ہو رہی ہے...' }, { quoted: message });
        const video = await resolveXvideos(url);
        const safeTitle = video.title.replace(/[^\w\s-]/g, '').trim().slice(0, 80) || 'xvideos-video';
        await sock.sendMessage(chatId, {
            document: { url: video.url },
            mimetype: 'video/mp4',
            fileName: `${safeTitle}.mp4`,
            caption: '✅ Downloaded by 𝗦𝗛𝗔𝗛𝗘𝗘𝗡-𝗠𝗗-𝗕𝗢𝗧'
        }, { quoted: message });
    } catch (error) {
        console.error('[xvideosdl]', error.message);
        await sock.sendMessage(chatId, { text: '❌ Video download نہیں ہو سکی۔ Link یا service check کریں۔' }, { quoted: message });
    }
}

module.exports = xvideosDownloadCommand;
