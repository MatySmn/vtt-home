# Start vtt-home on http://localhost:8080
up:
    docker compose up -d --build

# Stop vtt-home
down:
    docker compose down

# Create the admin account, or change its username and password
admin:
    docker compose exec app sh -c 'if command -v vtt-home >/dev/null; then vtt-home admin; else go run ./cmd/vtt-home admin; fi'

# Follow the server log
logs:
    docker compose logs -f app

# Develop with hot reload on http://localhost:8080
dev:
    docker compose -f compose.yaml -f compose.dev.yaml up --build --watch

# Run all tests
test:
    docker compose run --build --rm backend-test
    docker compose run --build --rm frontend-test
