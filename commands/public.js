async function publicCommand(sock, from, msg, q, isAdmin, botData, saveBotData, userId, args, session) {
    if (!isAdmin) return await sock.sendMessage(from, { text: "❌ ᴏɴʟʏ ᴏᴡɴᴇʀ ᴄᴀɴ ᴜsᴇ ᴛʜɪs ᴄᴏᴍᴍᴀɴᴅ." }, { quoted: msg });

    if (session) session.isPublic = true;
    if (botData) {
        if (!botData.statusSettings[userId]) botData.statusSettings[userId] = {};
        botData.statusSettings[userId].isPublic = true;
        if (saveBotData) saveBotData();
    }

    await sock.sendMessage(from, { text: "🌍 ʙᴏᴛ ɪs ɴᴏᴡ ɪɴ ᴘᴜʙʟɪᴄ ᴍᴏᴅᴇ. ᴇᴠᴇʀʏᴏɴᴇ ᴄᴀɴ ᴜsᴇ ɪᴛ." }, { quoted: msg });
}

module.exports = publicCommand;
