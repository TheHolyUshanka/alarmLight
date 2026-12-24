const { spawnSync } = require('node:child_process');
const path = require('node:path');
const publishing = process.argv.includes('--distribution');
const install = process.argv.includes('--install');
const windows = process.platform === 'win32';
const args = [publishing ? ':app:bundleRelease' : ':app:assembleRelease', '--max-workers=4', '--build-cache'];
if (publishing) args.push('-Pdistribution');
else args.push('-PreactNativeArchitectures=arm64-v8a');
function run(command, params, shell = false) {
  const result = spawnSync(command, params, {
    cwd: path.join(__dirname, '../android'),
    stdio: 'inherit',
    shell,
    env: { ...process.env, NODE_ENV: 'production' },
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
run(windows ? '.\\gradlew.bat' : './gradlew', args, windows);
if (install && !publishing) run('adb', ['install', '-r', 'app/build/outputs/apk/release/app-release.apk']);
