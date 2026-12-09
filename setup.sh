#!/bin/bash
# zoopcard — first-time setup script
# Run this on your server after cloning the repo

set -e

echo "🟢 Installing dependencies..."
npm install

echo "🟢 Generating Prisma client..."
npx prisma generate

echo "🟢 Running database migrations..."
npx prisma migrate dev --name init

echo "🟢 Setup complete! Start the dev server with:"
echo "   npm run dev"
