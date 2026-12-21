# AM Prem Toolkit — Multi-Platform Bot

Bot Telegram + WhatsApp terintegrasi dalam satu project, memakai **satu core engine** (`src/core/toolkit.js`) dari source asli.

## Credits

- **Creator:** IzzXd
- **Base:** https://am.noxxyrorr.biz.id
- **Channel:** https://whatsapp.com/channel/0029VbDyL6d9RZAh3JjEM325

Header pada `src/core/toolkit.js` **tidak boleh dihapus** — integrity check (`_hd`/`_ld`/`_ck`) akan gagal dan semua fungsi akan throw `ctx invalid`.

## Instalasi

```bash
git clone <repo-url>
cd am-prem-toolkit
npm install
cp .env.example .env
# isi .env
npm start