// Textmaker command: .impressive
const command = require('./textmaker/impressive.js');

module.exports = async function impressiveCommand(sock, from, msg, q, isAdmin, botData, saveBotData, userId, args) {
    const reply = (text) => sock.sendMessage(from, { text }, { quoted: msg });
    const react = (emoji) => sock.sendMessage(from, { react: { text: emoji, key: msg.key } });
    const extra = { reply, react, from, isAdmin, botData, saveBotData, userId };
    return command.execute(sock, msg, args || [], extra);
};
