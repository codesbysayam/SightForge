#!/usr/bin/env bash

# setup.sh: SIGHTFORGE Developer Environment Setup
# ==============================================================================

set -euo pipefail

echo "==> Setting up SIGHTFORGE root workspace..."

# Initialize Root Next.js Frontend Dependencies
echo "==> Configuring Root Web Application (Next.js 15)..."
npm install

# Initialize Python Virtual Environment (Optional Backend & AI Engine)
echo "==> Configuring Backend & AI Engine Virtual Environment..."
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt

echo "==> Setup completed successfully!"
