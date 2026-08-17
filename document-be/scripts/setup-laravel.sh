#!/usr/bin/env bash
set -euo pipefail

if ! command -v php >/dev/null 2>&1; then
  echo "Error: php is required but not installed."
  exit 1
fi

if ! command -v composer >/dev/null 2>&1; then
  echo "Error: composer is required but not installed."
  exit 1
fi

if [ -f "artisan" ]; then
  echo "Laravel project already initialized. Skipping create-project."
else
  echo "Initializing Laravel project in document-be..."
  composer create-project laravel/laravel temp-laravel

  shopt -s dotglob
  for item in temp-laravel/*; do
    name="$(basename "$item")"
    if [ "$name" = ".env" ]; then
      continue
    fi
    cp -R "$item" .
  done
  shopt -u dotglob
  rm -rf temp-laravel
fi

if [ ! -f ".env" ] && [ -f ".env.example" ]; then
  cp .env.example .env
fi

composer install
php artisan key:generate

echo "Laravel backend setup complete."
