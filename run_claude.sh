#!/bin/bash
export CI=true
export FORCE_COLOR=0
claude -p "Please implement the feature described in CLAUDE_TASK_NOTION_UI.md. Make sure to run 'npm install @notionhq/client' first. Strictly follow the scope constraints and ensure 'npm run build' passes without errors at the end. Do not perform git commit or deployment; just finish the implementation and verify the build." --dangerously-skip-permissions > claude.out 2>&1
