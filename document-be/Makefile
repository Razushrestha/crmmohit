.PHONY: check bootstrap

check:
	@command -v php >/dev/null 2>&1 || (echo "php not found"; exit 1)
	@command -v composer >/dev/null 2>&1 || (echo "composer not found"; exit 1)
	@echo "Prerequisites OK"

bootstrap: check
	@./scripts/setup-laravel.sh
