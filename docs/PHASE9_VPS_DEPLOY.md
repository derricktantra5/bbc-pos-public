# Phase 9: VPS Deployment Guide

**Stack:** Next.js 14 + Prisma + MySQL + PM2 + Nginx + SSL (Certbot)  
**Provider:** Hostinger KVM 2 (Ubuntu 22.04)  
**Domains:**
- `bigbrewcoffee.id` → Membership web + marketing site
- `pos.bigbrewcoffee.id` → BBC POS backoffice + API

---

## Step 0: Prerequisites (Zonula does this)

1. Get VPS from Hostinger → copy IP address + root password
2. In Rumahweb DNS panel:
   - A record: `bigbrewcoffee.id` → `<VPS_IP>`
   - A record: `pos.bigbrewcoffee.id` → `<VPS_IP>`
   - A record: `www.bigbrewcoffee.id` → `<VPS_IP>`
   - TTL: 300 (5 min for fast propagation)
3. Share VPS IP + root password with Bob → Bob handles the rest

---

## Step 1: Initial Server Setup

SSH in as root:
```bash
ssh root@<VPS_IP>
```

Run the bootstrap script:
```bash
bash <(curl -s https://raw.githubusercontent.com/your-repo/setup.sh)
```

Or manually:
```bash
# Update system
apt update && apt upgrade -y

# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# Install MySQL 8.0
apt install -y mysql-server
mysql_secure_installation

# Install Nginx
apt install -y nginx

# Install PM2
npm install -g pm2

# Install Certbot (SSL)
apt install -y certbot python3-certbot-nginx

# Install git
apt install -y git

# Create app user (never run app as root)
adduser --disabled-password --gecos "" appuser
usermod -aG sudo appuser

echo "✅ Server bootstrap complete"
```

---

## Step 2: MySQL Database Setup

```bash
mysql -u root -p
```

```sql
-- Create BBC POS database + user
CREATE DATABASE bbc_pos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'bbc_app'@'localhost' IDENTIFIED BY '<STRONG_PASSWORD>';
GRANT ALL PRIVILEGES ON bbc_pos.* TO 'bbc_app'@'localhost';

-- (Optional) Keep existing members DB if migrating
CREATE DATABASE bigx3416_members CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'members_app'@'localhost' IDENTIFIED BY '<STRONG_PASSWORD>';
GRANT ALL PRIVILEGES ON bigx3416_members.* TO 'members_app'@'localhost';

FLUSH PRIVILEGES;
EXIT;
```

---

## Step 3: Deploy BBC POS App

```bash
# Switch to appuser
su - appuser

# Create app directory
mkdir -p /home/appuser/apps
cd /home/appuser/apps

# Clone repo (needs GitHub access token or deploy key)
git clone https://github.com/derricktantra5/bbc-pos.git bbc-pos
cd bbc-pos

# Checkout production branch (main, not bob)
git checkout main

# Create .env.production
cat > .env.production << 'EOF'
DATABASE_URL="mysql://bbc_app:<PASSWORD>@localhost:3306/bbc_pos"
NEXT_PUBLIC_APP_URL="https://pos.bigbrewcoffee.id"
NODE_ENV=production
EOF

# Install dependencies
npm ci --production=false

# Run Prisma migrations
npx prisma migrate deploy

# Build Next.js
npm run build

echo "✅ BBC POS app built"
```

---

## Step 4: PM2 Process Manager

```bash
# Create PM2 ecosystem config
cat > /home/appuser/apps/bbc-pos/ecosystem.config.js << 'EOF'
module.exports = {
  apps: [
    {
      name: 'bbc-pos',
      script: 'node_modules/.bin/next',
      args: 'start',
      cwd: '/home/appuser/apps/bbc-pos',
      instances: 1,
      autorestart: true,
      watch: false,
      max_memory_restart: '1G',
      env: {
        NODE_ENV: 'production',
        PORT: 3001,
      },
      env_file: '/home/appuser/apps/bbc-pos/.env.production',
    },
  ],
};
EOF

# Start app
cd /home/appuser/apps/bbc-pos
pm2 start ecosystem.config.js

# Save PM2 config + auto-start on reboot
pm2 save
pm2 startup  # Run the command it outputs as root
```

---

## Step 5: Nginx Configuration

