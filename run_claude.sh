#!/bin/bash
export CI=true
export FORCE_COLOR=0
claude -p "Please finish implementing the UI described in CLAUDE_TASK_MANUAL_UI.md. You previously started the implementation in src/components/Dashboard/DashboardClient.tsx but stopped before updating the JSX/UI part. Finish the JSX changes to integrate manual tasks with the Gmail tasks UI. Ensure 'npm run build' passes." --dangerously-skip-permissions > claude.out 2>&1
