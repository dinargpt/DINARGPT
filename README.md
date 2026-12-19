# DinarGPT

**The world's leading AI models, paid in Algerian dinars.**

DinarGPT is a SaaS platform that gives Algerian individuals and businesses access to frontier AI models (Claude, GPT-5, Gemini, DeepSeek) without an international credit card. Users pay locally, in dinars, and get a single chat interface in French, Arabic and English.

🌐 Live: [dinargpt.com](https://dinargpt.com)

## The problem

Most AI subscriptions require a foreign bank card. In Algeria, that locks out students, professionals and small businesses who want to use AI every day.

## What DinarGPT does

- **One interface, several models**: Claude, GPT-5, Gemini and DeepSeek, with an automatic mode that picks a model for the task
- **Local payment**: subscriptions and requests paid in dinars, with a free tier
- **Document generation**: Word, Excel, PowerPoint and PDF files created from a conversation
- **File analysis**: upload PDF, Word or Excel files and ask questions about them
- **Three languages**: French, Arabic (RTL) and English
- **Business offer**: plans for shops and companies
- **Installable web app (PWA)** on mobile and desktop

## Tech stack

| Layer | Tools |
|---|---|
| Front end | HTML, CSS, vanilla JavaScript, PWA (service worker) |
| Back end | Vercel serverless functions (Node.js) |
| AI | AI/ML API gateway to Claude, GPT, Gemini, DeepSeek |
| Data & auth | Supabase (Postgres, row-level security), Upstash Redis |
| Files | Vercel Blob, docx, ExcelJS, PptxGenJS, pdf-lib |

## About

Built by **Adil Amroune**, marketing director in medical diagnostics (Algeria / France), with [Claude](https://claude.ai) and Claude Code.

[LinkedIn](https://www.linkedin.com/in/adil-amroune-15874a183)
