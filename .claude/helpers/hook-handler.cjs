#!/usr/bin/env node
async function readStdin() {
  if (process.stdin.isTTY) return '';
  return new Promise((resolve) => {
    let data = '';
    const timer = setTimeout(() => resolve(data), 500);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { data += chunk; });
    process.stdin.on('end', () => { clearTimeout(timer); resolve(data); });
    process.stdin.resume();
  });
}
async function main() {
  const [,, command] = process.argv;
  let hookInput = {};
  try {
    const stdinData = await readStdin();
    if (stdinData.trim()) hookInput = JSON.parse(stdinData);
  } catch {}
  const toolInput = hookInput.toolInput || hookInput.tool_input || {};
  const prompt = hookInput.prompt || hookInput.command || toolInput.command || '';
  if (command === 'pre-bash') {
    const cmd = String(hookInput.command || prompt || '').toLowerCase();
    const dangerous = ['rm -rf /', 'format c:', 'del /s /q c:\\', ':(){:|:&};:'];
    for (const d of dangerous) {
      if (cmd.includes(d)) {
        console.log(JSON.stringify({ permission: 'deny', user_message: 'Blocked dangerous command', agent_message: d }));
        return;
      }
    }
  }
  console.log(JSON.stringify({ permission: 'allow' }));
}
main().catch(() => console.log(JSON.stringify({ permission: 'allow' }))).finally(() => process.exit(0));
