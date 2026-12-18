#!/usr/bin/env bash
# Usage: ./push-to-github.sh https://github.com/<your-username>/jobtrack.git
set -e
[ -z "$1" ] && echo "Usage: $0 <repo-url>" && exit 1
git init -b main
git add .
git commit -m "Initial commit: JobTrack MERN application"
git remote add origin "$1"
git push -u origin main
