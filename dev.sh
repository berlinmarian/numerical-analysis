#!/bin/sh
set -eu
cd "$(dirname "$0")"
dotnet build backend/Api --disable-build-servers
dotnet backend/Api/bin/Debug/net10.0/Api.dll --urls http://127.0.0.1:5080 &
api=$!
trap 'kill "$api" 2>/dev/null || true' EXIT
npm --prefix frontend run dev