```bash
# BBC POS Backoffice config
sudo tee /etc/nginx/sites-available/pos.bigbrewcoffee.id << 'EOF'
server {
    listen 80;
    server_name pos.bigbrewcoffee.id;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;

    # Gzip compression
    gzip on;
    gzip_types text/plain text/css application/json application/javascript text/xml application/xml application/xml+rss text/javascript;

    # Max upload size (for product images)
    client_max_body_size 10M;

    location / {
        proxy_pass http://localhost:3001;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 60s;
    }

    # Static assets cache
    location /_next/static {
        proxy_pass http://localhost:3001;
        proxy_cache_valid 200 1y;
        add_header Cache-Control "public, immutable";
    }

    # Public assets cache
    location /public {
        proxy_pass http://localhost:3001;
        proxy_cache_valid 200 7d;
    }
}
EOF

# Membership/marketing site (if migrating to VPS)
sudo tee /etc/nginx/sites-available/bigbrewcoffee.id << 'EOF'
server {
    listen 80;
    server_name bigbrewcoffee.id www.bigbrewcoffee.id;

    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;

    # If membership Node.js app runs on port 3002
    location / {
        proxy_pass http://localhost:3002;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
EOF

# Enable sites
sudo ln -s /etc/nginx/sites-available/pos.bigbrewcoffee.id /etc/nginx/sites-enabled/
sudo ln -s /etc/nginx/sites-available/bigbrewcoffee.id /etc/nginx/sites-enabled/
sudo rm -f /etc/nginx/sites-enabled/default

# Test config
sudo nginx -t

# Reload Nginx
sudo systemctl reload nginx

echo "✅ Nginx configured"
```

---

## Step 6: SSL Certificates (HTTPS)

> DNS propagation must complete first (check: `dig pos.bigbrewcoffee.id +short`)

```bash
# Issue SSL cert for both domains
sudo certbot --nginx -d pos.bigbrewcoffee.id
sudo certbot --nginx -d bigbrewcoffee.id -d www.bigbrewcoffee.id

# Verify auto-renewal
sudo certbot renew --dry-run

echo "✅ SSL certificates installed"
```

---

## Step 7: Firewall

```bash
sudo ufw allow ssh
sudo ufw allow http
sudo ufw allow https
sudo ufw allow 3306/tcp  # MySQL (only if remote access needed — disable otherwise)
sudo ufw --force enable
sudo ufw status

echo "✅ Firewall configured"
```

---

## Step 8: Deploy Key for Auto-Deploy

To allow pulling from GitHub without password:

```bash
# Generate deploy key
ssh-keygen -t ed25519 -C "bbc-pos-vps-deploy" -f ~/.ssh/github_deploy -N ""
cat ~/.ssh/github_deploy.pub
```

1. Copy the public key output
2. In GitHub repo → Settings → Deploy Keys → Add key (read-only)
3. Configure SSH:
```bash
cat >> ~/.ssh/config << 'EOF'
Host github.com
  IdentityFile ~/.ssh/github_deploy
  StrictHostKeyChecking no
EOF
```

---

## Step 9: Update Script (for future deploys)

```bash
# Create update script
cat > /home/appuser/apps/bbc-pos/deploy.sh << 'DEPLOY'
#!/bin/bash
set -e
echo "🚀 Deploying BBC POS..."

cd /home/appuser/apps/bbc-pos
git pull origin main
npm ci --production=false
npx prisma migrate deploy
npm run build
pm2 restart bbc-pos

echo "✅ Deployment complete: $(date)"
DEPLOY

chmod +x /home/appuser/apps/bbc-pos/deploy.sh
echo "Deploy script ready at: /home/appuser/apps/bbc-pos/deploy.sh"
```

Future deploys: just SSH in and run `./deploy.sh`

---

## Verification Checklist

After all steps complete, verify:

- [ ] `https://pos.bigbrewcoffee.id` loads BBC POS login
- [ ] Login works (test with seeded user)
- [ ] POS page loads products/menu
- [ ] Create a test transaction → check inventory, finance, cashflow
- [ ] Members page — search a member, view loyalty stamps
- [ ] Reports → Sales, Inventory, Finance all render
- [ ] Mobile → `https://pos.bigbrewcoffee.id/mobile/` (tablet browser) loads
- [ ] PM2 shows `bbc-pos` as `online` (`pm2 status`)
- [ ] SSL cert is valid (padlock in browser)

---

## Environment Variables Reference

| Variable | Example Value | Notes |
|---|---|---|
| `DATABASE_URL` | `mysql://bbc_app:pass@localhost:3306/bbc_pos` | MySQL connection |
| `NEXT_PUBLIC_APP_URL` | `https://pos.bigbrewcoffee.id` | Used for QR code base URLs |
| `NODE_ENV` | `production` | Must be `production` for build |

---

## Rollback Plan

If deploy fails:
```bash
cd /home/appuser/apps/bbc-pos
git log --oneline -5           # Find last good commit
git checkout <commit-hash>
npm run build
pm2 restart bbc-pos
```

If DB migration fails:
```bash
# Rollback last migration
npx prisma migrate resolve --rolled-back <migration-name>
```

---

## Estimated Setup Time

| Step | Time |
|---|---|
| Server bootstrap | 5 min |
| MySQL setup | 5 min |
| App deploy + build | 10 min |
| Nginx + SSL | 10 min |
| Testing | 15 min |
| **Total** | **~45 min** |

---

*Prepared by Bob — 2026-03-25 02:00 AM Asia/Jakarta*  
*Ready to run the moment VPS IP + root password are provided.*
