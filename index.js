const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const qrcode = require('qrcode-terminal');
const express = require('express');
const bodyParser = require('body-parser');

const app = express();
app.use(bodyParser.json());

let sock;

async function connectToWhatsApp() {
    const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');
    
    sock = makeWASocket({
        auth: state,
        printQRInTerminal: true // Render logs වල QR එක පෙන්වයි
    });

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        if (qr) qrcode.generate(qr, { small: true });

        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error instanceof Boom)?.output?.statusCode !== DisconnectReason.loggedOut;
            if (shouldReconnect) connectToWhatsApp();
        } else if (connection === 'open') {
            console.log('IFoundU WhatsApp Bot is Online! ✅');
        }
    });

    sock.ev.on('creds.update', saveCreds);
}

// Flutter App එකෙන් මැසේජ් යවන්න කතා කරන තැන (API Endpoint)
app.post('/send-invite', async (req, res) => {
    const { number, message } = req.body;
    try {
        const jid = number.replace(/\D/g, '') + '@s.whatsapp.net';
        await sock.sendMessage(jid, { text: message });
        res.status(200).json({ status: 'success' });
    } catch (e) {
        res.status(500).json({ status: 'error', message: e.message });
    }
});

// UptimeRobot එකට සර්වර් එක ඇහැරවලා තියන්න පුළුවන් වෙන්න 'ping' route එකක්
app.get('/ping', (req, res) => {
    res.status(200).send('Bot is awake!');
});

// Render එකෙන් දෙන PORT එක පාවිච්චි කිරීම
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`API Server running on port ${PORT}`);
    connectToWhatsApp();
});
