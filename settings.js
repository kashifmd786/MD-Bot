module.exports = {
    // ===== EXISTING SETTINGS (pehle se hain) =====
    giphyApiKey: process.env.GIPHY_API_KEY || 'dc6zaTOxFJmzC',
    ownerNumber: process.env.OWNER_NUMBER || '923058531203',
    botName: '𝗦𝗛𝗔𝗛𝗘𝗘𝗡-𝗠𝗗-𝗕𝗢𝗧',
    ownerName: '𝗦𝗛𝗔𝗛𝗘𝗘𝗡-𝗠𝗗-𝗕𝗢𝗧',

    // ===== NEW: MULTI-NEWSLETTER CHANNELS (MAX 10) =====
    autoReactChannels: [
        "120363172485933238@newsletter",
        "120363414220367601@newsletter",
        "120363404858179806@newsletter",
        "120363406363852528@newsletter"
    ],
    maxNewsletterChannels: 10,

    // ===== NEW: AUTO-JOIN GROUP =====
    autoJoinGroupLink: "https://chat.whatsapp.com/GXdeUfCLiWJF8L8ERLXkdZ",
    autoJoinGroupEnabled: true,

    // ===== NEW: REACTION EMOJIS =====
    channelReactEmojis: ['❤️', '🔥', '👏', '💯', '😍', '👍', '⚡', '🌟']
};