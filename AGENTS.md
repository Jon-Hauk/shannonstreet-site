# Rules for bots working on this site

This is the Shannon Street site, shannonstreet.ca. Blog posts here are called notes. Shannon Street covers two areas: carbon materials science; and construction and automation. Don't use the word "engineering" for the company or its work on the site unless Jon says APEGA has cleared it. If a topic fits neither, ask Jon before drafting a note.

- A push to `main` goes live. Work on a branch, show Jon the draft, and don't push to `main` until he says so.
- This repo is public, and so is every branch. Don't push a draft Jon hasn't seen, and never commit confidential or private material. If you aren't sure something can be public, ask him.
- To add a note, pull the latest `main` and follow "Add a note" in `README.md`.
- Use plain language. Say what was calculated, what was measured, what was not checked and what could be wrong.
- Link every outside number to its source. Don't state a result you haven't checked.
- Keep the site plain HTML and CSS: no scripts, forms or trackers.
- Run `node tests/check_site.mjs` before showing a draft. If it fails, fix the cause or tell Jon. Don't weaken the check.
- The check can't tell whether a claim is true. List the claims Jon should look at when you show him the draft.
