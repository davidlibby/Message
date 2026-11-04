# Getting started: mail a letter from your computer

This tool takes a PDF and has LetterStream print it and mail it as a real letter, certified by default. You run it in two steps, so you always see the price before anything is mailed.

## One-time setup (about 10 minutes)

1. **Install Node.js** (version 18 or newer) from nodejs.org if you don't have it. Check with `node -v`.
2. **Get your LetterStream API keys.** Log in at letterstream.com, open your account's API page, and copy your **API ID** and **API Key**. Your card on file pays for letters.
3. **Put the keys in your terminal**, never in a file you commit:
   ```bash
   export LETTERSTREAM_API_ID="your-id"
   export LETTERSTREAM_API_KEY="your-key"
   ```
   To keep them between sessions, add those two lines to your shell profile (`~/.zshrc` on a Mac).

## Mailing a letter

**Step 1: get the price (free, nothing is mailed).**
```bash
node letterstream.js preauth --pdf letter.pdf \
  --to   "Jane Smith:Billing Dept:123 Main St:Suite 4:Springfield:IL:62701" \
  --from "David Libby::456 Oak Ave::Chicago:IL:60614"
```
Addresses are 7 parts separated by colons: name, second line (or blank), street, unit (or blank), city, 2-letter state, ZIP. Leave a blank part empty, like `::`. Don't use a colon inside a part ("Suite 4", not "Suite: 4").

You'll get back a price (`<cost>`) and an `authcode`. A 1-page certified letter is about $11; first-class is about $1.19 (add `--mailtype firstclass`).

**Step 2: check it, then mail it.** Open the PDF, check both addresses and the price, then:
```bash
node letterstream.js release YOUR_AUTHCODE --confirm
```
This charges your card and mails the letter. Without `--confirm` the tool refuses.

## Good to know

- **The authcode is in `ledger.jsonl`** in the same folder. Every preauth and release is recorded there.
- **Tracking:** a preauth shows a tracking number, but it's only real after you release.
- **Run release once.** If it errors, read the message before trying again; releasing twice mails twice.
- **Keep letters out of git.** Letters often carry account numbers. The included `.gitignore` already skips PDFs and the ledger.
