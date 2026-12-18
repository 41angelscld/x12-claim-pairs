# X12 Claim Pairs

**[Netback — official product website](https://netback.13angels444.workers.dev/) · [Create an account](https://netback.13angels444.workers.dev/access.html?uf=x900000007A)** — Monitor rebate claims and deadlines for 600 USDC per 30 days. The local matcher below is free.

Find ship-and-debit requests that have no corresponding response in the files you have. Run the check locally with Node.js 20+ before asking a supplier to resend an EDI batch. No dependencies, network requests or accounts.

**[Check a batch in your browser](https://unform-tools.13angels444.workers.dev/edi-844-849?via=x12)** or follow the steps below for offline use. The browser uses the same parser. File contents stay in the tab. Use the CLI for disconnected environments.

## No command line needed

[Download the current source ZIP](https://github.com/41angelscld/x12-claim-pairs/archive/refs/heads/main.zip), extract it and open **Netback-Review.html** in a browser. This standalone file runs offline. It can be copied to a disconnected workstation on its own. The page makes no requests. Its optional online links open only when followed.

Try the synthetic example, then choose local files. The internal JSON report contains counts and positions. The separate text checklist contains only the types of follow-up needed and a link to the free worksheet. It excludes claim keys, partner identifiers, amounts and counts. Review it before sharing internally. A colleague can start with the same blank file without receiving your exports.

## Try the CLI

Download this repository to a local folder. Open a terminal there and run

```sh
node claims.mjs --request REF:2:ZZ --response REF:2:ZZ demo.edi
```

The example has two 844 requests, one 849 response and a 997 acknowledgment. One key matches. The second request starts at segment 4 and has no corresponding 849 in this sample. The 997 does not close that gap. The fixture uses synthetic, intentionally minimal transaction fragments. Never transmit it as a valid business document.

## Use your own partner map

1. Keep each run to **one trading relationship and one review window**. Choose a business reference both parties actually exchange, unique to one claim in this scope. Check the partner's implementation guide. Control numbers from separate files are unreliable as join keys.
2. Run `node claims.mjs requests.edi replies.edi` for counts and structural checks. Without selectors there is no matching.
3. Set both selectors. The syntax is `SEG:element` with an optional filter on the first element. For example, `REF:2:ZZ` reads REF02 only when REF01 equals ZZ. This is a demonstration mapping. Your 844 and 849 selectors can differ. The comparison trims outside spaces and preserves case and leading zeros.
4. Review the counts and file/segment positions in the resulting JSON, which uses one-based indexes in input order. Add `--fail` when running with both selectors in a build. Exit 0 means the check completed, 1 means invalid input and 2 means exceptions or no requests when using `--fail`.

| Field | What to check |
| --- | --- |
| pairs | One request and one response shared a reference. Inspect the response for disposition. |
| withoutResponse | Look for a missing batch, late reply or incomplete export. |
| withoutRequest | Check the original request window and the key mapping. |
| ambiguous | A key appears in multiple transactions. Review duplicates or split replies. |
| missingKey | A document has no single usable reference. Resolve these before acting on other discrepancies. |

One document may repeat the same reference. A document with several distinct matching references needs manual review. A match does not establish approval or payment. Confirm financial amounts against the agreement, response and ledger. No claim data, file names, partner codes or keys are printed. Treat even aggregate reports as internal. Keep real files outside the repository.

## Limits

The parser handles one ISA interchange per file with fixed-width ASCII headers and printable separators. It also accepts GS groups and bare ST transactions using `*` and `~`. It checks trailer counts, matching controls and repeated ST controls within a group or bare file. Limits are 32 files, 8 MiB total, 120,000 segments and 65,536 characters per segment. Binary blocks, multi-claim mapping, full schema validation and agreement rules are outside scope. An acknowledgment count includes 997 and 999 documents.

Run `node test.mjs` to check the parser and CLI. For a structural reference, see [ISA parsing](https://docs.oracle.com/cd/E19398-01/820-1278/agebf/) and [acknowledgment types](https://docs.oracle.com/cd/E19398-01/820-1275/agdca/index.html).

## When the response is present

A short approval and an unposted credit require different follow-ups. For an optional next step, the [free Netback worksheet](https://unform-tools.13angels444.workers.dev/ship-and-debit?via=partner&feature=workbook) compares units, book cost, agreed cost, approval and credit locally. No files are transferred from this CLI.

[Download a blank 75-line Excel workbook](https://unform-tools.13angels444.workers.dev/Netback-Claims.xlsx) with a worked example. Copy amounts from your approved reports after checking the data. The tool does not infer a supplier's decision from transaction presence.

## For distributor portals and EDI training pages

[Distributor claim tools RSS feed](https://unform-tools.13angels444.workers.dev/updates/netback.xml) · [Preview a rotating link](https://unform-tools.13angels444.workers.dev/place/netback)

Help a claims team choose between a local X12 check and a claim worksheet. Paste this in a page you control that allows HTML frames. The selection updates automatically. The frame loads from UNFORM without scripts, cookies or event tracking. Opening a tool takes the reader to UNFORM in a new tab.

```html
<iframe title="Distributor claim tools by UNFORM" src="https://unform-tools.13angels444.workers.dev/place/netback"
  width="100%" height="190" loading="lazy" referrerpolicy="no-referrer"
  sandbox="allow-popups allow-popups-to-escape-sandbox"></iframe>
```

For a GitHub README, use a [plain Markdown link](https://unform-tools.13angels444.workers.dev/updates/netback.xml) to the feed instead.

Built by UNFORM, the maker of [Netback](https://netback.13angels444.workers.dev/), a separate paid monitoring product. [Impressum](https://unform-tools.13angels444.workers.dev/impressum) · [Privacy](https://unform-tools.13angels444.workers.dev/privacy)
