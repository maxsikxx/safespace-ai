up:
	docker compose up -d --build
down:
	docker compose down
test:
	cd backend && python -m pytest
	cd frontend && npm test && npm run lint && npm run build
e2e:
	cd frontend && npm run test:e2e
migrate:
	docker compose --profile assistance run --rm migrate
prod:
	docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
