#!/bin/bash
cd "$(dirname "$0")"
open "http://127.0.0.1:18765/Design/ux-onboarding-sharing/index.html"
python3 -m http.server 18765 --bind 127.0.0.1
