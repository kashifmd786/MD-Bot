async function privateCommand(sock, from, msg, q, isAdmin, botData, saveBotData, userId, args, session) {
    if (!isAdmin) return await sock.sendMessage(from, { text: "❌ ᴏɴʟʏ ᴏᴡɴᴇʀ ᴄᴀɴ ᴜsᴇ ᴛʜɪs ᴄᴏᴍᴍᴀɴᴅ." }, { quoted: msg });

    if (session) session.isPublic = false;
    if (botData) {
        if (!botData.statusSettings[userId]) botData.statusSettings[userId] = {};
        botData.statusSettings[userId].isPublic = false;
        if (saveBotData) saveBotData();
    }

    await sock.sendMessage(from, { text: "🔐 ʙᴏᴛ ɪs ɴᴏᴡ ɪɴ ᴘʀɪᴠᴀᴛᴇ ᴍᴏᴅᴇ. ᴏɴʟʏ ᴛʜᴇ ᴏᴡɴᴇʀ ᴄᴀɴ ᴜsᴇ ɪᴛ." }, { quoted: msg });
}

module.exports = privateCommand;
