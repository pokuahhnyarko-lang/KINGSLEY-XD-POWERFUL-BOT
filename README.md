# KINGSLEY-XD-POWERFUL-BOT

A powerful, feature-rich WhatsApp bot built with Node.js and Baileys.

## Features

✅ WhatsApp Web Automation
✅ Command Processing
✅ Phone Number Validation
✅ Timezone Support
✅ Quote API Integration
✅ Bot Status Monitoring
✅ Express API Integration
✅ Secure Credentials Management

## Installation

### Step 1: Install Node.js
Download from: https://nodejs.org/ (LTS version recommended)

### Step 2: Clone/Download Project
```bash
git clone your-repo-url
cd whatsapp-bot
````
### Step 3: Install Dependencies
````bash
npm install
````
Step 4: Configure Environment
Edit .env file:

````
PHONE_NUMBER=233XXXXXXXXX
COMMAND_PREFIX=.
LOG_LEVEL=info
PORT=3000
````
````
npm start
````
Scan the QR code with WhatsApp to authenticate.

Available Commands
.ping - Check if bot is alive
.help - Show help menu
.time - Get current time
.validate <phone> - Validate phone number
.quote - Get random quote
.echo <text> - Echo message
.status - Show bot status
Deployment on Katabump
Prerequisites
Katabump account (https://katabump.com)
SSH access configured

Alternative: Deploy via Git
Push to GitHub
Connect Katabump to GitHub
Select repository and branch
Set environment variables in Katabump dashboard
Deploy
Mobile Storage Setup
For running on your phone, use Termux:

Install Termux from Play Store
Run these commands:

````bash
pkg install nodejs
pkg install git
git clone your-repo-url
cd whatsapp-bot
npm install
npm start
````
