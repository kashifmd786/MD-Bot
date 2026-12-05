const fs = require('fs');
const path = require('path');

const DATA_FILE = path.join(__dirname, '../data/autovv.json');

function loadData() {
    try {
        return JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    } catch {
        return { enabled: false };
    }
}

function saveData(data) {
    fs.mkdirSync(path.dirname(DATA_FILE), {
        recursive: true
    });

    fs.writeFileSync(
        DATA_FILE,
        JSON.stringify(data, null, 2)
    );
}

async function autoVvCommand(sock, from, msg, args) {
    const action = (args || '').trim().toLowerCase();
    const data = loadData();

    if (action === 'on') {
        data.enabled = true;
        saveData(data);

        return sock.sendMessage(from, {
            text: '✅ Auto View Once Delete Enabled!'
        }, { quoted: msg });
    }

    if (action === 'off') {
        data.enabled = false;
        saveData(data);

        return sock.sendMessage(from, {
            text: '❌ Auto View Once Delete Disabled!'
        }, { quoted: msg });
    }

    if (action === 'status') {
        return sock.sendMessage(from, {
            text: `Auto View Once Delete: ${
                data.enabled ? 'ON ✅' : 'OFF ❌'
            }`
        }, { quoted: msg });
    }

    return sock.sendMessage(from, {
        text: `╭━━〔 AUTO VV 〕━━╮
┃ .autovv on
┃ .autovv off
┃ .autovv status
╰━━━━━━━━━━━━━━╯`
    }, { quoted: msg });
}

async function handleAutoVv(sock, msg) {
    const data = loadData();

    if (!data.enabled || !msg.message) return;

    const message = msg.message;

    const isViewOnce =
        message.viewOnceMessage ||
        message.viewOnceMessageV2 ||
        message.viewOnceMessageV2Extension ||
        message.ephemeralMessage?.message?.viewOnceMessage ||
        message.ephemeralMessage?.message?.viewOnceMessageV2;

    if (!isViewOnce) return;

    try {
        await sock.sendMessage(msg.key.remoteJid, {
            delete: msg.key
        });
    } catch (error) {
        console.error('Auto VV Delete Error:', error);
    }
}

module.exports = {
    autoVvCommand,
    handleAutoVv
};