# AI HTML Deck Repair Studio

A GitHub-ready static tool that imports messy AI-generated HTML slide decks, normalizes them into editable reveal.js slides, and exports clean HTML or PDF-ready presentations.

## What It Solves

AI tools often generate HTML decks that look good at first glance but are hard to edit, hard to paginate, and unreliable when printing to PDF. This project fixes that by:

- importing raw AI HTML
- detecting multi-page deck structure
- converting it into a reveal.js slide deck
- enabling text editing, image replacement, block dragging and resizing
- exporting reveal HTML and print-friendly PDF

## Current Features

- normalize `.slide`, `.page`, and multi-section AI HTML into reveal.js
- live reveal preview inside an isolated iframe
- inline text editing
- local image replacement using Base64 data URLs
- block selection, drag, resize, and style adjustments on the active slide
- export current reveal HTML
- export static cleaned HTML
- print to PDF with 16:9 landscape slide layout

## Project Structure

- `index.html` app shell
- `src/app.css` UI styles
- `src/normalizer.js` import + analyze + reveal normalization
- `src/app.js` editor runtime, interactions, export and printing
- `vendor/reveal/` vendored reveal.js runtime
- `examples/` sample input and output

## Usage

1. Open `index.html` in a browser, or serve the folder with any static server.
2. Paste AI-generated HTML into the left panel.
3. The app converts it into a reveal.js deck and previews it on the right.
4. Edit text directly, replace images, or turn on block edit mode to move and resize blocks.
5. Export reveal HTML, static HTML, or use "导出分页 PDF" and save through the print dialog.

## PDF Notes

- default target is 16:9 landscape full-page slides
- choose `Save as PDF`
- keep background graphics enabled in the print dialog

## Compatibility Notes

This is optimized for AI-generated slide-like HTML, not arbitrary full websites.
The first version prioritizes reliable pagination, editing, and exporting over preserving every original script animation.
