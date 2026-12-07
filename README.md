# 阿拉伯世界媒体情报监测（GitHub 部署版）
文件：index.html（页面）、monitor.py（抓取与生成）、feeds.json（订阅源）、.github/workflows/monitor.yml（定时任务）。
密钥只放在 GitHub 仓库的 Secrets（名称 ANTHROPIC_API_KEY），不要写进任何文件。
日本时间用户：把 monitor.yml 里的 cron 改为 "0 23 * * *"、"0 5 * * *"、"0 10 * * *"，并把 TZ 改为 Asia/Tokyo。
