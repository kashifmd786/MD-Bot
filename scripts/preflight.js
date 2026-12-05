#!/usr/bin/env node
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const commandDir = path.join(root, 'commands');
const files = fs.readdirSync(commandDir)
  .filter(name => name.endsWith('.js'))
  .map(name => path.join(commandDir, name));

const failures = [];
for (const file of files) {
  try {
    const exported = require(file);
    if (typeof exported !== 'function' && typeof exported !== 'object') {
      failures.push(`${path.relative(root, file)}: unsupported export`);
    }
  } catch (error) {
    failures.push(`${path.relative(root, file)}: ${error.message}`);
  }
}

for (const file of fs.readdirSync(path.join(commandDir, 'textmaker')).filter(name => name.endsWith('.js'))) {
  const full = path.join(commandDir, 'textmaker', file);
  try { require(full); } catch (error) { failures.push(`${path.relative(root, full)}: ${error.message}`); }
}

if (failures.length) {
  console.error('Preflight failed:');
  failures.forEach(item => console.error(`- ${item}`));
  process.exit(1);
}
console.log(`Preflight passed: ${files.length} command modules and Textmaker modules loaded.`);
process.exit(0);
