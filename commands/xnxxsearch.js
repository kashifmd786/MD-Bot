const axios = require('axios');
const cheerio = require('cheerio');

const resultCache = new Map();
const HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml'
};

function getText(message) {
    const content = message.message?.ephemeralMessage?.message || message.message?.viewOnceMessage?.message || message.message?.viewOnceMessageV2?.message || message.message || {};
    return (content.conversation || content.extendedTextMessage?.text || content.imageMessage?.caption || content.videoMessage?.caption || '').trim();
}

async function searchXnxx(query) {
    const url = `https://www.xnxx.com/search/${encodeURIComponent(query)}/${Math.floor(Math.random() * 3) + 1}`;
    const response = await axios.get(url, { headers: HEADERS, timeout: 30000 });
    const $ = cheerio.load(response.data);
    const results = [];

    $('div.mozaique div.thumb-under').each((_, element) => {
        const link = $(element).find('a').first().attr('href');
        const title = $(element).find('a').first().attr('title') || $(element).find('a').first().text().trim();
        const info = $(element).find('p.metadata').text().trim();
        if (link && title) {
            results.push({ title, info, link: link.startsWith('http') ? link : `https://www.xnxx.com${link}` });
        }
    });

    return results.slice(0, 10);
}

async function xnxxSearchCommand(sock, chatId, message) {
    const text = getText(message);
    const query = text.replace(/^\.(xnxxsearch|xnxxs)\s*/i, '').trim();
    if (!query) {
        return sock.sendMessage(chatId, { text: 'استعمال: .xnxxsearch <search text>' }, { quoted: message });
    }

    try {
        await sock.sendMessage(chatId, { text: '⏳ Search ہو رہی ہے...' }, { quoted: message });
        const results = await searchXnxx(query);
        if (!results.length) {
            return sock.sendMessage(chatId, { text: '❌ کوئی result نہیں ملا۔' }, { quoted: message });
        }

        const sender = message.key.participant || message.key.remoteJid;
        resultCache.set(sender, results);
        const lines = results.map((item, index) => `*${index + 1}.* ${item.title}\n   ${item.info || 'No details'}\n   .xnxxdl ${index + 1}`);
        await sock.sendMessage(chatId, {
            text: `🔎 *Results for:* ${query}\n\n${lines.join('\n\n')}\n\n⚠️ صرف بالغ صارفین کے لیے۔`
        }, { quoted: message });
    } catch (error) {
        console.error('[xnxxsearch]', error.message);
        await sock.sendMessage(chatId, { text: '❌ Search service اس وقت دستیاب نہیں۔' }, { quoted: message });
    }
}

xnxxSearchCommand.getResultsFor = (sender) => resultCache.get(sender) || [];
module.exports = xnxxSearchCommand;
