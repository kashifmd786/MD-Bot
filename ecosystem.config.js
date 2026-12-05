module.exports = {
  apps: [{
    name: "SHAHEEN-MD-BOT",
    script: "./index.js",
    watch: false,
    autorestart: true,
    max_memory_restart: "2G",
    kill_timeout: 10000,
    env: { NODE_ENV: "production" }
  }]
};
