// BBC POS — Capacitor Android build script
// Usage: node build-mobile.js
// Requires: Android Studio + Android SDK installed, `android/` folder initialized via `npx cap add android`

const { execSync } = require('child_process');

console.log('Building BBC POS for Capacitor (Android)...\n');

try {
  console.log('[1/3] Generating Prisma client...');
  execSync('npx prisma generate', { stdio: 'inherit' });

  console.log('\n[2/3] Building Next.js static export (BUILD_MOBILE=1)...');
  execSync('npx next build', {
    stdio: 'inherit',
    env: { ...process.env, BUILD_MOBILE: '1' },
  });

  console.log('\n[3/3] Syncing web assets to Capacitor Android...');
  execSync('npx cap sync android', { stdio: 'inherit' });

  console.log('\nDone. Open Android Studio → android/ folder → Build > Generate Signed APK.');
} catch (err) {
  console.error('\nBuild failed:', err.message);
  process.exit(1);
}
