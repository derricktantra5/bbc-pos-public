const fs = require('fs');
const { execSync } = require('child_process');

console.log("Starting Mobile Build (Capacitor mode)...");

const apiPath = './src/app/api';
const hiddenApiPath = './src/app/_api_hidden';

try {
  // Temporarily hide the API routes so Next.js static export doesn't crash on dynamic API endpoints
  if (fs.existsSync(apiPath)) {
    console.log("Hiding API directory to prevent static export errors...");
    fs.renameSync(apiPath, hiddenApiPath);
  }
  
  // Execute the Next build with BUILD_MOBILE flag to trigger output: 'export'
  execSync('BUILD_MOBILE=1 npx next build', { stdio: 'inherit' });
  
  console.log("Mobile build completed successfully! The 'out' directory is ready for Capacitor.");
} catch (e) {
  console.error("Mobile build failed:", e);
  process.exit(1);
} finally {
  // Always restore the API directory, even if the build fails
  if (fs.existsSync(hiddenApiPath)) {
    console.log("Restoring API directory...");
    fs.renameSync(hiddenApiPath, apiPath);
  }
}
