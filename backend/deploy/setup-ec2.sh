#!/usr/bin/env bash
set -euo pipefail

# Install Node.js 20
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs nginx

# Create app directory
sudo mkdir -p /opt/proazure/backend /var/log/proazure
sudo chown -R "$USER:$USER" /opt/proazure

echo "Copy the backend files into /opt/proazure/backend, then run:"
echo "  cd /opt/proazure/backend && npm ci && cp .env.example .env && nano .env"
echo "  sudo cp deploy/proazure-backend.service /etc/systemd/system/"
echo "  sudo systemctl daemon-reload && sudo systemctl enable --now proazure-backend"
echo "  sudo cp nginx/proazure.conf /etc/nginx/sites-available/proazure"
echo "  sudo ln -sf /etc/nginx/sites-available/proazure /etc/nginx/sites-enabled/proazure"
echo "  sudo nginx -t && sudo systemctl reload nginx"
