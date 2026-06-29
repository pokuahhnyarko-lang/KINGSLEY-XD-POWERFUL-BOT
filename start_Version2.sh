#!/bin/bash

# WhatsApp Bot Starter Script

echo "🤖 Advanced WhatsApp Bot Starter"
echo "================================"

if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    npm install
fi

echo "🚀 Starting bot..."
npm start