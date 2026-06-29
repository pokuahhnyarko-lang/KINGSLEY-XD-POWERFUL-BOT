import makeWASocket, { 
  DisconnectReason, 
  useMultiFileAuthState,
  MessageType,
  Mimetype
} from '@whiskeysockets/baileys';
import pino from 'pino';
import chalk from 'chalk';
import qrcodeTerminal from 'qrcode-terminal';
import fs from 'fs-extra';
import NodeCache from 'node-cache';
import { parsePhoneNumber, isValidPhoneNumber } from 'libphonenumber-js';
import { performance } from 'performance-now';
import moment from 'moment-timezone';
import { confuse } from 'js-confuser';
import express from 'express';
import dotenv from 'dotenv';
import { Boom } from '@hapi/boom';
import axios from 'axios';

dotenv.config();

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });
const msgRetryCounterCache = new NodeCache({ stdTTL: 600 });
const app = express();

app.use(express.json());

// Command handler
const commands = new Map();

class WhatsAppBot {
  constructor() {
    this.sock = null;
    this.phoneNumber = process.env.PHONE_NUMBER || '';
    this.autoResponse = true;
    this.commandPrefix = process.env.COMMAND_PREFIX || '.';
  }

  async initialize() {
    try {
      const { state, saveCreds } = await useMultiFileAuthState('auth_info_baileys');

      this.sock = makeWASocket({
        auth: state,
        logger: logger,
        printQRInTerminal: true,
        msgRetryCounterCache,
        shouldSyncHistoryMessage: () => false,
        generateHighQualityLinkPreview: true,
        syncFullHistory: false,
        markOnlineOnConnect: true
      });

      // Connection updates
      this.sock.ev.on('connection.update', (update) => {
        this.handleConnectionUpdate(update);
      });

      // Handle messages
      this.sock.ev.on('messages.upsert', (m) => {
        this.handleMessage(m);
      });

      // Save credentials
      this.sock.ev.on('creds.update', saveCreds);

      // Store socket reference
      global.sock = this.sock;

    } catch (error) {
      logger.error('Initialization error:', error);
      setTimeout(() => this.initialize(), 5000);
    }
  }

  async handleConnectionUpdate(update) {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      logger.info('QR Code generated - scan with WhatsApp');
      qrcodeTerminal.generate(qr, { small: true });
    }

    if (connection === 'connecting') {
      logger.info(chalk.blue('🔄 Connecting...'));
    }

    if (connection === 'open') {
      logger.info(chalk.green('✅ Bot Connected Successfully!'));
      logger.info(chalk.cyan(`📱 Bot Number: ${this.sock.user.id}`));
    }

    if (connection === 'close') {
      const shouldReconnect = 
        (lastDisconnect?.error)?.output?.statusCode !== DisconnectReason.loggedOut;
      
      if (shouldReconnect) {
        logger.info(chalk.yellow('⚠️  Connection closed. Reconnecting...'));
        setTimeout(() => this.initialize(), 3000);
      } else {
        logger.info(chalk.red('❌ Logged out'));
      }
    }
  }

  async handleMessage(m) {
    const message = m.messages[0];
    if (!message.message) return;

    const isGroup = message.key.remoteJid.endsWith('@g.us');
    const sender = message.key.pushName || 'Unknown';
    const senderJid = message.key.participant || message.key.remoteJid;
    const text = message.message.conversation || message.message.extendedTextMessage?.text || '';
    const timestamp = moment(message.messageTimestamp * 1000).tz('Africa/Accra').format('YYYY-MM-DD HH:mm:ss');

    logger.info(`${chalk.green(sender)}: ${text} [${timestamp}]`);

    // Process commands
    if (text.startsWith(this.commandPrefix)) {
      await this.processCommand(text, message, senderJid);
    }
  }

  async processCommand(text, message, senderJid) {
    const args = text.slice(this.commandPrefix.length).trim().split(/ +/);
    const command = args.shift().toLowerCase();

    try {
      switch (command) {
        case 'ping':
          await this.sendMessage(message.key.remoteJid, { text: '🏓 Pong!' });
          break;

        case 'help':
          await this.sendHelpMenu(message.key.remoteJid);
          break;

        case 'time':
          const time = moment().tz('Africa/Accra').format('YYYY-MM-DD HH:mm:ss');
          await this.sendMessage(message.key.remoteJid, { text: `⏰ Current Time: ${time}` });
          break;

        case 'validate':
          if (args.length > 0) {
            const phoneNum = args[0];
            const isValid = isValidPhoneNumber(phoneNum, 'GH');
            const response = isValid ? `✅ Valid phone number: ${phoneNum}` : `❌ Invalid phone number: ${phoneNum}`;
            await this.sendMessage(message.key.remoteJid, { text: response });
          }
          break;

        case 'quote':
          const quote = await this.fetchRandomQuote();
          await this.sendMessage(message.key.remoteJid, { text: quote });
          break;

        case 'echo':
          const echoText = args.join(' ');
          await this.sendMessage(message.key.remoteJid, { text: echoText || 'No text provided' });
          break;

        case 'status':
          const uptime = Math.floor(process.uptime());
          const statusMsg = `📊 Bot Status:\n✅ Connected\n⏱️ Uptime: ${uptime}s\n💾 Memory: ${Math.round(process.memoryUsage().heapUsed / 1024 / 1024)}MB`;
          await this.sendMessage(message.key.remoteJid, { text: statusMsg });
          break;

        default:
          await this.sendMessage(message.key.remoteJid, { text: `❓ Unknown command: ${command}\nType ${this.commandPrefix}help for commands` });
      }
    } catch (error) {
      logger.error('Command error:', error);
      await this.sendMessage(message.key.remoteJid, { text: '❌ Error processing command' });
    }
  }

  async sendHelpMenu(jid) {
    const helpText = `
╔════════════════════════════════╗
║   📱 ADVANCED WHATSAPP BOT 📱   ║
╚════════════════════════════════╝

🔹 *Available Commands:*

${this.commandPrefix}ping - Check if bot is alive
${this.commandPrefix}help - Show this help menu
${this.commandPrefix}time - Get current time
${this.commandPrefix}validate <phone> - Validate phone number
${this.commandPrefix}quote - Get random quote
${this.commandPrefix}echo <text> - Echo your message
${this.commandPrefix}status - Show bot status

╔════════════════════════════════╗
║  Made with ❤️ Using Baileys    ║
╚════════════════════════════════╝
    `;
    await this.sendMessage(jid, { text: helpText });
  }

  async fetchRandomQuote() {
    try {
      const response = await axios.get('https://api.quotable.io/random');
      return `💬 "${response.data.content}"\n— ${response.data.author}`;
    } catch (error) {
      return '💬 "Keep pushing forward!" — Unknown';
    }
  }

  async sendMessage(jid, message) {
    try {
      await this.sock.sendMessage(jid, message);
    } catch (error) {
      logger.error('Send message error:', error);
    }
  }
}

// Initialize bot
const bot = new WhatsAppBot();
bot.initialize();

// Express server for monitoring
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    timestamp: new Date(),
    botConnected: global.sock?.user ? true : false 
  });
});

app.post('/send-message', express.json(), async (req, res) => {
  const { jid, message } = req.body;
  try {
    await global.sock.sendMessage(jid, { text: message });
    res.json({ success: true });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  logger.info(chalk.cyan(`🚀 Server running on port ${PORT}`));
});