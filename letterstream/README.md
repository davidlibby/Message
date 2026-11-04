# letterstream

Mail a PDF as a physical letter (certified by default) through the LetterStream API, from the command line. Two steps: a free **preauth** that returns the price, then a **release** that mails it.

Start here: [GETTING_STARTED.md](GETTING_STARTED.md).

- `letterstream.js`: the tool. Node 18+, no dependencies.
- Keys come from the `LETTERSTREAM_API_ID` and `LETTERSTREAM_API_KEY` environment variables.
- `ledger.jsonl` (created on first run, gitignored): every preauth and release.

Shared by Adam Metz, November 2026.
