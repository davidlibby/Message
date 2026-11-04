#!/usr/bin/env node
'use strict';
/**
 * LetterStream mailer — send a PDF as a physical letter (certified by default).
 *
 * Two steps, always:
 *   1. preauth  — LetterStream prices the job and returns an authcode. No charge, nothing mailed.
 *   2. release  — charges the card on file and mails the letter. Only after a person has checked
 *                 the PDF, both addresses and the price.
 *
 * Usage:
 *   node letterstream.js preauth --pdf letter.pdf \
 *     --to   "Name:Name2:Addr1:Addr2:City:ST:Zip" \
 *     --from "Name:Name2:Addr1:Addr2:City:ST:Zip" \
 *     [--mailtype certified|firstclass] [--pages N] [--job name]
 *   node letterstream.js release <authcode> --confirm
 *
 * Credentials: LETTERSTREAM_API_ID / LETTERSTREAM_API_KEY environment variables (your own
 * LetterStream account: Account > API). Never commit them or paste them into chat.
 *
 * Shared by Adam Metz, 2026-11-04. Auth and form fields are from a script that has mailed real
 * certified letters; preauth tested 2026-11-04.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const API_URL = 'https://www.letterstream.com/apis/index.php';
const LEDGER = path.join(__dirname, 'ledger.jsonl'); // gitignored; one line per preauth/release

function secret(name) {
  const v = (process.env[name] || '').trim();
  if (!v) throw new Error(`${name} is not set. See GETTING_STARTED.md`);
  return v;
}

function buildAuth(apiKey) {
  const uniqueId = String(Date.now()); // one-time numeric id
  const stringToHash = uniqueId.slice(-6) + apiKey + uniqueId.slice(0, 6);
  const hash = crypto.createHash('md5').update(Buffer.from(stringToHash).toString('base64')).digest('hex');
  return { uniqueId, hash };
}

// "Name:Name2:Addr1:Addr2:City:ST:Zip" — 7 colon-separated fields; Name2 and Addr2 may be empty.
function checkAddress(label, s) {
  const parts = (s || '').split(':');
  if (parts.length !== 7 || !parts[0] || !parts[2] || !parts[4] || !/^[A-Z]{2}$/.test(parts[5]) || !/^\d{5}(-\d{4})?$/.test(parts[6])) {
    throw new Error(`--${label} must be "Name:Name2:Addr1:Addr2:City:ST:Zip" (Name2/Addr2 may be empty)`);
  }
  return s;
}

function countPages(buf) {
  const n = (buf.toString('latin1').match(/\/Type\s*\/Page(?!s)/g) || []).length;
  return n || null;
}

function parseArgs(argv) {
  const out = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--confirm') out.approved = true;
    else if (a.startsWith('--')) out[a.slice(2)] = argv[++i];
    else out._.push(a);
  }
  return out;
}

function log(entry) {
  fs.appendFileSync(LEDGER, JSON.stringify({ at: new Date().toISOString(), ...entry }) + '\n');
}

async function post(form) {
  const res = await fetch(API_URL, { method: 'POST', body: form });
  return res.text();
}

async function preauth(args, apiId, apiKey) {
  if (!args.pdf || !fs.existsSync(args.pdf)) throw new Error('--pdf <existing file> is required');
  const to = checkAddress('to', args.to);
  const from = checkAddress('from', args.from);
  const fileBuf = fs.readFileSync(args.pdf);
  if (args.pages && !/^[1-9]\d*$/.test(args.pages)) throw new Error('--pages must be a whole number');
  const pages = args.pages || countPages(fileBuf);
  if (!pages) throw new Error('could not count PDF pages; pass --pages N');
  const mailtype = args.mailtype || 'certified';
  if (!['certified', 'firstclass'].includes(mailtype)) throw new Error('--mailtype must be certified or firstclass');
  const job = args.job || 'job-' + String(Date.now()).slice(-10);
  const docId = 'd' + String(Date.now()).slice(-12);

  const { uniqueId, hash } = buildAuth(apiKey);
  const form = new FormData();
  form.append('a', apiId);
  form.append('h', hash);
  form.append('t', uniqueId);
  form.append('debug', '3');
  form.append('job', job);
  form.append('to[]', `${docId}:${to}`);
  form.append('from', from);
  form.append('pages', String(pages));
  form.append('mailtype', mailtype);
  form.append('coversheet', 'Y');
  form.append('preauth', '1');
  form.append('single_file', new Blob([fileBuf], { type: 'application/pdf' }), path.basename(args.pdf));

  console.log(`PREAUTH (no charge, nothing mailed): ${path.basename(args.pdf)}, ${pages} page(s), ${mailtype}, to ${to.split(':')[0]}`);
  const resp = await post(form);
  console.log(resp);
  log({ step: 'preauth', job, pdf: path.resolve(args.pdf), pages, mailtype, to_name: to.split(':')[0], response: resp });
}

async function release(args, apiId, apiKey) {
  const authcode = args._[1];
  if (!authcode) throw new Error('release needs the authcode from preauth: release <authcode> --confirm');
  if (!args.approved) {
    throw new Error('REFUSED: release charges your card and mails a real letter. Check the PDF, both addresses ' +
      'and the preauth price first, then rerun with --confirm.');
  }
  const { uniqueId, hash } = buildAuth(apiKey);
  const form = new FormData();
  form.append('a', apiId);
  form.append('h', hash);
  form.append('t', uniqueId);
  form.append('debug', '3');
  form.append('doauth', authcode);
  console.log(`RELEASE (charges card, mails letter): authcode ${authcode}`);
  const resp = await post(form);
  console.log(resp);
  log({ step: 'release', authcode, response: resp });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = args._[0];
  if (mode !== 'preauth' && mode !== 'release') {
    console.error('Usage:\n  node letterstream.js preauth --pdf F --to "N:N2:A1:A2:City:ST:Zip" --from "..." [--mailtype certified] [--pages N] [--job name]\n' +
      '  node letterstream.js release <authcode> --confirm');
    process.exit(1);
  }
  const apiId = secret('LETTERSTREAM_API_ID');
  const apiKey = secret('LETTERSTREAM_API_KEY');
  if (mode === 'preauth') await preauth(args, apiId, apiKey);
  else await release(args, apiId, apiKey);
}

main().catch((err) => {
  console.error('FATAL:', err.message);
  process.exit(1);
});
