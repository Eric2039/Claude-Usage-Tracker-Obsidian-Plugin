Claude Usage Tracker — Obsidian Plugin
Track your Claude.ai usage, manage conversation records, and get smart recommendations — all inside Obsidian.

Installation

Download main.js, styles.css, and manifest.json
In your Vault, go to .obsidian/plugins/
Create a folder named claude-token-tracker
Place all three files inside
Open Obsidian → Settings → Community plugins → Disable Safe Mode → Reload → Enable Claude Usage Tracker


Getting Started
Click the activity icon in the left ribbon to open the dashboard.
First-time setup

Go to Settings → Claude Usage Tracker

Set your plan label (e.g. Claude.ai Pro)
Set Session total and Week total (e.g. 45 and 225 for Pro)
Set the conversations export folder (default: Claude Usage)
Optionally add a DeepSeek or Anthropic API key for AI-assisted conversation parsing


Click Update quota in the dashboard when you start a new Claude session

Set the session start time (when you sent your first message)
Drag the Session used % and Week used % sliders to match what you see in Claude.ai
The plugin calculates the reset time automatically (session start + 5 hours)




Recording Conversations
Click + New conversation in the dashboard.
FieldDescriptionWhenThe actual time the conversation happenedTitleA descriptive name for the conversation windowProjectOptional — becomes a subfolder in your VaultTagsComma-separated, stored as frontmatterModelSonnet / Opus / Haiku / Claude.ai quota
Entering turns
Each turn has two text areas — User and Claude. Paste the content directly. For multi-turn conversations, click + Add another turn to add more blocks.
Each turn also has a file attachment area. Supported formats:

.txt and .md — text is extracted and pasted into the input automatically
.docx — text content is extracted from the Word document
Files are recorded as ![[filename]] wikilinks in the MD

Draft auto-save
The modal auto-saves as you type. If the window closes accidentally, reopen it and the draft will be restored automatically.

Dashboard
The dashboard shows:

Active session — green dot, reset time, and countdown (e.g. "resets at 2:30 PM (1h 45m)")
Usage bars — Used X / Total for both session and week
Recommendations — based on remaining quota, time of day, and usage pace
Conversation list — click any row to open the MD file in Obsidian

Conversation row actions
ActionHowOpen MD fileClick anywhere on the rowAdd more turnsHover → click + turnsDeleteHover → click × → confirm

Trash & Restore
Deleted conversations go to Trash (shown as a button in the dashboard when non-empty). From Trash you can:

Restore — adds the conversation back to the list and re-deducts from quota
× Remove — permanently deletes from Trash

Trash holds up to 10 recent deletions.

Quota Tracking
The plugin estimates how many Claude.ai messages each conversation consumes:
Total tokens ÷ Tokens per message = Estimated messages used
Default is 2000 tokens/message. Adjust in Settings → Quota estimation if your conversations are typically shorter or longer.
When you record a conversation:

Estimated messages are deducted from session and week remaining
Deleting a conversation refunds those messages

Because Claude.ai's actual token counting is not public, this is an approximation. Use Update quota regularly to recalibrate with real numbers from Claude.ai.

Conversation Files
Each conversation is saved as a Markdown file in your Vault:

With project: Claude Usage/ProjectName/ConversationTitle.md
Without project: Claude Usage/ConversationTitle.md

File format
markdown---
tags: [design, research]
model: Sonnet
date: 2026/3/25 14:32
session: Mar 25, 2:30 PM
tokens: 1.2K in / 3.4K out
---

## User:
Your message here

## Claude:
Claude's response here

## User:
Follow-up question

## Claude:
Follow-up response
Attachments appear as wikilinks directly above the relevant turn content.

Settings Reference
SettingDescriptionPlan labelDisplay name shown in dashboard badgeSession duration (hours)How long before session resets (default: 5)Session totalMax messages per session (e.g. 45 for Pro)Week totalMax messages per week (e.g. 225 for Pro)Default modelPre-selected model when logging conversationsConversations folderVault folder for MD files (default: Claude Usage)Tokens per messageUsed for quota estimation (default: 2000)AI providerDeepSeek or Anthropic for conversation parsingDeepSeek API keyFor AI-assisted parsing (optional)Anthropic API keyFor AI-assisted parsing (optional)

Commands
Two commands are available in the Obsidian command palette (Ctrl+P):

Open Claude Usage — opens the dashboard
New conversation — opens the log modal directly
